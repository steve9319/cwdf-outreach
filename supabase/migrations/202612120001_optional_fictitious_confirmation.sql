-- Test-mode submissions no longer require a fictitious-record checkbox.
-- Databases that already applied the earlier functions still have that guard until this replacement runs.

create or replace function public.submit_quick_visit(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := public.current_profile_id();
  actor_role text := public.current_role();
  existing public.idempotency_keys%rowtype;
  block_row public.residential_blocks%rowtype;
  unit_row public.residential_units%rowtype;
  visit_row public.outreach_visits%rowtype;
  linked uuid;
  match_count integer;
begin
  if actor is null or actor_role not in ('volunteer', 'coordinator', 'administrator') then
    raise exception 'forbidden';
  end if;
  select * into existing from public.idempotency_keys where profile_id = actor and key = payload->>'idempotencyKey';
  if found then
    return jsonb_build_object('visitId', existing.visit_id, 'duplicate', true, 'message', 'Record saved');
  end if;
  select * into block_row from public.residential_blocks
    where lower(regexp_replace(block_number, '^\s*blk\s*', '', 'i')) = lower(regexp_replace(payload->>'blockNumber', '^\s*blk\s*', '', 'i'))
      and lower(regexp_replace(street_name, '\s+', ' ', 'g')) = lower(regexp_replace(payload->>'streetName', '\s+', ' ', 'g'))
    limit 1;
  if block_row.id is null then
    insert into public.residential_blocks (block_number, street_name, postal_code)
    values (payload->>'blockNumber', payload->>'streetName', nullif(payload->>'postalCode', ''))
    returning * into block_row;
  end if;
  select * into unit_row from public.residential_units
    where block_id = block_row.id and lower(replace(unit_number, ' ', '')) = lower(replace(replace(payload->>'unitNumber', ' ', ''), '#', ''))
    limit 1;
  if unit_row.id is null then
    insert into public.residential_units (block_id, unit_number)
    values (block_row.id, replace(replace(btrim(payload->>'unitNumber'), ' ', ''), '#', ''))
    returning * into unit_row;
  end if;
  select count(*) into match_count from public.households h
    where h.residential_unit_id = unit_row.id and h.household_status in ('active', 'pending_review');
  if match_count = 1 then
    select id into linked from public.households where residential_unit_id = unit_row.id and household_status in ('active', 'pending_review') limit 1;
  end if;
  insert into public.outreach_visits (
    household_id, residential_unit_id, outreach_type, visit_date, visit_time, door_status, visit_outcome,
    volunteer_id, remarks, verification_status, needs_household_link, idempotency_key
  ) values (
    linked, unit_row.id, 'door_to_door', (payload->>'visitDate')::date, (payload->>'visitTime')::time,
    payload->>'doorStatus', payload->>'visitOutcome', actor, coalesce(payload->>'remarks', ''),
    case when match_count > 1 then 'pending_review' else 'not_required' end,
    match_count > 1, payload->>'idempotencyKey'
  ) returning * into visit_row;
  insert into public.idempotency_keys (key, profile_id, visit_id) values (payload->>'idempotencyKey', actor, visit_row.id);
  insert into public.audit_logs (user_id, action, entity_type, entity_id, changed_field_names, request_reference)
  values (actor, 'create', 'outreach_visits', visit_row.id, array['door_status', 'visit_outcome', 'visit_date', 'visit_time'], gen_random_uuid()::text);
  return jsonb_build_object(
    'visitId', visit_row.id,
    'duplicate', false,
    'doorStatus', visit_row.door_status,
    'visitOutcome', visit_row.visit_outcome,
    'message', 'Record saved',
    'householdId', case when public.can_view_household(linked) then linked else null end
  );
end;
$$;

create or replace function public.submit_household_profile(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := public.current_profile_id();
  actor_role text := public.current_role();
  existing public.idempotency_keys%rowtype;
  block_row public.residential_blocks%rowtype;
  unit_row public.residential_units%rowtype;
  household_row public.households%rowtype;
  visit_row public.outreach_visits%rowtype;
  submission_id uuid := gen_random_uuid();
  reference text;
begin
  if actor is null or actor_role not in ('volunteer', 'coordinator', 'administrator') then
    raise exception 'forbidden';
  end if;
  select * into existing from public.idempotency_keys where profile_id = actor and key = payload->>'idempotencyKey';
  if found then
    return jsonb_build_object('visitId', existing.visit_id, 'submissionId', existing.submission_id, 'householdReference', existing.household_reference, 'duplicate', true, 'queued', false, 'message', 'Record saved');
  end if;
  select * into block_row from public.residential_blocks
    where lower(block_number) = lower(payload->>'blockNumber') and lower(street_name) = lower(payload->>'streetName') limit 1;
  if block_row.id is null then
    insert into public.residential_blocks (block_number, street_name, postal_code)
    values (payload->>'blockNumber', payload->>'streetName', nullif(payload->>'postalCode', ''))
    returning * into block_row;
  end if;
  select * into unit_row from public.residential_units
    where block_id = block_row.id and unit_number = replace(replace(btrim(payload->>'unitNumber'), ' ', ''), '#', '') limit 1;
  if unit_row.id is null then
    insert into public.residential_units (block_id, unit_number)
    values (block_row.id, replace(replace(btrim(payload->>'unitNumber'), ' ', ''), '#', ''))
    returning * into unit_row;
  end if;
  select * into household_row from public.households
    where residential_unit_id = unit_row.id and household_status in ('active', 'pending_review')
    order by created_at limit 1;
  if household_row.id is null then
    select coalesce(reference_prefix, 'HH') || '-' || lpad(nextval('public.household_ref_seq')::text, 3, '0') into reference from public.app_settings where id = 1;
    insert into public.households (household_reference, residential_unit_id, household_status, created_by)
    values (reference, unit_row.id, 'pending_review', actor)
    returning * into household_row;
  else
    reference := household_row.household_reference;
  end if;
  insert into public.outreach_visits (
    household_id, residential_unit_id, outreach_type, event_id, ad_hoc_event_name, visit_date, visit_time,
    door_status, visit_outcome, volunteer_id, remarks, verification_status, idempotency_key
  ) values (
    household_row.id, unit_row.id,
    case payload->>'mode' when 'event' then 'event' when 'profile_registration' then 'profile_registration' else 'door_to_door' end,
    nullif(payload->>'eventId', '')::uuid, nullif(payload->>'adHocEventName', ''),
    (payload->>'visitDate')::date, (payload->>'visitTime')::time, payload->>'doorStatus', payload->>'visitOutcome',
    actor, coalesce(payload->>'remarks', ''), 'pending_review', payload->>'idempotencyKey'
  ) returning * into visit_row;
  insert into public.household_profile_submissions (id, household_id, outreach_visit_id, submitted_profile, submitted_by, review_status)
  values (submission_id, household_row.id, visit_row.id, payload, actor, 'pending_review');
  insert into public.idempotency_keys (key, profile_id, visit_id, submission_id, household_reference)
  values (payload->>'idempotencyKey', actor, visit_row.id, submission_id, case when actor_role = 'volunteer' then null else reference end);
  insert into public.audit_logs (user_id, action, entity_type, entity_id, changed_field_names, request_reference)
  values (actor, 'create', 'household_profile_submissions', submission_id, array['review_status', 'household_id', 'outreach_visit_id'], gen_random_uuid()::text);
  return jsonb_build_object(
    'visitId', visit_row.id,
    'submissionId', submission_id,
    'householdReference', case when actor_role = 'volunteer' then null else reference end,
    'duplicate', false,
    'queued', true,
    'message', 'Submitted for coordinator review. Previous household information was not overwritten.'
  );
end;
$$;
