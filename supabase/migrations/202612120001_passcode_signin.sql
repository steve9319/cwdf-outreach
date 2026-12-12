-- Test-only switch for shared passcode sign-in.
-- The passcode itself is never stored here. It lives only in the server
-- environment variable TEST_SIGNIN_PASSCODE.
-- Safe to run more than once.

alter table public.app_settings
  add column if not exists allow_passcode_signin boolean;

alter table public.app_settings
  alter column allow_passcode_signin set default true;

update public.app_settings
set allow_passcode_signin = true
where id = 1
  and allow_passcode_signin is null;

alter table public.app_settings
  alter column allow_passcode_signin set not null;

comment on column public.app_settings.allow_passcode_signin is
  'When true, a test deployment offers Test passcode only. When false, it offers Email invitation only. Production, and an empty TEST_SIGNIN_PASSCODE, still refuse passcode sign-in. The passcode is not stored in this table.';
