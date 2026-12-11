# Known limitations

- Supabase is not connected in the initial deployment. Demo mode is an evaluation surface, not an access-control boundary. A person who reads the JavaScript bundle can see the fictitious seed. Do not type real resident data there.
- Demo edits disappear on a full refresh. The role cookie does not contain household data.
- Connected-database writes for quick visits, profile submissions, follow-up status, and administrator export are implemented. Other administrator edits in a connected project still need the same SQL functions exercised against a real Supabase project before they are treated as production-ready. The demo path uses the tested domain functions for every screen.
- Administrator MFA enrolment is implemented as a requirement flag and Supabase-ready sign-in, not as a finished TOTP screen, because no Auth project is connected.
- The content security policy allows inline scripts so Next.js can boot. Nonces are not wired yet.
- Rate limiting in the app process is per instance. Use `consume_rate_limit` plus Supabase’s own auth limits when the project is connected. A shared limiter is still recommended before production.
- Ages stay at the reported value. They are not rolled forward on birthdays, because dates of birth are not collected.
- TT, HH, and MMB have no confirmed business definition.
- Coverage percentages are omitted when eligible-unit counts are unknown.
- The PWA does not offer offline household capture. That is deliberate.
- This build does not claim PA, IM8, or PDPA compliance.
