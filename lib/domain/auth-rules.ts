import type { AppState } from "@/lib/domain/types";

export function evaluateOtpRequest(
  email: string,
  state: Pick<AppState, "users" | "invitations">,
  nowIso: string,
): { ok: true } | { ok: false; code: "revoked" | "invitation_required"; error: string } {
  const normalised = email.trim().toLowerCase();
  const user = state.users.find((item) => item.email.toLowerCase() === normalised);
  if (user?.accountStatus === "deactivated") {
    return { ok: false, code: "revoked", error: "This account has been deactivated." };
  }
  if (user && (user.accountStatus === "active" || user.accountStatus === "pending")) {
    return { ok: true };
  }
  const invitation = state.invitations.find(
    (item) => item.email.toLowerCase() === normalised && item.status === "pending" && item.expiresAt > nowIso,
  );
  if (invitation) return { ok: true };
  return {
    ok: false,
    code: "invitation_required",
    error: "Registration is invitation-only. Ask a PA administrator for an invitation.",
  };
}
