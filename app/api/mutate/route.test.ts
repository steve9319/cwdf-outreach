import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProfileInput, QuickVisitInput } from "@/lib/domain/types";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@/lib/config", () => ({ isSupabaseConfigured: () => true }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ rpc }),
}));
vi.mock("@/lib/supabase/load-state", () => ({
  loadAuthorizedState: async () => ({
    session: {
      userId: "00000000-0000-4000-8000-000000000003",
      role: "volunteer",
      displayName: "Vera Volunteer",
      email: "demo-volunteer@example.test",
      accountStatus: "active",
    },
    state: { settings: { environment: "test" } },
    environment: "test",
  }),
}));

import { POST } from "@/app/api/mutate/route";

function quickInput(): QuickVisitInput {
  return {
    blockNumber: "215",
    streetName: "Sample Avenue",
    unitNumber: "04-01",
    postalCode: "",
    visitDate: "2026-12-12",
    visitTime: "10:15",
    doorStatus: "closed",
    visitOutcome: "no_response",
    remarks: "",
    idempotencyKey: "quick-visit-key",
    fictitiousConfirmed: false,
  };
}

function profileInput(): ProfileInput {
  return {
    mode: "door_to_door",
    blockNumber: "999",
    streetName: "Playwright Lane",
    unitNumber: "03-03",
    postalCode: "",
    visitDate: "2026-12-12",
    visitTime: "16:10",
    doorStatus: "open",
    visitOutcome: "resident_contacted",
    remarks: "",
    idempotencyKey: "profile-submit-1",
    fictitiousConfirmed: false,
    eventId: "",
    adHocEventName: "",
    eventLocation: "",
    housingType: "hdb_rental",
    contactName: "Mdm Form Example",
    contactNumber: "61112222",
    race: "unknown",
    preferredLanguage: "english",
    preferredContactMethod: "telephone",
    composition: "elderly_alone",
    reportedHouseholdSize: "1",
    husband: { ageStatus: "not_applicable", ageYears: "" },
    wife: { ageStatus: "known", ageYears: "81" },
    children: [],
    others: [],
    currentAssistanceStatus: "no_current_assistance",
    assistanceRecords: [],
    additionalAssistanceStatus: "none_required",
    needs: [],
    rendered: [],
    classifications: { TT: "unknown", HH: "unknown", MMB: "unknown" },
    followUp: { enabled: false, description: "", priority: "routine", dueDate: "", categoryId: "" },
    noticeAcknowledgement: "acknowledged",
    householdId: null,
  };
}

function post(action: string, input: unknown) {
  return POST(
    new Request("http://localhost/api/mutate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, input }),
    }),
  );
}

describe("mutate RPC error mapping", () => {
  beforeEach(() => {
    rpc.mockReset();
  });

  it.each([
    ["quick_visit", "submit_quick_visit", quickInput, "The visit could not be saved."],
    ["profile", "submit_household_profile", profileInput, "The household profile could not be saved."],
  ] as const)("maps %s unique violations to 409 and unexpected errors to 500", async (action, rpcName, input, fallback) => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    rpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: "23505",
        message: 'duplicate key value violates unique constraint "households_household_reference_key"',
        details: "Key (household_reference)=(DEMO-001) already exists.",
        hint: "Mdm Form Example 61112222",
      },
    });
    const conflict = await post(action, input());
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toEqual({
      ok: false,
      error: "That record conflicts with an existing one. Try saving again.",
      code: "conflict",
    });

    rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0001", message: "forbidden", details: "Mdm Form Example", hint: null },
    });
    const forbidden = await post(action, input());
    expect(forbidden.status).toBe(403);
    expect(await forbidden.json()).toEqual({
      ok: false,
      error: "You do not have permission to do that.",
      code: "forbidden",
    });

    rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "22P02", message: "invalid input syntax for type date: \"tomorrow\"", details: "61112222", hint: null },
    });
    const validation = await post(action, input());
    expect(validation.status).toBe(400);
    expect(await validation.json()).toEqual({ ok: false, error: fallback, code: "validation" });

    rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "XX000", message: "internal error", details: "Mdm Form Example 61112222", hint: "Unit 03-03" },
    });
    const unexpected = await post(action, input());
    expect(unexpected.status).toBe(500);
    expect(await unexpected.json()).toEqual({ ok: false, error: fallback, code: "database" });

    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).toContain(rpcName);
    expect(logged).toContain("23505");
    expect(logged).toContain("XX000");
    expect(logged).not.toContain("Mdm Form Example");
    expect(logged).not.toContain("61112222");
    expect(logged).not.toContain("DEMO-001");
    expect(rpc).toHaveBeenCalledWith(rpcName, expect.objectContaining({ payload: expect.objectContaining({ fictitiousConfirmed: false }) }));
    spy.mockRestore();
  });

  it("keeps form validation on HTTP 400 and does not log a database error", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await post("quick_visit", { ...quickInput(), blockNumber: "" });
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("validation");
    expect(rpc).not.toHaveBeenCalled();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("returns the saved profile when the RPC succeeds", async () => {
    rpc.mockResolvedValueOnce({ data: { visitId: "visit-1", message: "Record saved" }, error: null });
    const response = await post("profile", profileInput());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, data: { visitId: "visit-1", message: "Record saved" } });
  });
});
