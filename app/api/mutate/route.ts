import { buildExport } from "@/lib/domain/mutate";
import { parseProfile, parseQuickVisit } from "@/lib/domain/validation";
import { nowInSingapore } from "@/lib/domain/dates";
import { isSupabaseConfigured } from "@/lib/config";
import { loadAuthorizedState } from "@/lib/supabase/load-state";
import { logDatabaseRpcError, mapDatabaseRpcError } from "@/lib/supabase/rpc-error";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { ok: false, error: "Supabase is not connected. Use Fictitious Demo / Evaluation Mode.", code: "validation" },
      { status: 503 },
    );
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return Response.json({ ok: false, error: "Supabase is not connected.", code: "validation" }, { status: 503 });
  const loaded = await loadAuthorizedState(supabase);
  if (!loaded.session || !loaded.state || loaded.session.accountStatus !== "active") {
    return Response.json({ ok: false, error: "Sign in again.", code: "forbidden" }, { status: 401 });
  }
  const body = (await request.json()) as { action?: string; input?: unknown };
  const deps = { ids: Array.from({ length: 8 }, () => crypto.randomUUID()), nowIso: new Date().toISOString(), today: nowInSingapore().date };
  if (body.action === "quick_visit") {
    const parsed = parseQuickVisit(body.input);
    if (!parsed.ok) return Response.json({ ok: false, error: parsed.error, code: "validation" }, { status: 400 });
    const { data, error } = await supabase.rpc("submit_quick_visit", { payload: parsed.data });
    if (error) return databaseRpcFailure("submit_quick_visit", error, "The visit could not be saved.");
    return Response.json({ ok: true, data });
  }
  if (body.action === "profile") {
    const parsed = parseProfile(body.input);
    if (!parsed.ok) return Response.json({ ok: false, error: parsed.error, code: "validation" }, { status: 400 });
    const { data, error } = await supabase.rpc("submit_household_profile", { payload: parsed.data });
    if (error) return databaseRpcFailure("submit_household_profile", error, "The household profile could not be saved.");
    return Response.json({ ok: true, data });
  }
  if (body.action === "export") {
    const result = buildExport(loaded.state, loaded.session, deps);
    if (!result.ok) return Response.json({ ok: false, error: result.error, code: result.code }, { status: 403 });
    await supabase.from("audit_logs").insert({
      user_id: loaded.session.userId,
      action: "export",
      entity_type: "export",
      changed_field_names: ["record_count"],
      request_reference: `${result.data.recordCount}`,
    });
    return Response.json({ ok: true, data: { sheets: result.data.sheets, recordCount: result.data.recordCount } });
  }
  if (body.action === "settings") {
    const input = body.input as { allowPasscodeSignIn?: unknown } | null;
    const keys = input && typeof input === "object" ? Object.keys(input) : [];
    if (keys.length === 1 && keys[0] === "allowPasscodeSignIn" && typeof input?.allowPasscodeSignIn === "boolean") {
      if (loaded.session.role !== "administrator") {
        return Response.json({ ok: false, error: "You do not have permission to do that.", code: "forbidden" }, { status: 403 });
      }
      const { error } = await supabase
        .from("app_settings")
        .update({ allow_passcode_signin: input.allowPasscodeSignIn, updated_at: new Date().toISOString() })
        .eq("id", 1);
      if (error) {
        return Response.json(
          { ok: false, error: "The sign-in setting could not be saved. Apply the latest database migration and try again.", code: "validation" },
          { status: 400 },
        );
      }
      await supabase.from("audit_logs").insert({
        user_id: loaded.session.userId,
        action: "update",
        entity_type: "app_settings",
        changed_field_names: ["allow_passcode_signin"],
        request_reference: crypto.randomUUID(),
      });
      return Response.json({ ok: true, data: { updated: true } });
    }
  }
  if (body.action === "follow_up") {
    const input = body.input as { id: string; status: string; outcome: string; remarks: string; assignedTo: string | null; dueDate: string | null };
    if (loaded.session.role === "volunteer") return Response.json({ ok: false, error: "You do not have permission to do that.", code: "forbidden" }, { status: 403 });
    const { error } = await supabase.from("follow_ups").update({ status: input.status, outcome: input.outcome, remarks: input.remarks, assigned_to: input.assignedTo, due_date: input.dueDate }).eq("id", input.id);
    if (error) return Response.json({ ok: false, error: "The follow-up could not be updated.", code: "forbidden" }, { status: 403 });
    return Response.json({ ok: true, data: { id: input.id } });
  }
  return Response.json({ ok: false, error: "That action is not available through the connected database yet.", code: "validation" }, { status: 400 });
}

function databaseRpcFailure(rpc: "submit_quick_visit" | "submit_household_profile", error: { code?: string; message?: string; details?: string; hint?: string }, fallback: string) {
  logDatabaseRpcError(rpc, error);
  const mapped = mapDatabaseRpcError(error, fallback);
  return Response.json(mapped.body, { status: mapped.status });
}
