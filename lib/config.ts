export type DeploymentMode = "demo" | "supabase";

const PLACEHOLDER_MARKERS = ["your-project", "your-anon", "changeme", "example.supabase.co", "your_anon_key"];

export function isSupabaseConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  if (!url || !key || key.length < 30) return false;
  const lowered = `${url} ${key}`.toLowerCase();
  if (PLACEHOLDER_MARKERS.some((marker) => lowered.includes(marker))) return false;
  try {
    const parsed = new URL(url);
    const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (parsed.protocol !== "https:" && !local) return false;
    if (parsed.protocol === "http:" && !local) return false;
    return true;
  } catch {
    return false;
  }
}

export function deploymentMode(env: Record<string, string | undefined> = process.env): DeploymentMode {
  return isSupabaseConfigured(env) ? "supabase" : "demo";
}

export function publicEnvironment(env: Record<string, string | undefined> = process.env): "test" | "production" {
  return env.NEXT_PUBLIC_CDWF_ENVIRONMENT === "production" ? "production" : "test";
}

export function showTestBanner(input: {
  mode: DeploymentMode;
  envEnvironment: "test" | "production";
  databaseEnvironment: "test" | "production" | null;
}): boolean {
  if (input.mode === "demo") return true;
  if (input.envEnvironment !== "production") return true;
  if (input.databaseEnvironment !== "production") return true;
  return false;
}

export function appBaseUrl(env: Record<string, string | undefined> = process.env): string {
  const configured = env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return "";
}
