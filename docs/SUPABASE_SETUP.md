# Supabase setup

The app runs without Supabase. Connect a project only when you are ready to store the fictitious evaluation records in PostgreSQL. Do not point this deployment at a future production database.

`NEXT_PUBLIC_*` values are inlined at build time. After you change them in Vercel, redeploy.

## Environment variables

Set these in Vercel (or `.env.local` for local development). Copy the names from `.env.example`.

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Project URL, for example `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Anon key. It is meant to be public. Row Level Security must stay enabled. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Invitation emails. Never prefix it with `NEXT_PUBLIC` and never put it in the browser. |
| `SUPABASE_DB_URL` | Migrations only | Postgres URI from the Supabase dashboard. The Next.js app does not use it at runtime. |
| `NEXT_PUBLIC_APP_URL` | Public | Site URL, for example `https://cdwf-outreach.vercel.app` |
| `NEXT_PUBLIC_CDWF_ENVIRONMENT` | Public | `test` (default) or `production`. Production also requires `app_settings.environment = 'production'`. |
| `TEST_SIGNIN_PASSCODE` | Server only | Shared passcode for test evaluation sign-in. Never prefix it with `NEXT_PUBLIC`. Leave it empty to hide and reject passcode sign-in. Do not set it on a production deployment. |

Placeholder values such as `your-project` are treated as “not connected”, so the fictitious demo stays on.

## Database

1. Create a Supabase project for **testing**. Keep it separate from any future production project.
2. In the SQL editor, run `supabase/migrations/202612110001_init.sql`.
3. Run `supabase/migrations/202612110002_profile_submission.sql`.
4. Run the remaining files in `supabase/migrations` in filename order. That includes `202612120001_optional_fictitious_confirmation.sql`, `202612120001_passcode_signin.sql` (`app_settings.allow_passcode_signin`, default true; the passcode is not stored), and `202612120002_guard_household_ref_seq.sql`. The last one moves `household_ref_seq` past references already stored on `households` and makes `submit_household_profile` skip a reference that is already taken. `fictitiousConfirmed` stays optional.
5. Optional for local CLI users: `supabase/seed.sql` inserts fictitious staff accounts and sample households, then advances `household_ref_seq` past those references. It refuses to run when `app_settings.environment` is `production`.
6. Confirm every table has Row Level Security enabled. The first migration does this.

The Supabase CLI layout is the `supabase/migrations` folder. You can also paste the files into the SQL editor in order.

## Auth settings

In Authentication → Providers, enable email. Use magic links or email codes.

- Turn **off** public sign-ups. The app also checks invitations and active profiles before it sends a code.
- Set Site URL to `NEXT_PUBLIC_APP_URL`.
- Add redirect URL `{NEXT_PUBLIC_APP_URL}/auth/callback`.
- Set the JWT expiry to about one hour and enable refresh-token rotation.
- For administrators, enable TOTP MFA. `app_settings.require_admin_mfa` defaults to true. Enrolment uses Supabase Auth when the project is connected. The demo banner explains that MFA is not active until then.
- Dedicated test-passcode administrators (`passcode-admin@cdwf.test`) are not sent through TOTP enrolment while the deployment is still a test, so evaluation is not blocked. Invited administrator accounts, and every administrator in production, still follow the MFA requirement. If the Auth project uses a hook that rejects every user without a factor, exempt users whose `app_metadata.cdwf_passcode_test` is true.

## Test passcode sign-in

Use this only on a test project. The two connected sign-in methods are mutually exclusive: **Test passcode only** or **Email invitation only**. Fictitious Demo Mode is unchanged when Supabase is not connected.

1. Apply `supabase/migrations/202612120001_passcode_signin.sql` on the test database. It adds `app_settings.allow_passcode_signin`. No further migration is required to switch between the two methods.
2. In Vercel, set `TEST_SIGNIN_PASSCODE` on the **test** deployment only. It is a server variable. Do not use the `NEXT_PUBLIC_` prefix. Redeploy so the server process picks it up.
3. Sign in as an administrator. Open Administration → Settings. Choose **Test passcode only** (`allow_passcode_signin = true`) or **Email invitation only** (`allow_passcode_signin = false`). Saving writes that column and an audit row. The default after the migration is **Test passcode only**.
4. Open the sign-in page. When the deployment is a test, the variable is set, and **Test passcode only** is selected, the page shows only the test passcode form: a role picker (Volunteer, Coordinator, or Administrator), a masked passcode field, and the test-data notice. The email invitation form is hidden. The server creates a real Supabase Auth session for `passcode-volunteer@cdwf.test`, `passcode-coordinator@cdwf.test`, or `passcode-admin@cdwf.test`. The coordinator is given block scope for the seeded fictitious blocks (Fictitious Crescent 101 and 102, and Sample Avenue 215) when those blocks exist.
5. Choose **Email invitation only**, or leave `TEST_SIGNIN_PASSCODE` unset, to show only the invitation email form. Passcode sign-in stays hidden and `POST /api/auth/passcode` returns 403 when `allow_passcode_signin` is false, when `NEXT_PUBLIC_CDWF_ENVIRONMENT` is `production`, when `app_settings.environment` is `production`, or when the variable is empty.

## First administrator

After the migrations:

```sql
insert into public.profiles (display_name, email, role, account_status)
values ('Your Name', 'you@example.com', 'administrator', 'active');
```

Use an email you control. Sign in from the app. `link_profile_for_current_user` attaches the Auth user to that profile. Do not use the `@example.test` demo addresses for a real mailbox.

Invite later users from Administration → Users. That path needs `SUPABASE_SERVICE_ROLE_KEY` because Supabase must send the invite while public sign-up stays disabled.

## What the connected app enforces

- Anonymous visitors cannot read household tables.
- Volunteers can submit visits and profiles. They can select a household only when they have an active assignment.
- Coordinators can read households in their block scope or assignments.
- Administrators can read the authorised tables. Exports are refused for every other role in the API before a query runs.
- Profile role and status changes are rejected in the database unless the caller is an active administrator.
- Audit logs are append-only.
- Quick visits and profile submissions go through `submit_quick_visit` and `submit_household_profile`, which do not return an existing confidential profile to a volunteer.

Demo mode does not use these policies. It is labelled as such and must not receive real resident data.
