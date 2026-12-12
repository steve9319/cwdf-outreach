import { describe, expect, it } from "vitest";
import { resetRateLimits } from "@/lib/domain/rate-limit";
import {
  connectedSignInMethod,
  evaluatePasscodeAttempt,
  isSeededDemoBlock,
  passcodeFailuresBlocked,
  passcodesMatch,
  PASSCODE_FAILURE_LIMIT,
  recordPasscodeFailure,
  shouldEnforceAdminMfa,
  type PasscodeAttemptInput,
} from "@/lib/domain/passcode-auth";

const OPEN: PasscodeAttemptInput = {
  publicEnvironment: "test",
  databaseEnvironment: "test",
  configuredPasscode: "clementine-test",
  allowPasscodeSignIn: true,
  role: "coordinator",
  passcode: "clementine-test",
};

describe("passcode comparison", () => {
  it("accepts an exact passcode and rejects a different one", () => {
    expect(passcodesMatch("clementine-test", "clementine-test")).toBe(true);
    expect(passcodesMatch("clementine-test", "clementine-tesT")).toBe(false);
    expect(passcodesMatch("clementine-test-extra", "clementine-test")).toBe(false);
    expect(passcodesMatch("clementine", "clementine-test")).toBe(false);
  });

  it("compares equal-length digests so a different length does not throw", () => {
    expect(passcodesMatch("short", "a-much-longer-configured-passcode")).toBe(false);
    expect(passcodesMatch("a-much-longer-configured-passcode", "short")).toBe(false);
    expect(passcodesMatch("测试密码", "测试密码")).toBe(true);
  });
});

describe("passcode sign-in gate", () => {
  it("accepts a matching passcode for a test role when the switch is on", () => {
    const result = evaluatePasscodeAttempt(OPEN);
    expect(result).toEqual({
      ok: true,
      role: "coordinator",
      email: "passcode-coordinator@cdwf.test",
      displayName: "Test Coordinator",
    });
    expect(evaluatePasscodeAttempt({ ...OPEN, role: "administrator", passcode: "  clementine-test  " }).ok).toBe(true);
    expect(evaluatePasscodeAttempt({ ...OPEN, role: "volunteer" })).toMatchObject({
      ok: true,
      email: "passcode-volunteer@cdwf.test",
    });
  });

  it("rejects a wrong passcode", () => {
    const result = evaluatePasscodeAttempt({ ...OPEN, passcode: "nope" });
    expect(result).toMatchObject({ ok: false, status: 401 });
  });

  it("rejects an unknown role when sign-in is otherwise allowed", () => {
    const result = evaluatePasscodeAttempt({ ...OPEN, role: "superuser" });
    expect(result).toMatchObject({ ok: false, status: 400 });
  });

  it("hard-blocks production even when the database switch is on and the passcode matches", () => {
    for (const patch of [
      { publicEnvironment: "production" as const },
      { databaseEnvironment: "production" as const },
    ]) {
      const result = evaluatePasscodeAttempt({ ...OPEN, ...patch, allowPasscodeSignIn: true });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.status).toBe(403);
    }
  });

  it("hard-blocks an empty server passcode, including an empty submission", () => {
    for (const configuredPasscode of ["", "   ", null, undefined]) {
      const result = evaluatePasscodeAttempt({ ...OPEN, configuredPasscode, passcode: "" });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.status).toBe(403);
    }
  });

  it("rejects sign-in when an administrator has turned the switch off", () => {
    const result = evaluatePasscodeAttempt({ ...OPEN, allowPasscodeSignIn: false });
    expect(result).toMatchObject({ ok: false, status: 403 });
    expect(result.ok ? "" : result.error).toMatch(/turned off/i);
  });

  it("does not allow sign-in when the database environment could not be read", () => {
    const result = evaluatePasscodeAttempt({ ...OPEN, databaseEnvironment: null });
    expect(result).toMatchObject({ ok: false, status: 403 });
  });
});

describe("exclusive sign-in method", () => {
  const gate = {
    publicEnvironment: "test" as const,
    databaseEnvironment: "test" as const,
    configuredPasscode: "clementine-test",
    allowPasscodeSignIn: true,
  };

  it("offers test passcode only when the test switch is on and the server passcode is set", () => {
    expect(connectedSignInMethod(gate)).toBe("passcode");
  });

  it("offers email invitation only when the switch is off, in production, or when the passcode is unset", () => {
    expect(connectedSignInMethod({ ...gate, allowPasscodeSignIn: false })).toBe("email");
    expect(connectedSignInMethod({ ...gate, publicEnvironment: "production" })).toBe("email");
    expect(connectedSignInMethod({ ...gate, databaseEnvironment: "production" })).toBe("email");
    expect(connectedSignInMethod({ ...gate, configuredPasscode: "" })).toBe("email");
    expect(connectedSignInMethod({ ...gate, configuredPasscode: "   " })).toBe("email");
    expect(connectedSignInMethod({ ...gate, configuredPasscode: null })).toBe("email");
    expect(connectedSignInMethod({ ...gate, databaseEnvironment: null })).toBe("email");
  });
});

describe("administrator MFA exemption", () => {
  it("does not require TOTP enrolment for a test-passcode administrator in a test deployment", () => {
    expect(
      shouldEnforceAdminMfa({
        role: "administrator",
        requireAdminMfa: true,
        publicEnvironment: "test",
        databaseEnvironment: "test",
        passcodeTestAccount: true,
      }),
    ).toBe(false);
  });

  it("keeps MFA in force for invited administrators and for production", () => {
    expect(
      shouldEnforceAdminMfa({
        role: "administrator",
        requireAdminMfa: true,
        publicEnvironment: "test",
        databaseEnvironment: "test",
        passcodeTestAccount: false,
      }),
    ).toBe(true);
    expect(
      shouldEnforceAdminMfa({
        role: "administrator",
        requireAdminMfa: true,
        publicEnvironment: "production",
        databaseEnvironment: "production",
        passcodeTestAccount: true,
      }),
    ).toBe(true);
    expect(
      shouldEnforceAdminMfa({
        role: "administrator",
        requireAdminMfa: true,
        publicEnvironment: "test",
        databaseEnvironment: "production",
        passcodeTestAccount: true,
      }),
    ).toBe(true);
    expect(
      shouldEnforceAdminMfa({
        role: "volunteer",
        requireAdminMfa: true,
        publicEnvironment: "production",
        databaseEnvironment: "production",
        passcodeTestAccount: false,
      }),
    ).toBe(false);
  });
});

describe("seeded coordinator blocks", () => {
  it("covers the fictitious blocks from the seed", () => {
    expect(isSeededDemoBlock({ id: "other", blockNumber: "101", streetName: "Fictitious Crescent" })).toBe(true);
    expect(isSeededDemoBlock({ id: "00000000-0000-4000-8000-000000000011", blockNumber: "9", streetName: "Other" })).toBe(true);
    expect(isSeededDemoBlock({ id: "other", blockNumber: "215", streetName: "Sample Avenue" })).toBe(true);
    expect(isSeededDemoBlock({ id: "other", blockNumber: "88", streetName: "Harbour Road" })).toBe(false);
  });
});

describe("failed passcode rate limit", () => {
  it("blocks the next attempt after the failure limit", () => {
    resetRateLimits();
    const address = "203.0.113.10";
    const now = 1_700_000_000_000;
    for (let attempt = 0; attempt < PASSCODE_FAILURE_LIMIT; attempt += 1) {
      expect(passcodeFailuresBlocked(address, now)).toBe(false);
      expect(recordPasscodeFailure(address, now).blocked).toBe(false);
    }
    expect(passcodeFailuresBlocked(address, now)).toBe(true);
  });
});
