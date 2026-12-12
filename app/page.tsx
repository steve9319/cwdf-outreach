import { LandingPage } from "@/components/screens/sign-in";
import { publicEnvironment } from "@/lib/config";
import { connectedSignInMethod } from "@/lib/domain/passcode-auth";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function Page() {
  return <LandingPage passcodeSignInOffered={await passcodeOffer()} />;
}

async function passcodeOffer(): Promise<boolean> {
  const configuredPasscode = process.env.TEST_SIGNIN_PASSCODE;
  const envEnvironment = publicEnvironment();
  if (envEnvironment === "production" || !configuredPasscode?.trim()) return false;
  try {
    const admin = createSupabaseAdmin();
    if (!admin) return false;
    const { data, error } = await admin.from("app_settings").select("environment, allow_passcode_signin").eq("id", 1).maybeSingle();
    if (error || !data) return false;
    return connectedSignInMethod({
      publicEnvironment: envEnvironment,
      databaseEnvironment: data.environment === "production" ? "production" : "test",
      configuredPasscode,
      allowPasscodeSignIn: data.allow_passcode_signin === true,
    }) === "passcode";
  } catch {
    return false;
  }
}
