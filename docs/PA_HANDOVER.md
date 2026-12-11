# PA handover

CDWF can demonstrate this application. PA can take the source and the database later without rewriting the product.

## What transfers

- This Git repository.
- The PostgreSQL migrations in `supabase/migrations`.
- Environment-based configuration. Nothing environment-specific is hard-coded.
- Docker build instructions for a non-Vercel host.

## What PA would replace

| Piece | Current dependency | Portable alternative |
| --- | --- | --- |
| Hosting | Vercel | Any Node 22 host, using `npm run build` and `npm start`, or the Dockerfile |
| Login | Supabase Auth magic link / OTP | Keep Supabase, or replace `lib/supabase` with another OIDC provider. Profiles stay in Postgres. |
| Database | Supabase Postgres | Any Postgres 15+ database. The `auth.users` foreign key is created only when that schema is absent. `auth.uid()` is used by RLS and must be provided by the identity layer. |
| File export | Generated in the app | No Vercel Blob or other proprietary store |

Vercel-specific behaviour is limited to hosting and the automatic deploy on the production branch. The app does not call other Vercel services.

## Suggested handover sequence

1. PA reviews the security notes and the production checklist.
2. PA provisions its own Postgres and identity provider.
3. PA runs the migrations into an empty database.
4. PA sets the environment variables and builds the app.
5. A named administrator profile is inserted for a PA-controlled email.
6. CDWF’s test project is retired. It must not be reused as production.
7. The test banner stays until both `NEXT_PUBLIC_CDWF_ENVIRONMENT` and `app_settings.environment` are `production`, and only after written approval.

Enterprise SSO can sit in front of the profile table later. The role still has to be stored on `profiles` and enforced by RLS, not only by the identity provider.
