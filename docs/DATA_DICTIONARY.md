# Data dictionary

PostgreSQL names are snake_case. The application uses camelCase for the same fields. Extra columns beyond the original minimum list are noted below.

## profiles

Account directory. `auth_user_id` links to Supabase Auth and stays null until the person signs in. `role` is volunteer, coordinator, or administrator. `account_status` is pending, active, or deactivated. Users cannot change their own role or status.

## residential_blocks and residential_units

`total_eligible_units` is null when the count of homes is unknown. Coverage percentages are hidden in that case. `unit_number` is text so leading zeros remain.

## households

UUID primary key plus a human `household_reference` such as `DEMO-001`. The same unit may have more than one household over time. Archived and rejected rows stay in the database. `current_assistance_status` and `additional_assistance_status` record explicit answers, including Unknown, so unknown is not treated as “no assistance”.

## household_members

One row per person. Children are rows with relationship `child`, not comma-separated text or fixed Child 1 columns. `record_status` becomes `superseded` when a verified update replaces the member list, so the previous row remains. `age_disclosure` distinguishes unknown from prefer not to disclose. Ages are stored as reported. They are not incremented automatically. NRIC and date of birth are not columns.

## outreach_visits

Separate from the household master. `household_id` may be null. `door_status` and `visit_outcome` are independent. `needs_household_link` marks an address that matches more than one active household. `idempotency_key` blocks a double submit.

## household_profile_submissions

`submitted_profile` is the volunteer’s payload. Audit rows do not copy it. `review_status` is pending_review, verified, or rejected.

## events, assistance_categories

Events are created by administrators. Categories are shared by assistance received, needs, and assistance rendered, and can be deactivated.

## current_assistance, assistance_needs, assistance_rendered

Current assistance and needs can be marked inactive when a later verified profile replaces them. Rendered assistance is append-only.

## follow_ups and follow_up_history

Status values: new, pending_review, assigned, in_progress, referred, awaiting_resident, completed, closed, cancelled. History is inserted when the status changes.

## household_assignments and staff_block_assignments

Assignments grant a volunteer or coordinator access to one household. Block scope grants a coordinator access to the households in a block.

## household_classifications

Types TT, HH, and MMB. Values yes, no, unknown, not_applicable. Labels and descriptions live in `app_settings.classification_definitions` because the operational meaning is not confirmed.

## data_collection_notices

Records the notice version and whether the resident acknowledged it, declined, or the status was not recorded.

## audit_logs, auth_events, idempotency_keys, invitations, app_settings, rate_limit_buckets

Audit logs store field names and a request reference. Auth events store an email and an event type, not a token. Rate-limit buckets are reachable only through `consume_rate_limit`. `app_settings` is a single row (`id = 1`) holding the test/production flag, suppression threshold, age thresholds, retention months, notice text, reference prefix, MFA requirement, race-reporting switch, and `allow_passcode_signin`. That flag chooses **Test passcode only** (`true`) or **Email invitation only** (`false`). The shared test passcode is not stored in the database.
