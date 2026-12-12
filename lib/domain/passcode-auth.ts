import { createHash, timingSafeEqual } from "node:crypto";
import { rateLimit, rateLimitExceeded } from "@/lib/domain/rate-limit";
import type { Role } from "@/lib/domain/types";

export const PASSCODE_FAILURE_LIMIT = 8;
export const PASSCODE_FAILURE_WINDOW_MS = 15 * 60 * 1000;

export const PASSCODE_TEST_ACCOUNTS: Record<Role, { email: string; displayName: string }> = {
  volunteer: { email: "passcode-volunteer@cdwf.test", displayName: "Test Volunteer" },
  coordinator: { email: "passcode-coordinator@cdwf.test", displayName: "Test Coordinator" },
  administrator: { email: "passcode-admin@cdwf.test", displayName: "Test Administrator" },
};

/** Seeded fictitious blocks a test coordinator must be able to open immediately. */
export const SEEDED_DEMO_BLOCKS = [
  { id: "00000000-0000-4000-8000-000000000010", blockNumber: "101", streetName: "Fictitious Crescent" },
  { id: "00000000-0000-4000-8000-000000000011", blockNumber: "102", streetName: "Fictitious Crescent" },
  { id: "00000000-0000-4000-8000-000000000012", blockNumber: "215", streetName: "Sample Avenue" },
] as const;

export type PasscodeBlockReason = "production" | "not_configured" | "unavailable" | "disabled";

export type PasscodeGateInput = {
  publicEnvironment: "test" | "production";
  databaseEnvironment: "test" | "production" | null;
  configuredPasscode: string | null | undefined;
  allowPasscodeSignIn: boolean;
};

export type PasscodeAttemptInput = PasscodeGateInput & {
  role: string;
  passcode: string;
};

export type PasscodeAttemptResult =
  | { ok: true; role: Role; email: string; displayName: string }
  | { ok: false; status: 400 | 401 | 403; error: string };

const UNAVAILABLE = "Test passcode sign-in is not available.";

export function isPasscodeTestEmail(email: string): boolean {
  const normalised = email.trim().toLowerCase();
  return Object.values(PASSCODE_TEST_ACCOUNTS).some((account) => account.email === normalised);
}

export function isPasscodeRole(value: string): value is Role {
  return value === "volunteer" || value === "coordinator" || value === "administrator";
}

/**
 * Compares two passcodes without an early return on length.
 * Both values are hashed to equal-length digests before `timingSafeEqual`.
 */
export function passcodesMatch(provided: string, expected: string): boolean {
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

export function passcodeSignInBlockReason(input: PasscodeGateInput): PasscodeBlockReason | null {
  if (input.publicEnvironment === "production" || input.databaseEnvironment === "production") return "production";
  if (!input.configuredPasscode?.trim()) return "not_configured";
  if (input.databaseEnvironment !== "test") return "unavailable";
  if (!input.allowPasscodeSignIn) return "disabled";
  return null;
}

export function passcodeSignInAvailable(input: PasscodeGateInput): boolean {
  return passcodeSignInBlockReason(input) === null;
}

export type ConnectedSignInMethod = "passcode" | "email";

/**
 * A connected deployment shows exactly one sign-in method.
 * `passcode` is test passcode only. `email` is email invitation only.
 * Fictitious Demo Mode does not use this choice.
 */
export function connectedSignInMethod(input: PasscodeGateInput): ConnectedSignInMethod {
  return passcodeSignInAvailable(input) ? "passcode" : "email";
}

export function evaluatePasscodeAttempt(input: PasscodeAttemptInput): PasscodeAttemptResult {
  const block = passcodeSignInBlockReason(input);
  if (block === "disabled") {
    return { ok: false, status: 403, error: "Test passcode sign-in is turned off. Use an email invitation." };
  }
  if (block) return { ok: false, status: 403, error: UNAVAILABLE };
  if (!isPasscodeRole(input.role)) {
    return { ok: false, status: 400, error: "Choose Volunteer, Coordinator, or Administrator." };
  }
  const expected = input.configuredPasscode?.trim() ?? "";
  if (!passcodesMatch(input.passcode.trim(), expected)) {
    return { ok: false, status: 401, error: "That test passcode was not accepted." };
  }
  const account = PASSCODE_TEST_ACCOUNTS[input.role];
  return { ok: true, role: input.role, email: account.email, displayName: account.displayName };
}

/**
 * TOTP enrolment stays in force for invited administrators and for every
 * administrator when the deployment is production. Dedicated test-passcode
 * administrators are exempt only while both environment flags are still test.
 */
export function shouldEnforceAdminMfa(input: {
  role: string;
  requireAdminMfa: boolean;
  publicEnvironment: "test" | "production";
  databaseEnvironment: "test" | "production";
  passcodeTestAccount: boolean;
}): boolean {
  if (!input.requireAdminMfa || input.role !== "administrator") return false;
  if (input.publicEnvironment === "production" || input.databaseEnvironment === "production") return true;
  if (input.passcodeTestAccount) return false;
  return true;
}

export function isSeededDemoBlock(block: { id: string; blockNumber: string; streetName: string }): boolean {
  return SEEDED_DEMO_BLOCKS.some(
    (seed) => seed.id === block.id || (seed.blockNumber === block.blockNumber && seed.streetName === block.streetName),
  );
}

export function passcodeFailureKey(address: string): string {
  const trimmed = address.trim().slice(0, 80) || "unknown";
  return `passcode-fail:${trimmed}`;
}

export function passcodeFailuresBlocked(address: string, now = Date.now()): boolean {
  return rateLimitExceeded(passcodeFailureKey(address), PASSCODE_FAILURE_LIMIT, now);
}

export function recordPasscodeFailure(address: string, now = Date.now()): { blocked: boolean } {
  const result = rateLimit(passcodeFailureKey(address), PASSCODE_FAILURE_LIMIT, PASSCODE_FAILURE_WINDOW_MS, now);
  return { blocked: !result.ok };
}
