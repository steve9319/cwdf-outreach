import { evaluateOtpRequest } from "@/lib/domain/auth-rules";
import { rateLimit } from "@/lib/domain/rate-limit";
import { isSupabaseConfigured } from "@/lib/config";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return Response.json({ ok: false, error: "Supabase is not connected. Use a fictitious demo role instead." }, { status: 503 });
  }
  const body = (await request.json()) as { email?: string };
  const email = body.email?.trim().toLowerCase() ?? "";
  const limited = rateLimit(`otp:${email}`, 5, 15 * 60 * 1000);
  if (!limited.ok) {
    return Response.json({ ok: false, error: "Too many sign-in requests. Wait a few minutes and try again." }, { status: 429 });
  }
  const admin = createSupabaseAdmin();
  if (!admin) {
    return Response.json({ ok: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured, so invitation-only sign-in cannot be enforced." }, { status: 503 });
  }
  const [{ data: profiles }, { data: invitations }] = await Promise.all([
    admin.from("profiles").select("email, account_status, role"),
    admin.from("invitations").select("email, status, expires_at, role"),
  ]);
  const decision = evaluateOtpRequest(
    email,
    {
      users: (profiles ?? []).map((row) => ({
        id: row.email,
        authUserId: null,
        displayName: row.email,
        email: row.email,
        role: row.role,
        accountStatus: row.account_status,
        createdAt: "",
        updatedAt: "",
      })),
      invitations: (invitations ?? []).map((row) => ({
        id: row.email,
        email: row.email,
        role: row.role,
        invitedBy: "",
        status: row.status,
        expiresAt: row.expires_at,
        createdAt: "",
      })),
    },
    new Date().toISOString(),
  );
  if (!decision.ok) return Response.json(decision, { status: 403 });
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/auth/callback` },
  });
  if (error) return Response.json({ ok: false, error: "The sign-in email could not be sent." }, { status: 400 });
  return Response.json({ ok: true });
}
