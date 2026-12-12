"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Banners } from "@/components/banners";
import { useOutreach } from "@/components/providers/outreach-provider";
import { Button } from "@/components/ui/button";
import { roleLabel } from "@/lib/domain/labels";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, mode, testMode, signOut, view } = useOutreach();
  return (
    <div className="min-h-screen bg-paper pt-[env(safe-area-inset-top)] text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">
        Skip to content
      </a>
      <Banners mode={mode} testMode={testMode} />
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
        <Link href={session ? "/home" : "/"} className="min-w-0">
          <span className="block text-lg font-bold text-navy">CDWF Outreach</span>
          <span className="block text-sm text-ink/70">Household outreach and assistance</span>
        </Link>
        {session ? (
          <div className="flex items-center gap-2">
            <span className="hidden text-right text-sm sm:block">
              <span className="block font-semibold">{session.displayName}</span>
              <span className="block text-ink/70">{roleLabel[session.role]}</span>
            </span>
            <Button
              type="button"
              variant="outline"
              size="auto"
              onClick={async () => {
                await signOut();
                router.push("/");
              }}
            >
              Log out
            </Button>
          </div>
        ) : null}
      </header>
      {session && view && !view.revoked ? (
        <nav className="mx-auto mb-4 flex max-w-5xl gap-2 overflow-x-auto px-4 text-sm" aria-label="Sections">
          {[
            ["/home", "Home"],
            ["/visits", "Visits"],
            ["/follow-ups", "Follow-ups"],
            ["/submissions", "Submissions"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className={`shrink-0 rounded-full px-3 py-2 font-semibold ${pathname === href ? "bg-navy text-white" : "bg-white text-navy"}`}>
              {label}
            </Link>
          ))}
        </nav>
      ) : null}
      <main id="main" className="mx-auto min-w-0 max-w-5xl px-4 pb-[calc(7rem+env(safe-area-inset-bottom))]">
        {children}
      </main>
      <footer className="mx-auto max-w-5xl px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] text-sm text-ink/70">
        Fictitious evaluation system for CDWF and PA staff. Not an official government service. Do not enter real resident data.
      </footer>
    </div>
  );
}

export function SignInPrompt() {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <h1 className="text-2xl font-bold text-navy">Sign in required</h1>
      <p className="mt-2">Choose a fictitious demo role, or sign in with an invitation, before opening this page.</p>
      <Link href="/" className="mt-4 inline-flex min-h-12 items-center font-semibold text-leaf">
        Go to sign in
      </Link>
    </section>
  );
}

export function Guard({ children, allow }: { children: React.ReactNode; allow?: (role: "volunteer" | "coordinator" | "administrator") => boolean }) {
  const { session, loading, view } = useOutreach();
  if (loading) return <p className="text-lg">Loading…</p>;
  if (!session) return <SignInPrompt />;
  if (view?.revoked) return <Denied message={view.message ?? "This account has been deactivated. Access has been removed."} />;
  if (allow && !allow(session.role)) return <Denied />;
  return children;
}

export function Denied({ message = "You do not have permission to open this page." }: { message?: string }) {
  return (
    <section className="rounded-2xl border border-banner/30 bg-white p-5">
      <h1 className="text-2xl font-bold text-banner">Not available</h1>
      <p className="mt-2">{message}</p>
      <Link href="/home" className="mt-4 inline-flex min-h-12 items-center font-semibold text-navy">
        Back to home
      </Link>
    </section>
  );
}
