import { deploymentMode, isSupabaseConfigured } from "@/lib/config";

export function GET() {
  return Response.json({
    ok: true,
    mode: deploymentMode(),
    supabaseConfigured: isSupabaseConfigured(),
    environment: process.env.NEXT_PUBLIC_CDWF_ENVIRONMENT === "production" ? "production" : "test",
  });
}
