import { isSupabaseConfigured } from "@/lib/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadAuthorizedState } from "@/lib/supabase/load-state";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return Response.json({
      session: null,
      state: null,
      environment: null,
      error: "Supabase is not connected. The app is running in Fictitious Demo / Evaluation Mode.",
    });
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return Response.json({ session: null, state: null, environment: null, error: "Supabase is not connected." });
  }
  const loaded = await loadAuthorizedState(supabase);
  return Response.json(loaded);
}
