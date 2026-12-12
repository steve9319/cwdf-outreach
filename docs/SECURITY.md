# Security architecture

This document describes the controls in the repository. It does not claim that the system meets PA, government, or Singapore data-protection approval. Those approvals are still required before any real resident data is entered. See [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md).

## Data handling

Resident fields are confidential. The test deployment shows a persistent banner and, until the environment is explicitly production, requires a fictitious-data confirmation. Demo mode keeps edits in React memory for the session. It does not use localStorage, sessionStorage, or IndexedDB for household records. The service worker caches only the public shell (`/`, offline page, manifest, icons). It does not cache `/api`, `/households`, `/visits`, or other authenticated pages.

## Access control

Permissions are checked in application functions and again in PostgreSQL.

- Volunteers are submit-only unless a row in `household_assignments` is active.
- Coordinators are limited to block scope and assignments.
- Administrators manage users, exports, audit, and configuration.
- A volunteer who changes an id in the address bar receives the same message whether the household is missing or belongs to someone else.
- Search and export APIs refuse volunteers.
- Role changes by a non-administrator fail in the app and in a database trigger.
- Deactivated accounts fail the next action. Demo mode drops them out of the workspace immediately.
- The last active administrator cannot be removed.

Supabase submissions use security-definer functions so a volunteer insert does not need a policy that would also let them read every household.

## Session and transport

The anon key is public by design. The service-role key is read only on the server. Sessions use Supabase cookies, refreshed in `proxy.ts`. Invitation checks run before a sign-in code is sent, with an in-memory rate limit and an optional database limiter. Administrators are expected to enrol TOTP when Auth is connected.

A shared test passcode is optional and server-only (`TEST_SIGNIN_PASSCODE`). It is never sent to the browser. Connected sign-in is one method at a time. The sign-in page shows only the test passcode form when the deployment is a test, the variable is set, and `app_settings.allow_passcode_signin` is true. Otherwise it shows only the email invitation form. The API compares the passcode with a constant-time digest check, rate-limits failed attempts, and returns 403 when the switch is off, when the public environment is production, when the database environment is production, or when the variable is empty. A success creates a Supabase Auth session for a dedicated test account. Those test administrators skip TOTP enrolment in a test deployment. Invited administrators and production do not.

HTTPS is provided by Vercel. Security headers include a content security policy, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy, and a locked-down permissions policy. There is no analytics or advertising script. Production CSP does not include `unsafe-eval`. `unsafe-inline` remains because the Next.js runtime injects inline bootstrap scripts. Tightening that with nonces is a production follow-up.

## Input and export

Zod validates forms. NRIC-like values are rejected. Exports neutralise cells that start with `=`, `+`, `-`, `@`, or a tab. Audit records name the fields that changed and the export count. They do not store the payload, passwords, or tokens.

## What is intentionally absent

No political profiling, electoral targeting, or automated persuasion. No eligibility engine. Race is not an input to priority. Small demographic groups are suppressed. Real resident data must not be entered until hosting, governance, and security approval are complete.
