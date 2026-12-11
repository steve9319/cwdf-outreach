-- CDWF Outreach schema, row level security, and submission functions.
-- Run this in a Supabase SQL editor or with the Supabase CLI.
-- Fictitious household rows live in supabase/seed.sql and must not be loaded into production.

create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_namespace where nspname = 'auth') then
    create schema auth;
    create table auth.users (
      id uuid primary key,
      email text
    );
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'auth' and p.proname = 'uid'
  ) then
    execute 'create function auth.uid() returns uuid language sql stable as $fn$ select null::uuid $fn$';
  end if;
end $$;

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  display_name text not null,
  email text not null unique,
  role text not null check (role in ('volunteer', 'coordinator', 'administrator')),
  account_status text not null default 'pending' check (account_status in ('pending', 'active', 'deactivated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.residential_blocks (
  id uuid primary key default gen_random_uuid(),
  block_number text not null,
  street_name text not null,
  postal_code text,
  total_eligible_units integer check (total_eligible_units is null or total_eligible_units >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.residential_units (
  id uuid primary key default gen_random_uuid(),
  block_id uuid not null references public.residential_blocks (id),
  unit_number text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (block_id, unit_number)
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  household_reference text not null unique,
  residential_unit_id uuid not null references public.residential_units (id),
  primary_contact_name text,
  contact_number text,
  race text,
  preferred_language text,
  preferred_contact_method text,
  housing_type text,
  household_composition text,
  reported_household_size integer check (reported_household_size is null or reported_household_size between 0 and 40),
  current_assistance_status text,
  additional_assistance_status text,
  household_status text not null default 'pending_review' check (household_status in ('pending_review', 'active', 'archived', 'rejected')),
  particulars_reported_at date,
  last_verified_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create table public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id),
  relationship text not null,
  gender text,
  reported_age_years integer check (reported_age_years is null or reported_age_years between 0 and 120),
  reported_age_months integer check (reported_age_months is null or reported_age_months between 0 and 11),
  age_certainty text not null check (age_certainty in ('exact', 'approximate', 'unknown')),
  age_disclosure text not null default 'unknown' check (age_disclosure in ('provided', 'unknown', 'prefer_not_to_disclose')),
  age_reported_at date,
  resides_in_household boolean not null default true,
  record_status text not null default 'current' check (record_status in ('current', 'superseded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null,
  event_date date not null,
  event_location text not null,
  event_status text not null check (event_status in ('scheduled', 'completed', 'cancelled')),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.outreach_visits (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households (id),
  residential_unit_id uuid not null references public.residential_units (id),
  outreach_type text not null check (outreach_type in ('door_to_door', 'event', 'profile_registration')),
  event_id uuid references public.events (id),
  ad_hoc_event_name text,
  visit_date date not null,
  visit_time time not null,
  door_status text not null check (door_status in ('open', 'closed', 'locked_confirmed', 'not_observed', 'not_applicable')),
  visit_outcome text not null check (visit_outcome in ('resident_contacted', 'no_response', 'resident_unavailable', 'resident_declined', 'requested_another_visit', 'appears_vacant_unverified', 'other')),
  volunteer_id uuid not null references public.profiles (id),
  remarks text not null default '',
  verification_status text not null check (verification_status in ('pending_review', 'verified', 'rejected', 'not_required')),
  needs_household_link boolean not null default false,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create table public.household_profile_submissions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households (id),
  outreach_visit_id uuid references public.outreach_visits (id),
  submitted_profile jsonb not null,
  submitted_by uuid not null references public.profiles (id),
  review_status text not null check (review_status in ('pending_review', 'verified', 'rejected')),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.assistance_categories (
  id uuid primary key default gen_random_uuid(),
  category_name text not null unique,
  category_type text not null default 'any',
  is_active boolean not null default true,
  display_order integer not null default 0
);

create table public.current_assistance (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id),
  assistance_category_id uuid not null references public.assistance_categories (id),
  description text not null default '',
  provider text not null default '',
  frequency text,
  start_date date,
  end_date date,
  status text not null,
  remarks text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table public.assistance_needs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id),
  outreach_visit_id uuid references public.outreach_visits (id),
  assistance_category_id uuid not null references public.assistance_categories (id),
  description text not null default '',
  resident_requested text not null check (resident_requested in ('yes', 'no', 'unknown')),
  urgency text not null check (urgency in ('routine', 'priority', 'urgent')),
  follow_up_required boolean not null default false,
  suggested_provider text not null default '',
  status text not null default 'open',
  active boolean not null default true,
  remarks text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.assistance_rendered (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id),
  outreach_visit_id uuid references public.outreach_visits (id),
  assistance_category_id uuid not null references public.assistance_categories (id),
  description text not null,
  quantity text,
  provider text not null default 'CDWF',
  provided_date date not null,
  provided_by uuid references public.profiles (id),
  referral text not null default '',
  outcome text not null default '',
  remarks text not null default '',
  created_at timestamptz not null default now()
);

create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id),
  outreach_visit_id uuid references public.outreach_visits (id),
  assistance_need_id uuid references public.assistance_needs (id),
  description text not null,
  assistance_category_id uuid references public.assistance_categories (id),
  priority text not null check (priority in ('routine', 'priority', 'urgent')),
  assigned_to uuid references public.profiles (id),
  due_date date,
  status text not null check (status in ('new', 'pending_review', 'assigned', 'in_progress', 'referred', 'awaiting_resident', 'completed', 'closed', 'cancelled')),
  outcome text not null default '',
  completed_at timestamptz,
  remarks text not null default '',
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.follow_up_history (
  id uuid primary key default gen_random_uuid(),
  follow_up_id uuid not null references public.follow_ups (id),
  previous_status text,
  new_status text not null,
  changed_by uuid references public.profiles (id),
  remarks text not null default '',
  created_at timestamptz not null default now()
);

create table public.household_assignments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id),
  assigned_user_id uuid not null references public.profiles (id),
  assigned_by uuid references public.profiles (id),
  access_scope text not null check (access_scope in ('view', 'follow_up', 'update')),
  valid_from date not null default current_date,
  valid_until date,
  assignment_status text not null default 'active' check (assignment_status in ('active', 'revoked'))
);

create table public.staff_block_assignments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id),
  block_id uuid not null references public.residential_blocks (id),
  assigned_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (profile_id, block_id)
);

create table public.household_classifications (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id),
  classification_type text not null check (classification_type in ('TT', 'HH', 'MMB')),
  classification_value text not null check (classification_value in ('yes', 'no', 'unknown', 'not_applicable')),
  recorded_by uuid references public.profiles (id),
  recorded_at timestamptz not null default now()
);

create table public.data_collection_notices (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id),
  outreach_visit_id uuid references public.outreach_visits (id),
  notice_version text not null,
  acknowledgement_status text not null check (acknowledgement_status in ('acknowledged', 'declined', 'not_recorded')),
  recorded_by uuid references public.profiles (id),
  recorded_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  changed_field_names text[] not null default '{}',
  timestamp timestamptz not null default now(),
  request_reference text not null
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text not null check (role in ('volunteer', 'coordinator', 'administrator')),
  invited_by uuid references public.profiles (id),
  status text not null check (status in ('pending', 'accepted', 'revoked', 'expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.idempotency_keys (
  key text not null,
  profile_id uuid not null references public.profiles (id),
  visit_id uuid,
  submission_id uuid,
  household_reference text,
  created_at timestamptz not null default now(),
  primary key (profile_id, key)
);

create table public.auth_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id),
  email text not null,
  event_type text not null,
  created_at timestamptz not null default now()
);

create table public.app_settings (
  id integer primary key default 1 check (id = 1),
  environment text not null default 'test' check (environment in ('test', 'production')),
  allow_test_reset boolean not null default false,
  small_cell_threshold integer not null default 5 check (small_cell_threshold >= 2),
  age_thresholds integer[] not null default array[60, 65, 80],
  retention_months integer not null default 36,
  archive_after_months integer not null default 24,
  notice_version text not null default 'test-2026-12',
  notice_text text not null,
  reference_prefix text not null default 'DEMO',
  require_admin_mfa boolean not null default true,
  race_reporting_enabled boolean not null default false,
  classification_definitions jsonb not null,
  priority_labels jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.rate_limit_buckets (
  bucket text primary key,
  window_start timestamptz not null,
  hit_count integer not null
);

create index households_unit_idx on public.households (residential_unit_id);
create index households_status_idx on public.households (household_status);
create index members_household_idx on public.household_members (household_id);
create index visits_unit_idx on public.outreach_visits (residential_unit_id);
create index visits_household_idx on public.outreach_visits (household_id);
create index visits_volunteer_idx on public.outreach_visits (volunteer_id);
create index visits_date_idx on public.outreach_visits (visit_date);
create index submissions_author_idx on public.household_profile_submissions (submitted_by);
create index submissions_status_idx on public.household_profile_submissions (review_status);
create index follow_ups_status_idx on public.follow_ups (status, due_date);
create index follow_ups_assignee_idx on public.follow_ups (assigned_to);
create index assignments_user_idx on public.household_assignments (assigned_user_id, assignment_status);
create index audit_time_idx on public.audit_logs (timestamp);
create index blocks_address_idx on public.residential_blocks (block_number, street_name);

insert into public.app_settings (
  notice_text,
  classification_definitions,
  priority_labels
) values (
  'CDWF Outreach collects household information so authorised volunteers and staff can understand household needs, coordinate follow-up, and plan community welfare programmes. Providing information is voluntary. You may answer Unknown or Prefer not to disclose. NRIC numbers and full dates of birth are not collected. This environment is not approved for real resident information until PA completes hosting, governance, and security approval.',
  '{"TT":{"label":"TT","description":"Definition to be confirmed by CDWF. Do not assume a meaning, and do not treat TT, HH, and MMB as mutually exclusive."},"HH":{"label":"HH","description":"Definition to be confirmed by CDWF. Do not assume a meaning, and do not treat TT, HH, and MMB as mutually exclusive."},"MMB":{"label":"MMB","description":"Definition to be confirmed by CDWF. Do not assume a meaning, and do not treat TT, HH, and MMB as mutually exclusive."}}'::jsonb,
  '{"routine":"Routine","priority":"Priority","urgent":"Urgent"}'::jsonb
);

insert into public.assistance_categories (category_name, display_order)
select name, ordinality::integer
from unnest(array[
  'ComCare financial assistance',
  'Other financial assistance',
  'Food rations',
  'Food vouchers',
  'Meals-on-Wheels',
  'Medical and healthcare assistance',
  'Medical subsidies',
  'Mobility assistance',
  'Home care',
  'Caregiver support',
  'Befriending services',
  'Housing assistance',
  'Education assistance',
  'Employment assistance',
  'Utility assistance',
  'Food and daily necessities',
  'Home maintenance',
  'Social isolation and befriending',
  'Digital literacy',
  'Government assistance scheme referral',
  'Other'
]) with ordinality as category(name, ordinality);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger blocks_touch before update on public.residential_blocks for each row execute function public.touch_updated_at();
create trigger units_touch before update on public.residential_units for each row execute function public.touch_updated_at();
create trigger households_touch before update on public.households for each row execute function public.touch_updated_at();
create trigger members_touch before update on public.household_members for each row execute function public.touch_updated_at();
create trigger assistance_touch before update on public.current_assistance for each row execute function public.touch_updated_at();
create trigger needs_touch before update on public.assistance_needs for each row execute function public.touch_updated_at();
create trigger follow_ups_touch before update on public.follow_ups for each row execute function public.touch_updated_at();

create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
begin
  select role into actor_role from public.profiles where auth_user_id = auth.uid() and account_status = 'active';
  if new.role is distinct from old.role or new.account_status is distinct from old.account_status or new.email is distinct from old.email then
    if actor_role is distinct from 'administrator' then
      raise exception 'forbidden';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_no_escalation before update on public.profiles for each row execute function public.prevent_profile_privilege_escalation();

create or replace function public.record_follow_up_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    select id into actor from public.profiles where auth_user_id = auth.uid();
    insert into public.follow_up_history (follow_up_id, previous_status, new_status, changed_by, remarks)
    values (new.id, old.status, new.status, actor, 'Status updated');
  end if;
  return new;
end;
$$;

create trigger follow_up_status_history after update on public.follow_ups for each row execute function public.record_follow_up_history();

create or replace function public.reject_audit_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit logs are append-only';
end;
$$;

create trigger audit_no_update before update on public.audit_logs for each row execute function public.reject_audit_mutation();
create trigger audit_no_delete before delete on public.audit_logs for each row execute function public.reject_audit_mutation();

create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.profiles where auth_user_id = auth.uid() and account_status = 'active' limit 1
$$;

create or replace function public.current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where auth_user_id = auth.uid() and account_status = 'active' limit 1
$$;

create or replace function public.can_view_household(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_role() = 'administrator'
    or exists (
      select 1 from public.household_assignments a
      where a.household_id = target
        and a.assigned_user_id = public.current_profile_id()
        and a.assignment_status = 'active'
        and a.valid_from <= current_date
        and (a.valid_until is null or a.valid_until >= current_date)
    )
    or (
      public.current_role() = 'coordinator'
      and exists (
        select 1
        from public.households h
        join public.residential_units u on u.id = h.residential_unit_id
        join public.staff_block_assignments s on s.block_id = u.block_id
        where h.id = target and s.profile_id = public.current_profile_id()
      )
    )
$$;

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
  if coalesce(payload->>'fictitiousConfirmed', 'false') <> 'true'
     and (select environment from public.app_settings where id = 1) <> 'production' then
    raise exception 'confirmation_required';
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

create or replace function public.consume_rate_limit(bucket_key text, max_hits integer, window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_window timestamptz := to_timestamp(floor(extract(epoch from now()) / window_seconds) * window_seconds);
  hits integer;
begin
  insert into public.rate_limit_buckets (bucket, window_start, hit_count)
  values (bucket_key, current_window, 1)
  on conflict (bucket) do update
    set hit_count = case when public.rate_limit_buckets.window_start = excluded.window_start then public.rate_limit_buckets.hit_count + 1 else 1 end,
        window_start = excluded.window_start
  returning hit_count into hits;
  return hits <= max_hits;
end;
$$;

create or replace function public.link_profile_for_current_user()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  email_address text;
  profile_id uuid;
begin
  select email into email_address from auth.users where id = auth.uid();
  update public.profiles
    set auth_user_id = auth.uid(),
        account_status = case when account_status = 'pending' then 'active' else account_status end
    where lower(email) = lower(email_address)
      and (auth_user_id is null or auth_user_id = auth.uid())
      and account_status <> 'deactivated'
    returning id into profile_id;
  return profile_id;
end;
$$;

create or replace function public.reset_fictitious_data()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.current_role() is distinct from 'administrator' then
    raise exception 'forbidden';
  end if;
  if (select environment from public.app_settings where id = 1) = 'production'
     or (select allow_test_reset from public.app_settings where id = 1) is distinct from true then
    raise exception 'test reset is disabled';
  end if;
  delete from public.follow_up_history;
  delete from public.follow_ups;
  delete from public.assistance_rendered;
  delete from public.assistance_needs;
  delete from public.current_assistance;
  delete from public.data_collection_notices;
  delete from public.household_classifications;
  delete from public.household_assignments;
  delete from public.household_profile_submissions;
  delete from public.outreach_visits;
  delete from public.household_members;
  delete from public.households;
  delete from public.idempotency_keys;
  insert into public.audit_logs (user_id, action, entity_type, entity_id, changed_field_names, request_reference)
  values (public.current_profile_id(), 'reset_test_data', 'app_settings', null, array['fictitious_dataset'], gen_random_uuid()::text);
end;
$$;

alter table public.profiles enable row level security;
alter table public.residential_blocks enable row level security;
alter table public.residential_units enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.events enable row level security;
alter table public.outreach_visits enable row level security;
alter table public.household_profile_submissions enable row level security;
alter table public.assistance_categories enable row level security;
alter table public.current_assistance enable row level security;
alter table public.assistance_needs enable row level security;
alter table public.assistance_rendered enable row level security;
alter table public.follow_ups enable row level security;
alter table public.follow_up_history enable row level security;
alter table public.household_assignments enable row level security;
alter table public.staff_block_assignments enable row level security;
alter table public.household_classifications enable row level security;
alter table public.data_collection_notices enable row level security;
alter table public.audit_logs enable row level security;
alter table public.invitations enable row level security;
alter table public.idempotency_keys enable row level security;
alter table public.auth_events enable row level security;
alter table public.app_settings enable row level security;
alter table public.rate_limit_buckets enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (auth_user_id = auth.uid() or public.current_role() in ('coordinator', 'administrator'));
create policy profiles_update on public.profiles for update to authenticated
  using (auth_user_id = auth.uid() or public.current_role() = 'administrator')
  with check (auth_user_id = auth.uid() or public.current_role() = 'administrator');
create policy profiles_insert on public.profiles for insert to authenticated
  with check (public.current_role() = 'administrator');

create policy blocks_select on public.residential_blocks for select to authenticated using (public.current_profile_id() is not null);
create policy blocks_write on public.residential_blocks for all to authenticated
  using (public.current_role() = 'administrator') with check (public.current_role() = 'administrator');
create policy units_select on public.residential_units for select to authenticated using (public.current_profile_id() is not null);
create policy units_write on public.residential_units for all to authenticated
  using (public.current_role() = 'administrator') with check (public.current_role() = 'administrator');

create policy households_select on public.households for select to authenticated using (public.can_view_household(id));
create policy households_insert on public.households for insert to authenticated with check (created_by = public.current_profile_id());
create policy households_update on public.households for update to authenticated
  using (public.current_role() = 'administrator' or (public.current_role() = 'coordinator' and public.can_view_household(id)))
  with check (public.current_role() in ('administrator', 'coordinator'));

create policy members_select on public.household_members for select to authenticated using (public.can_view_household(household_id));
create policy members_write on public.household_members for all to authenticated
  using (public.current_role() in ('administrator', 'coordinator') and public.can_view_household(household_id))
  with check (public.current_role() in ('administrator', 'coordinator'));

create policy events_select on public.events for select to authenticated using (public.current_profile_id() is not null);
create policy events_write on public.events for all to authenticated
  using (public.current_role() = 'administrator') with check (public.current_role() = 'administrator');

create policy visits_select on public.outreach_visits for select to authenticated
  using (
    volunteer_id = public.current_profile_id()
    or (household_id is not null and public.can_view_household(household_id))
    or public.current_role() = 'administrator'
    or (
      public.current_role() = 'coordinator'
      and exists (
        select 1 from public.residential_units u
        join public.staff_block_assignments s on s.block_id = u.block_id
        where u.id = residential_unit_id and s.profile_id = public.current_profile_id()
      )
    )
  );
create policy visits_insert on public.outreach_visits for insert to authenticated with check (volunteer_id = public.current_profile_id());

create policy submissions_select on public.household_profile_submissions for select to authenticated
  using (
    submitted_by = public.current_profile_id()
    or public.current_role() = 'administrator'
    or (public.current_role() = 'coordinator' and (household_id is null or public.can_view_household(household_id)))
  );
create policy submissions_insert on public.household_profile_submissions for insert to authenticated
  with check (submitted_by = public.current_profile_id());
create policy submissions_update on public.household_profile_submissions for update to authenticated
  using (public.current_role() in ('administrator', 'coordinator'))
  with check (public.current_role() in ('administrator', 'coordinator'));

create policy categories_select on public.assistance_categories for select to authenticated using (public.current_profile_id() is not null);
create policy categories_write on public.assistance_categories for all to authenticated
  using (public.current_role() = 'administrator') with check (public.current_role() = 'administrator');

create policy assistance_select on public.current_assistance for select to authenticated using (public.can_view_household(household_id));
create policy assistance_write on public.current_assistance for all to authenticated
  using (public.current_role() in ('administrator', 'coordinator') and public.can_view_household(household_id))
  with check (public.current_role() in ('administrator', 'coordinator'));
create policy needs_select on public.assistance_needs for select to authenticated using (public.can_view_household(household_id));
create policy needs_write on public.assistance_needs for all to authenticated
  using (public.current_role() in ('administrator', 'coordinator') and public.can_view_household(household_id))
  with check (public.current_role() in ('administrator', 'coordinator'));
create policy rendered_select on public.assistance_rendered for select to authenticated using (public.can_view_household(household_id));
create policy rendered_insert on public.assistance_rendered for insert to authenticated
  with check (public.can_view_household(household_id) or public.current_role() in ('administrator', 'coordinator'));

create policy follow_select on public.follow_ups for select to authenticated
  using (
    public.can_view_household(household_id)
    or created_by = public.current_profile_id()
    or assigned_to = public.current_profile_id()
  );
create policy follow_insert on public.follow_ups for insert to authenticated with check (created_by = public.current_profile_id());
create policy follow_update on public.follow_ups for update to authenticated
  using (public.current_role() in ('administrator', 'coordinator'))
  with check (public.current_role() in ('administrator', 'coordinator'));
create policy follow_history_select on public.follow_up_history for select to authenticated
  using (exists (select 1 from public.follow_ups f where f.id = follow_up_id and (public.can_view_household(f.household_id) or f.created_by = public.current_profile_id())));

create policy assignment_select on public.household_assignments for select to authenticated
  using (assigned_user_id = public.current_profile_id() or public.current_role() in ('coordinator', 'administrator'));
create policy assignment_write on public.household_assignments for all to authenticated
  using (public.current_role() in ('coordinator', 'administrator'))
  with check (public.current_role() in ('coordinator', 'administrator'));
create policy scope_select on public.staff_block_assignments for select to authenticated
  using (profile_id = public.current_profile_id() or public.current_role() = 'administrator');
create policy scope_write on public.staff_block_assignments for all to authenticated
  using (public.current_role() = 'administrator') with check (public.current_role() = 'administrator');

create policy class_select on public.household_classifications for select to authenticated using (public.can_view_household(household_id));
create policy class_write on public.household_classifications for all to authenticated
  using (public.current_role() in ('administrator', 'coordinator'))
  with check (public.current_role() in ('administrator', 'coordinator'));
create policy notice_select on public.data_collection_notices for select to authenticated using (public.can_view_household(household_id));
create policy notice_insert on public.data_collection_notices for insert to authenticated with check (recorded_by = public.current_profile_id());

create policy audit_select on public.audit_logs for select to authenticated using (public.current_role() = 'administrator');
create policy audit_insert on public.audit_logs for insert to authenticated with check (user_id = public.current_profile_id() or public.current_role() = 'administrator');

create policy invitation_select on public.invitations for select to authenticated using (public.current_role() = 'administrator');
create policy invitation_write on public.invitations for all to authenticated
  using (public.current_role() = 'administrator') with check (public.current_role() = 'administrator');
create policy idempotency_select on public.idempotency_keys for select to authenticated using (profile_id = public.current_profile_id() or public.current_role() = 'administrator');
create policy settings_select on public.app_settings for select to authenticated using (public.current_profile_id() is not null);
create policy settings_update on public.app_settings for update to authenticated
  using (public.current_role() = 'administrator') with check (public.current_role() = 'administrator');
create policy auth_events_insert on public.auth_events for insert to authenticated with check (true);
create policy auth_events_select on public.auth_events for select to authenticated using (public.current_role() = 'administrator' or user_id = public.current_profile_id());

revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update on
  public.profiles, public.residential_blocks, public.residential_units, public.households, public.household_members,
  public.events, public.outreach_visits, public.household_profile_submissions, public.assistance_categories,
  public.current_assistance, public.assistance_needs, public.assistance_rendered, public.follow_ups,
  public.household_assignments, public.staff_block_assignments, public.household_classifications,
  public.data_collection_notices, public.invitations, public.app_settings
to authenticated;
grant select, insert on public.follow_up_history, public.audit_logs, public.idempotency_keys, public.auth_events to authenticated;
grant execute on function public.submit_quick_visit(jsonb), public.consume_rate_limit(text, integer, integer), public.link_profile_for_current_user(), public.reset_fictitious_data(), public.can_view_household(uuid), public.current_profile_id(), public.current_role() to authenticated;

-- TT, HH, and MMB are stored as configurable labels. Their operational definitions are intentionally unconfirmed.
comment on table public.household_classifications is 'Configurable CDWF classifications TT, HH, and MMB. Values are yes, no, unknown, or not applicable. Definitions must be confirmed by CDWF and are not assumed to be mutually exclusive.';
