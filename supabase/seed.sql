-- TEST DATA ONLY. Fictitious CDWF Outreach accounts and households.
-- Do not run this against a production database.

do $$
begin
  if exists (select 1 from public.app_settings where environment = 'production') then
    raise exception 'Refusing to load fictitious seed into a production environment';
  end if;
end $$;

insert into public.profiles (id, display_name, email, role, account_status)
values
  ('00000000-0000-4000-8000-000000000001', 'Alicia Admin', 'demo-admin@example.test', 'administrator', 'active'),
  ('00000000-0000-4000-8000-000000000002', 'Calvin Coordinator', 'demo-coordinator@example.test', 'coordinator', 'active'),
  ('00000000-0000-4000-8000-000000000003', 'Vera Volunteer', 'demo-volunteer@example.test', 'volunteer', 'active'),
  ('00000000-0000-4000-8000-000000000004', 'Victor Volunteer', 'demo-volunteer-2@example.test', 'volunteer', 'active'),
  ('00000000-0000-4000-8000-000000000005', 'Rita Revoked', 'demo-revoked@example.test', 'volunteer', 'deactivated')
on conflict (id) do nothing;

insert into public.residential_blocks (id, block_number, street_name, postal_code, total_eligible_units)
values
  ('00000000-0000-4000-8000-000000000010', '101', 'Fictitious Crescent', '999101', 12),
  ('00000000-0000-4000-8000-000000000011', '102', 'Fictitious Crescent', '999102', 10),
  ('00000000-0000-4000-8000-000000000012', '215', 'Sample Avenue', '999215', 8)
on conflict (id) do nothing;

insert into public.residential_units (id, block_id, unit_number)
values
  ('00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000010', '02-15'),
  ('00000000-0000-4000-8000-000000000702', '00000000-0000-4000-8000-000000000012', '03-08')
on conflict (id) do nothing;

insert into public.households (
  id, household_reference, residential_unit_id, primary_contact_name, contact_number,
  race, preferred_language, preferred_contact_method, housing_type, household_composition,
  reported_household_size, current_assistance_status, additional_assistance_status,
  household_status, created_by
) values
  (
    '00000000-0000-4000-8000-000000000101', 'DEMO-001', '00000000-0000-4000-8000-000000000701',
    'Mdm Demo Tan', '61110001', 'chinese', 'mandarin', 'whatsapp', 'hdb_rental', 'elderly_alone',
    1, 'receiving', 'needs_identified', 'active', '00000000-0000-4000-8000-000000000003'
  ),
  (
    '00000000-0000-4000-8000-000000000102', 'DEMO-002', '00000000-0000-4000-8000-000000000702',
    'Mr Sample Lim', '61110002', 'chinese', 'english', 'telephone', 'hdb_owned', 'elderly_couple',
    2, 'no_current_assistance', 'none_required', 'active', '00000000-0000-4000-8000-000000000001'
  )
on conflict (id) do nothing;

-- DEMO-001 and DEMO-002 are inserted above without nextval. Move the sequence
-- past the highest numeric suffix so the next profile does not collide.
-- Does not rewind a sequence that is already further ahead. Safe to re-run.
do $$
declare
  highest bigint;
  already_issued bigint;
begin
  select coalesce(
    max((regexp_match(household_reference, '([0-9]{1,18})$'))[1]::bigint),
    0
  )
  into highest
  from public.households
  where household_reference ~ '[0-9]{1,18}$';

  select case when is_called then last_value else last_value - 1 end
  into already_issued
  from public.household_ref_seq;

  if greatest(already_issued, highest) > already_issued then
    perform setval(
      'public.household_ref_seq',
      greatest(already_issued, highest),
      true
    );
  end if;
end $$;

insert into public.household_assignments (household_id, assigned_user_id, assigned_by, access_scope, valid_from, assignment_status)
values (
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000003',
  '00000000-0000-4000-8000-000000000002',
  'view', current_date, 'active'
);

insert into public.staff_block_assignments (profile_id, block_id, assigned_by)
values (
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000001'
);

-- The interactive demo loads the full set of 32 fictitious households from lib/demo/seed.ts.
-- This SQL file is a smaller fictitious starter for a connected test database.
