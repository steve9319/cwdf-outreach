# Backup and migration

## Test database

Supabase test projects should use the provider’s backups while they hold only fictitious data. Before any restore drill, confirm the target is still marked `environment = 'test'`.

`reset_fictitious_data` deletes household rows. It runs only for an active administrator, only when `allow_test_reset` is true, and only when the environment is not production. It does not reload the demo seed. After a reset, load `supabase/seed.sql` again if you need the starter rows.

## Moving to another Postgres

1. Put the application in read-only use.
2. Take a logical backup (`pg_dump`) of the public schema, excluding `rate_limit_buckets` if you do not need it.
3. Restore into the new database.
4. Run any migrations that are not already in the dump.
5. Point `SUPABASE_DB_URL` or the new host at the restored database.
6. Rebuild the app if URL or anon key changed.
7. Sign in as an administrator and open a known fictitious record before inviting anyone else.

Do not restore a test dump into the future production database.

## Retention

`app_settings.retention_months` and `archive_after_months` are configuration only. A scheduled archive job is not included. PA should decide the real retention rule and implement the job in the database they operate.

## Self-hosting

```bash
docker build -t cdwf-outreach .
docker run --rm -p 3000:3000 \
  -e SUPABASE_SERVICE_ROLE_KEY \
  cdwf-outreach
```

Public Supabase values, if any, must be build arguments. See the Dockerfile. An empty build stays in fictitious demo mode.
