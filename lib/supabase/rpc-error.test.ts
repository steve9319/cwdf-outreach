import { describe, expect, it, vi } from "vitest";
import { logDatabaseRpcError, mapDatabaseRpcError } from "@/lib/supabase/rpc-error";

const VISIT = "The visit could not be saved.";
const PROFILE = "The household profile could not be saved.";

describe("mapDatabaseRpcError", () => {
  it("returns 409 for a unique violation without echoing the stored key", () => {
    const mapped = mapDatabaseRpcError(
      {
        code: "23505",
        message: 'duplicate key value violates unique constraint "households_household_reference_key"',
        details: "Key (household_reference)=(DEMO-001) already exists.",
      },
      PROFILE,
    );
    expect(mapped.status).toBe(409);
    expect(mapped.body).toEqual({
      ok: false,
      error: "That record conflicts with an existing one. Try saving again.",
      code: "conflict",
    });
    expect(mapped.body.error).not.toContain("DEMO-001");
  });

  it("maps known business exceptions and leaves unexpected raise messages as database failures", () => {
    expect(mapDatabaseRpcError({ code: "P0001", message: "forbidden" }, VISIT)).toEqual({
      status: 403,
      body: { ok: false, error: "You do not have permission to do that.", code: "forbidden" },
    });
    expect(mapDatabaseRpcError({ code: "P0001", message: " confirmation_required " }, PROFILE)).toEqual({
      status: 400,
      body: {
        ok: false,
        error: "Confirm this is fictitious test data before saving.",
        code: "confirmation_required",
      },
    });
    const unexpected = mapDatabaseRpcError({ code: "P0001", message: "resident Mdm Demo Tan 61110001" }, PROFILE);
    expect(unexpected.status).toBe(500);
    expect(unexpected.body.code).toBe("database");
    expect(unexpected.body.error).toBe(PROFILE);
    expect(unexpected.body.error).not.toContain("61110001");
  });

  it("keeps known data errors as validation and sends other SQLSTATEs to 500", () => {
    for (const code of ["22007", "22P02", "23502", "23503", "23514"]) {
      const mapped = mapDatabaseRpcError({ code, message: "invalid input syntax for type uuid: \"61110001\"" }, VISIT);
      expect(mapped.status).toBe(400);
      expect(mapped.body.code).toBe("validation");
      expect(mapped.body.error).toBe(VISIT);
    }
    for (const code of ["42501", "42P01", "XX000", "08006", "PGRST202", ""]) {
      const mapped = mapDatabaseRpcError({ code, message: "connection failure" }, PROFILE);
      expect(mapped.status).toBe(500);
      expect(mapped.body).toEqual({ ok: false, error: PROFILE, code: "database" });
    }
  });
});

describe("logDatabaseRpcError", () => {
  it("logs the SQLSTATE and summary and omits resident values from details", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    logDatabaseRpcError("submit_household_profile", {
      code: "23505",
      message: 'duplicate key value violates unique constraint "households_household_reference_key"',
      details: "Key (household_reference)=(DEMO-001) already exists. Contact Mdm Demo Tan 61110001.",
      hint: "Unit 02-15 Fictitious Crescent",
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]).toEqual([
      "database rpc failed",
      {
        rpc: "submit_household_profile",
        code: "23505",
        message: 'duplicate key value violates unique constraint "households_household_reference_key"',
      },
    ]);
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).not.toContain("Mdm Demo Tan");
    expect(logged).not.toContain("61110001");
    expect(logged).not.toContain("Fictitious Crescent");
    spy.mockRestore();
  });
});
