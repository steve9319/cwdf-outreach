"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { deploymentMode, publicEnvironment, showTestBanner, type DeploymentMode } from "@/lib/config";
import { nowInSingapore } from "@/lib/domain/dates";
import {
  acceptInvitation,
  archiveHousehold,
  assignHousehold,
  buildExport,
  createFollowUp,
  inviteUser,
  mergeHouseholds,
  resetFictitiousData,
  reviewSubmission,
  saveBlock,
  saveCategory,
  saveEvent,
  saveUnit,
  setUserRole,
  setUserStatus,
  submitProfile,
  submitQuickVisit,
  updateFollowUp,
  updateSettings,
  type DomainResult,
  type ProfileConfirmation,
  type QuickConfirmation,
} from "@/lib/domain/mutate";
import { projectView, type AppView } from "@/lib/domain/project";
import type { AppState, DoorStatus, FollowUpStatus, MutationDeps, Priority, ProfileInput, QuickVisitInput, Role, Session, VisitOutcome } from "@/lib/domain/types";
import { createSeedState, DEMO_ACCOUNTS } from "@/lib/demo/seed";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export type Handoff = {
  blockNumber: string;
  streetName: string;
  unitNumber: string;
  visitDate: string;
  visitTime: string;
  doorStatus: DoorStatus;
  visitOutcome: VisitOutcome;
  remarks: string;
};

type SimpleResult<T = undefined> = { ok: true; data?: T; error?: undefined } | { ok: false; error: string; code?: string };

type OutreachContextValue = {
  mode: DeploymentMode;
  testMode: boolean;
  loading: boolean;
  session: Session | null;
  view: AppView | null;
  demoAccounts: typeof DEMO_ACCOUNTS;
  handoff: Handoff | null;
  setHandoff: (handoff: Handoff | null) => void;
  signInDemo: (profileId: string) => void;
  signOut: () => Promise<void>;
  requestOtp: (email: string) => Promise<SimpleResult>;
  verifyOtp: (email: string, token: string) => Promise<SimpleResult>;
  signInWithPasscode: (role: Role, passcode: string) => Promise<SimpleResult>;
  submitQuickVisit: (input: QuickVisitInput) => Promise<SimpleResult<QuickConfirmation>>;
  submitProfile: (input: ProfileInput) => Promise<SimpleResult<ProfileConfirmation>>;
  reviewSubmission: (submissionId: string, decision: "verified" | "rejected") => Promise<SimpleResult>;
  updateFollowUp: (input: { id: string; status: FollowUpStatus; outcome: string; remarks: string; assignedTo: string | null; dueDate: string | null }) => Promise<SimpleResult>;
  createFollowUp: (input: { householdId: string; description: string; priority: Priority; dueDate: string | null; categoryId: string | null }) => Promise<SimpleResult>;
  archiveHousehold: (householdId: string) => Promise<SimpleResult>;
  mergeHouseholds: (targetId: string, sourceId: string) => Promise<SimpleResult>;
  assignHousehold: (householdId: string, userId: string) => Promise<SimpleResult>;
  setUserRole: (userId: string, role: Role) => Promise<SimpleResult>;
  setUserStatus: (userId: string, accountStatus: "active" | "deactivated" | "pending") => Promise<SimpleResult>;
  inviteUser: (email: string, role: Role) => Promise<SimpleResult>;
  acceptInvitation: (invitationId: string) => Promise<SimpleResult>;
  saveBlock: (input: { id?: string; blockNumber: string; streetName: string; postalCode: string; totalEligibleUnits: number | null }) => Promise<SimpleResult>;
  saveUnit: (blockId: string, unitNumber: string) => Promise<SimpleResult>;
  saveEvent: (input: { id?: string; eventName: string; eventDate: string; eventLocation: string; eventStatus: "scheduled" | "completed" | "cancelled" }) => Promise<SimpleResult>;
  saveCategory: (input: { id?: string; categoryName: string; isActive: boolean; displayOrder: number }) => Promise<SimpleResult>;
  updateSettings: (patch: Partial<AppState["settings"]> & { confirmProduction?: string }) => Promise<SimpleResult>;
  resetFictitiousData: (phrase: string) => Promise<SimpleResult>;
  buildExport: () => Promise<SimpleResult<{ sheets: import("@/lib/export/spreadsheet").Sheet[] }>>;
};

const OutreachContext = createContext<OutreachContextValue | null>(null);

function deps(): MutationDeps {
  return {
    ids: Array.from({ length: 80 }, () => crypto.randomUUID()),
    nowIso: new Date().toISOString(),
    today: nowInSingapore().date,
  };
}

function unwrap<T>(result: DomainResult<T> | null): SimpleResult<T> {
  if (!result) return { ok: false, error: "Demo data is still loading.", code: "validation" };
  if (!result.ok) return { ok: false, error: result.error, code: result.code };
  return { ok: true, data: result.data };
}

export function OutreachProvider({ mode, children }: { mode: DeploymentMode; children: React.ReactNode }) {
  const [state, setState] = useState<AppState | null>(() => (mode === "demo" ? createSeedState() : null));
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(mode !== "demo");
  const [handoff, setHandoff] = useState<Handoff | null>(null);
  const [databaseEnvironment, setDatabaseEnvironment] = useState<"test" | "production" | null>(mode === "demo" ? "test" : null);
  const currentUser = state?.users.find((item) => item.id === session?.userId);
  const activeSession: Session | null = session && currentUser
    ? {
        userId: currentUser.id,
        role: currentUser.role,
        displayName: currentUser.displayName,
        email: currentUser.email,
        accountStatus: currentUser.accountStatus,
        ...(session.passcodeTestAccount ? { passcodeTestAccount: true } : {}),
      }
    : session;

  useEffect(() => {
    if (mode !== "demo" || !state || session) return;
    const match = document.cookie.match(/(?:^|; )cdwf_demo_profile=([^;]+)/);
    if (!match?.[1]) return;
    const user = state.users.find((item) => item.id === decodeURIComponent(match[1]));
    if (!user) return;
    // The cookie stores only the selected demo role. Household edits are not stored.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSession({ userId: user.id, role: user.role, displayName: user.displayName, email: user.email, accountStatus: user.accountStatus });
  }, [mode, state, session]);

  useEffect(() => {
    if (mode === "demo") return;
    let cancelled = false;
    void (async () => {
      const response = await fetch("/api/bootstrap");
      const body = (await response.json()) as { session: Session | null; state: AppState | null; environment: "test" | "production" | null };
      if (cancelled) return;
      setSession(body.session);
      setState(body.state);
      setDatabaseEnvironment(body.environment);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const today = state ? nowInSingapore().date : "2026-12-11";
  const view = state && activeSession ? projectView(state, activeSession, today) : null;
  const testMode = showTestBanner({ mode, envEnvironment: publicEnvironment(), databaseEnvironment: view?.settings.environment ?? databaseEnvironment });

  function commit<T>(run: (current: AppState, actor: Session, context: MutationDeps) => DomainResult<T>): SimpleResult<T> {
    if (!activeSession) return { ok: false, error: "Sign in again.", code: "forbidden" };
    const actor = activeSession;
    const context = deps();
    let output: DomainResult<T> | null = null;
    setState((current) => {
      if (!current) return current;
      const result = run(current, actor, context);
      output = result;
      return result.state;
    });
    return unwrap(output);
  }

  async function remote<T>(action: string, input: unknown): Promise<SimpleResult<T>> {
    const response = await fetch("/api/mutate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, input }),
    });
    const body = (await response.json()) as SimpleResult<T>;
    if (body.ok) {
      const refreshed = await fetch("/api/bootstrap");
      const next = (await refreshed.json()) as { session: Session | null; state: AppState | null };
      setSession(next.session);
      setState(next.state);
    }
    return body;
  }

  const value = (() => {
    const useRemote = mode === "supabase";
    return {
      mode,
      testMode,
      loading,
      session: activeSession,
      view,
      demoAccounts: DEMO_ACCOUNTS,
      handoff,
      setHandoff,
      signInDemo: (profileId) => {
        const user = state?.users.find((item) => item.id === profileId);
        if (!user) return;
        document.cookie = `cdwf_demo_profile=${encodeURIComponent(user.id)}; Path=/; Max-Age=86400; SameSite=Lax`;
        setSession({ userId: user.id, role: user.role, displayName: user.displayName, email: user.email, accountStatus: user.accountStatus });
      },
      signOut: async () => {
        if (mode === "supabase") {
          const supabase = createBrowserSupabase();
          await supabase?.auth.signOut();
        }
        document.cookie = "cdwf_demo_profile=; Path=/; Max-Age=0; SameSite=Lax";
        setSession(null);
      },
      requestOtp: async (email) => {
        const response = await fetch("/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
        return (await response.json()) as SimpleResult;
      },
      verifyOtp: async (email, token) => {
        const supabase = createBrowserSupabase();
        if (!supabase) return { ok: false, error: "Supabase is not connected." };
        const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
        if (error) return { ok: false, error: "That code was not accepted. Request a new one." };
        const response = await fetch("/api/bootstrap");
        const body = (await response.json()) as { session: Session | null; state: AppState | null };
        setSession(body.session);
        setState(body.state);
        if (!body.session) return { ok: false, error: "Sign-in did not match an invited account." };
        return { ok: true };
      },
      signInWithPasscode: async (role, passcode) => {
        const response = await fetch("/api/auth/passcode", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ role, passcode }),
        });
        const result = (await response.json()) as SimpleResult;
        if (!result.ok) return result;
        const refreshed = await fetch("/api/bootstrap");
        const body = (await refreshed.json()) as { session: Session | null; state: AppState | null };
        setSession(body.session);
        setState(body.state);
        if (!body.session) return { ok: false, error: "Sign-in did not match a test account." };
        return { ok: true };
      },
      submitQuickVisit: (input) => (useRemote ? remote<QuickConfirmation>("quick_visit", input) : Promise.resolve(commit((current, actor, context) => submitQuickVisit(current, actor, input, context)))),
      submitProfile: (input) => (useRemote ? remote<ProfileConfirmation>("profile", input) : Promise.resolve(commit((current, actor, context) => submitProfile(current, actor, input, context)))),
      reviewSubmission: (submissionId, decision) =>
        useRemote ? remote("review", { submissionId, decision }) : Promise.resolve(commit((current, actor, context) => reviewSubmission(current, actor, { submissionId, decision }, context))),
      updateFollowUp: (input) => (useRemote ? remote("follow_up", input) : Promise.resolve(commit((current, actor, context) => updateFollowUp(current, actor, input, context)))),
      createFollowUp: (input) => (useRemote ? remote("create_follow_up", input) : Promise.resolve(commit((current, actor, context) => createFollowUp(current, actor, input, context)))),
      archiveHousehold: (householdId) => (useRemote ? remote("archive", { householdId }) : Promise.resolve(commit((current, actor, context) => archiveHousehold(current, actor, householdId, context)))),
      mergeHouseholds: (targetId, sourceId) =>
        useRemote ? remote("merge", { targetId, sourceId }) : Promise.resolve(commit((current, actor, context) => mergeHouseholds(current, actor, { targetId, sourceId }, context))),
      assignHousehold: (householdId, userId) =>
        useRemote ? remote("assign", { householdId, userId, scope: "view" }) : Promise.resolve(commit((current, actor, context) => assignHousehold(current, actor, { householdId, userId, scope: "view" }, context))),
      setUserRole: (userId, role) => (useRemote ? remote("role", { userId, role }) : Promise.resolve(commit((current, actor, context) => setUserRole(current, actor, { userId, role }, context)))),
      setUserStatus: (userId, accountStatus) =>
        useRemote ? remote("status", { userId, accountStatus }) : Promise.resolve(commit((current, actor, context) => setUserStatus(current, actor, { userId, accountStatus }, context))),
      inviteUser: (email, role) => (useRemote ? remote("invite", { email, role }) : Promise.resolve(commit((current, actor, context) => inviteUser(current, actor, { email, role }, context)))),
      acceptInvitation: (invitationId) =>
        useRemote ? remote("accept_invitation", { invitationId }) : Promise.resolve(commit((current, actor, context) => acceptInvitation(current, actor, invitationId, context))),
      saveBlock: (input) => (useRemote ? remote("block", input) : Promise.resolve(commit((current, actor, context) => saveBlock(current, actor, input, context)))),
      saveUnit: (blockId, unitNumber) => (useRemote ? remote("unit", { blockId, unitNumber }) : Promise.resolve(commit((current, actor, context) => saveUnit(current, actor, { blockId, unitNumber }, context)))),
      saveEvent: (input) => (useRemote ? remote("event", input) : Promise.resolve(commit((current, actor, context) => saveEvent(current, actor, input, context)))),
      saveCategory: (input) => (useRemote ? remote("category", input) : Promise.resolve(commit((current, actor, context) => saveCategory(current, actor, input, context)))),
      updateSettings: (patch) => (useRemote ? remote("settings", patch) : Promise.resolve(commit((current, actor, context) => updateSettings(current, actor, patch, context)))),
      resetFictitiousData: (phrase) => (useRemote ? remote("reset", { phrase }) : Promise.resolve(commit((current, actor, context) => resetFictitiousData(current, actor, phrase, context)))),
      buildExport: async () => {
        if (useRemote) return remote("export", {});
        return commit((current, actor, context) => buildExport(current, actor, context));
      },
    };
  })() as OutreachContextValue;

  return <OutreachContext.Provider value={value}>{children}</OutreachContext.Provider>;
}

export function useOutreach() {
  const value = useContext(OutreachContext);
  if (!value) throw new Error("OutreachProvider is missing");
  return value;
}

export function configuredMode(): DeploymentMode {
  return deploymentMode();
}
