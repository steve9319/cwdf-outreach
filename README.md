# CDWF Outreach

Mobile-first household outreach and assistance management for CDWF volunteers, coordinators, and PA administrators. This repository is a **test and evaluation system**. It is not approved for real resident information.

The public testing site shows a red banner: **TEST ENVIRONMENT — DO NOT ENTER REAL RESIDENT DATA**.

## What you can evaluate today

Supabase is not required for the first review. If `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are empty or still placeholders, the deployed app runs in **Fictitious Demo / Evaluation Mode**:

- A second banner says Supabase is not connected and that no real resident data may be entered.
- About 32 fictitious Singapore households are loaded in the browser session.
- Volunteers, a coordinator, an administrator, and a deactivated account can be opened without a password.
- Refreshing the page restores the original fictitious dataset. Household edits are not written to a database or to browser storage.
- A cookie named `cdwf_demo_profile` remembers only which demo role you picked.

When those Supabase variables are set to a real project and the app is redeployed, the same screens use Supabase Auth, PostgreSQL, and Row Level Security. See [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).

## Demo roles

| Role | Name | What to try |
| --- | --- | --- |
| Volunteer | Vera Volunteer | Quick visits, full profiles, assigned households DEMO-001, DEMO-004, and DEMO-014 |
| Volunteer | Victor Volunteer | A different assignment list |
| Coordinator | Calvin Coordinator | Blocks 101 and 102 on Fictitious Crescent, review queue, follow-ups |
| Administrator | Alicia Admin | Search, export, audit, settings, merge |
| Deactivated | Rita Revoked | Access is refused |

There are no passwords in this repository.

## Scripts

```bash
npm install
npm run dev
npm run test
npm run typecheck
npm run lint
npm run build
npm start
npm run test:e2e
```

`npm run build` does not need live Supabase credentials.

## Documentation

- [Supabase setup](docs/SUPABASE_SETUP.md)
- [Volunteer guide](docs/VOLUNTEER_GUIDE.md)
- [Administrator guide](docs/ADMIN_GUIDE.md)
- [Data dictionary](docs/DATA_DICTIONARY.md)
- [Security architecture](docs/SECURITY.md)
- [Known limitations](docs/LIMITATIONS.md)
- [PA handover](docs/PA_HANDOVER.md)
- [Backup and migration](docs/BACKUP_AND_MIGRATION.md)
- [Production checklist](docs/PRODUCTION_CHECKLIST.md)

## Stack

Next.js App Router, TypeScript, Tailwind CSS, shadcn-style components (Radix, CVA), Lucide, Zod, React Hook Form, Recharts, Supabase Auth and PostgreSQL, Vitest, and Playwright. Dates use `Asia/Singapore` and display as `DD MMM YYYY`.
