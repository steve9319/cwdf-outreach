import { issuePasscodeSession, logPasscodeFailure } from "@/lib/auth/passcode-session";
import { publicEnvironment, isSupabaseConfigured } from "@/lib/config";
import {
  evaluatePasscodeAttempt,
  isPasscodeRole,
  PASSCODE_TEST_ACCOUNTS,
  passcodeFailuresBlocked,
  recordPasscodeFailure,
} from "@/lib/domain/passcode-auth";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "unknown";
  return first.trim().slice(0, 80) || "unknown";
}

export async function POST(request: Request) {
  let body: { role?: unknown; passcode?: unknown };
  try {
    body = (await request.json()) as { role?: unknown; passcode?: unknown };
  } catch {
    return Response.json({ ok: false, error: "Choose a role and enter the test passcode." }, { status: 400 });
  }
  const role = typeof body.role === "string" ? body.role : "";
  const passcode = typeof body.passcode === "string" ? body.passcode : "";
  const configuredPasscode = process.env.TEST_SIGNIN_PASSCODE;
  const envEnvironment = publicEnvironment();

  if (envEnvironment === "production" || !configuredPasscode?.trim()) {
    const blocked = evaluatePasscodeAttempt({
      publicEnvironment: envEnvironment,
      databaseEnvironment: "test",
      configuredPasscode,
      allowPasscodeSignIn: true,
      role,
      passcode,
    });
    return Response.json({ ok: false, error: blocked.ok ? "Test passcode sign-in is not available." : blocked.error }, { status: 403 });
  }
  if (!isSupabaseConfigured()) {
    return Response.json({ ok: false, error: "Supabase is not connected. Use a fictitious demo role instead." }, { status: 503 });
  }
  const admin = createSupabaseAdmin();
  if (!admin) {
    return Response.json(
      { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured, so test passcode sign-in cannot be started." },
      { status: 503 },
    );
  }

  const { data, error } = await admin.from("app_settings").select("environment, allow_passcode_signin, require_admin_mfa").eq("id", 1).maybeSingle();
  const databaseEnvironment = !error && data ? (data.environment === "production" ? "production" : "test") : null;
  const allowPasscodeSignIn = !error && data ? data.allow_passcode_signin === true : false;
  const requireAdminMfa = !error && data ? data.require_admin_mfa !== false : true;

  const address = clientAddress(request);
  if (passcodeFailuresBlocked(address)) {
    return Response.json({ ok: false, error: "Too many failed passcode attempts. Wait a few minutes and try again." }, { status: 429 });
  }

  const decision = evaluatePasscodeAttempt({
    publicEnvironment: envEnvironment,
    databaseEnvironment,
    configuredPasscode,
    allowPasscodeSignIn,
    role,
    passcode,
  });
  if (!decision.ok) {
    if (decision.status === 401) {
      recordPasscodeFailure(address);
      const attemptedEmail = isPasscodeRole(role) ? PASSCODE_TEST_ACCOUNTS[role].email : "passcode-signin@cdwf.test";
      await logPasscodeFailure(attemptedEmail);
    }
    return Response.json({ ok: false, error: decision.error }, { status: decision.status });
  }

  const issued = await issuePasscodeSession({
    role: decision.role,
    requireAdminMfa,
    publicEnvironment: envEnvironment,
    databaseEnvironment: databaseEnvironment === "production" ? "production" : "test",
  });
  if (!issued.ok) return Response.json({ ok: false, error: issued.error }, { status: issued.status });
  return Response.json({ ok: true });
}
