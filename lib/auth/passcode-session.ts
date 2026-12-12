import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isPasscodeTestEmail,
  isSeededDemoBlock,
  PASSCODE_TEST_ACCOUNTS,
  shouldEnforceAdminMfa,
} from "@/lib/domain/passcode-auth";
import type { Role } from "@/lib/domain/types";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Admin = NonNullable<ReturnType<typeof createSupabaseAdmin>>;

type IssueInput = {
  role: Role;
  requireAdminMfa: boolean;
  publicEnvironment: "test" | "production";
  databaseEnvironment: "test" | "production";
};

type IssueResult = { ok: true } | { ok: false; status: number; error: string };

export async function issuePasscodeSession(input: IssueInput): Promise<IssueResult> {
  if (input.publicEnvironment === "production" || input.databaseEnvironment === "production") {
    return { ok: false, status: 403, error: "Test passcode sign-in is not available." };
  }
  const admin = createSupabaseAdmin();
  if (!admin) {
    return { ok: false, status: 503, error: "SUPABASE_SERVICE_ROLE_KEY is not configured, so test passcode sign-in cannot be started." };
  }
  const account = PASSCODE_TEST_ACCOUNTS[input.role];
  const userId = await ensureAuthUser(admin, account.email, account.displayName);
  if (!userId) return { ok: false, status: 503, error: "The test account could not be prepared." };

  const enforceMfa = shouldEnforceAdminMfa({
    role: input.role,
    requireAdminMfa: input.requireAdminMfa,
    publicEnvironment: input.publicEnvironment,
    databaseEnvironment: input.databaseEnvironment,
    passcodeTestAccount: true,
  });
  if (!enforceMfa) await clearPasscodeTestFactors(admin, userId, account.email);

  const profileId = await ensureProfile(admin, userId, input.role, account.email, account.displayName);
  if (!profileId) return { ok: false, status: 503, error: "The test profile could not be prepared." };
  if (input.role === "coordinator") {
    const scoped = await ensureCoordinatorBlocks(admin, profileId);
    if (!scoped.ok) return scoped;
  }

  const link = await admin.auth.admin.generateLink({ type: "magiclink", email: account.email });
  const tokenHash = link.data?.properties?.hashed_token;
  if (link.error || !tokenHash) return { ok: false, status: 503, error: "The test session could not be created." };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, status: 503, error: "Supabase is not connected." };
  const verified = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash });
  if (verified.error) return { ok: false, status: 503, error: "The test session could not be created." };

  await logPasscodeAttempt(admin, {
    email: account.email,
    userId: profileId,
    eventType: "passcode_signin",
    entityId: profileId,
  });
  return { ok: true };
}

export async function logPasscodeFailure(email: string): Promise<void> {
  const admin = createSupabaseAdmin();
  if (!admin) return;
  await logPasscodeAttempt(admin, {
    email,
    userId: null,
    eventType: "passcode_signin_failed",
    entityId: null,
  });
}

async function ensureAuthUser(admin: Admin, email: string, displayName: string): Promise<string | null> {
  const created = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    app_metadata: { cdwf_passcode_test: true },
    user_metadata: { display_name: displayName },
  });
  if (created.data.user?.id) return created.data.user.id;

  const existing = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const user = existing.data?.user;
  if (!user?.id) return null;
  const appMetadata = { ...(user.app_metadata ?? {}), cdwf_passcode_test: true };
  const updated = await admin.auth.admin.updateUserById(user.id, {
    email_confirm: true,
    app_metadata: appMetadata,
    user_metadata: { ...(user.user_metadata ?? {}), display_name: displayName },
  });
  return updated.data.user?.id ?? user.id;
}

async function clearPasscodeTestFactors(admin: Admin, userId: string, email: string): Promise<void> {
  if (!isPasscodeTestEmail(email)) return;
  try {
    const listed = await admin.auth.admin.mfa.listFactors({ userId });
    if (listed.error) return;
    for (const factor of listed.data?.factors ?? []) {
      await admin.auth.admin.mfa.deleteFactor({ userId, id: factor.id });
    }
  } catch {
    /* An older Auth server without the factors API must not block test sign-in. */
  }
}

async function ensureProfile(admin: Admin, userId: string, role: Role, email: string, displayName: string): Promise<string | null> {
  const { data: existing, error } = await admin.from("profiles").select("id").ilike("email", email).maybeSingle();
  if (error) return null;
  const row = {
    display_name: displayName,
    email,
    role,
    account_status: "active",
    auth_user_id: userId,
  };
  if (!existing) {
    const inserted = await admin.from("profiles").insert(row).select("id").single();
    return inserted.data?.id ?? null;
  }
  const updated = await admin.from("profiles").update(row).eq("id", existing.id).select("id").single();
  return updated.data?.id ?? null;
}

async function ensureCoordinatorBlocks(admin: Admin, profileId: string): Promise<IssueResult> {
  const { data: blocks, error } = await admin.from("residential_blocks").select("id, block_number, street_name");
  if (error) return { ok: false, status: 503, error: "The test coordinator block scope could not be read." };
  const wanted = (blocks ?? []).filter((block) =>
    isSeededDemoBlock({
      id: String(block.id),
      blockNumber: String(block.block_number),
      streetName: String(block.street_name),
    }),
  );
  if (wanted.length === 0) return { ok: true };
  const { error: insertError } = await admin.from("staff_block_assignments").upsert(
    wanted.map((block) => ({ profile_id: profileId, block_id: block.id })),
    { onConflict: "profile_id,block_id", ignoreDuplicates: true },
  );
  if (insertError) return { ok: false, status: 503, error: "The test coordinator block scope could not be saved." };
  return { ok: true };
}

async function logPasscodeAttempt(
  admin: SupabaseClient,
  input: { email: string; userId: string | null; eventType: "passcode_signin" | "passcode_signin_failed"; entityId: string | null },
): Promise<void> {
  try {
    await admin.from("auth_events").insert({
      user_id: input.userId,
      email: input.email,
      event_type: input.eventType,
    });
    await admin.from("audit_logs").insert({
      user_id: input.userId,
      action: input.eventType,
      entity_type: input.entityId ? "profiles" : "auth",
      entity_id: input.entityId,
      changed_field_names: ["role"],
      request_reference: crypto.randomUUID(),
    });
  } catch {
    /* The session is already valid. A log failure must not undo sign-in. */
  }
}
