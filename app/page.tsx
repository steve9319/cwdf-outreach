"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Banners } from "@/components/banners";
import { useOutreach } from "@/components/providers/outreach-provider";
import { Button } from "@/components/ui/button";
import { controlClass, Field } from "@/components/ui/field";
import { IDS } from "@/lib/demo/ids";

const ROLES = [
  { id: IDS.vera, testId: "demo-volunteer", title: "Continue as Vera Volunteer", detail: "Volunteer · submit visits and view only assigned households" },
  { id: IDS.victor, testId: "demo-volunteer-2", title: "Continue as Victor Volunteer", detail: "Volunteer · a different assignment list" },
  { id: IDS.coordinator, testId: "demo-coordinator", title: "Continue as Calvin Coordinator", detail: "CDWF Coordinator · Fictitious Crescent blocks 101 and 102" },
  { id: IDS.admin, testId: "demo-admin", title: "Continue as Alicia Admin", detail: "PA Administrator · full fictitious dataset" },
  { id: IDS.revoked, testId: "demo-revoked", title: "Continue as Rita Revoked", detail: "Deactivated account · access is refused" },
];

export default function LandingPage() {
  const router = useRouter();
  const { mode, testMode, loading, session, signInDemo, requestOtp, verifyOtp } = useOutreach();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  return (
    <div className="min-h-screen bg-paper">
      <Banners mode={mode} testMode={testMode} />
      <main className="mx-auto max-w-xl px-4 py-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-leaf">Community welfare</p>
        <h1 className="mt-1 text-4xl font-bold text-navy">CDWF Outreach</h1>
        <p className="mt-3 text-lg">Record household visits, assistance, and follow-ups. Built for volunteers using a phone.</p>
        {loading ? <p className="mt-6">Loading the fictitious evaluation dataset…</p> : null}
        {session ? (
          <Button className="mt-6" onClick={() => router.push("/home")}>
            Continue as {session.displayName}
          </Button>
        ) : null}
        {mode === "demo" ? (
          <div className="mt-6 grid gap-3">
            <h2 className="text-xl font-bold">Fictitious demo roles</h2>
            <p className="text-sm">No password is used. These accounts exist only in this browser session.</p>
            {ROLES.map((role) => (
              <button
                key={role.id}
                type="button"
                data-testid={role.testId}
                className="min-h-16 rounded-2xl bg-white p-4 text-left shadow-sm"
                onClick={() => {
                  signInDemo(role.id);
                  router.push("/home");
                }}
              >
                <span className="block text-lg font-bold text-navy">{role.title}</span>
                <span className="block text-sm text-ink/70">{role.detail}</span>
              </button>
            ))}
          </div>
        ) : (
          <form
            className="mt-6 rounded-2xl bg-white p-4"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!sent) {
                const result = await requestOtp(email);
                setMessage(result.ok ? "If this email is invited, a sign-in code is on its way." : result.error);
                if (result.ok) setSent(true);
                return;
              }
              const result = await verifyOtp(email, token);
              if (!result.ok) setMessage(result.error);
              else router.push("/home");
            }}
          >
            <h2 className="text-xl font-bold">Invitation sign-in</h2>
            <p className="mt-1 text-sm">Registration is invitation-only. There is no public sign-up.</p>
            <Field label="Email" htmlFor="email">
              <input id="email" type="email" autoComplete="email" className={controlClass} value={email} onChange={(event) => setEmail(event.target.value)} />
            </Field>
            {sent ? (
              <Field label="Email code" htmlFor="token">
                <input id="token" inputMode="numeric" autoComplete="one-time-code" className={controlClass} value={token} onChange={(event) => setToken(event.target.value)} />
              </Field>
            ) : null}
            <Button type="submit">{sent ? "Sign in" : "Email me a code"}</Button>
            {message ? <p className="mt-3 text-sm font-semibold">{message}</p> : null}
          </form>
        )}
      </main>
    </div>
  );
}
