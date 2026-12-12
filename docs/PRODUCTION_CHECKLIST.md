# Production checklist

Do not enter real resident data until every item below is decided by the right owner. Shipping the technical controls in this repository is not that decision.

- [ ] PA has agreed the hosting environment and who operates it.
- [ ] A production database exists and is separate from this test project.
- [ ] Backups, restore drills, and retention are documented by the operator.
- [ ] Public sign-up is disabled. Invitations are the only way to create accounts.
- [ ] Administrator MFA is enrolled and required.
- [ ] The service-role key is stored as a server secret and is not in the client bundle.
- [ ] Row Level Security is still enabled on every table after release migrations.
- [ ] `allow_test_reset` is false.
- [ ] `TEST_SIGNIN_PASSCODE` is unset on the production deployment. Passcode sign-in is refused when the environment is production, including if `allow_passcode_signin` is still true.
- [ ] `NEXT_PUBLIC_CDWF_ENVIRONMENT` and `app_settings.environment` are changed to production only with written approval. Both must be production before the test banner is hidden.
- [ ] CDWF has confirmed the definitions of TT, HH, and MMB.
- [ ] The data-collection notice has been cleared for real use.
- [ ] Volunteer phones are managed under the organisation’s device rules. The app will not cache household pages, but device backups and screenshots are outside the app.
- [ ] Export permission is limited to named administrators and exports are reviewed in the audit log.
- [ ] A penetration test or equivalent review has been completed for the production URL.
- [ ] No real resident rows exist in the CDWF test project.
