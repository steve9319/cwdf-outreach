"use client";

import Link from "next/link";
import { ClipboardList, DoorOpen, Home, Inbox, Search, Settings, Users } from "lucide-react";
import { Guard } from "@/components/shell";
import { useOutreach } from "@/components/providers/outreach-provider";
import { can } from "@/lib/domain/permissions";
import { openFollowUpCount } from "@/lib/domain/project";

const ACTIONS = [
  { href: "/visits", title: "Door-to-Door Visit", detail: "Record a quick visit or a full household profile.", icon: DoorOpen, show: () => true },
  { href: "/visits/event", title: "Event Outreach", detail: "Capture a household during a community event.", icon: Users, show: () => true },
  { href: "/households/new", title: "New Household Profile", detail: "Start a household profile for coordinator review.", icon: Home, show: () => true },
  { href: "/assigned", title: "My Assigned Households", detail: "Open households you are allowed to view.", icon: Home, show: () => true },
  { href: "/follow-ups", title: "My Follow-ups", detail: "See follow-ups assigned to you or created by you.", icon: ClipboardList, show: () => true },
  { href: "/submissions", title: "My Submissions", detail: "Confirmation of what you have sent.", icon: Inbox, show: () => true },
] as const;

export function HomeScreen() {
  const { session, view } = useOutreach();
  return (
    <Guard>
      <h1 className="mb-4 text-3xl font-bold text-navy">What would you like to do?</h1>
      {view ? <p className="mb-4 text-sm">Open follow-ups for you: {openFollowUpCount(view)}</p> : null}
      <div className="grid gap-3">
        {ACTIONS.map((action) => (
          <Link key={action.href} href={action.href} aria-label={action.title} className="flex min-h-20 items-center gap-4 rounded-2xl bg-navy px-4 py-4 text-white shadow-sm">
            <action.icon aria-hidden className="h-8 w-8 shrink-0" />
            <span>
              <span className="block text-lg font-bold">{action.title}</span>
              <span className="block text-sm text-white/80">{action.detail}</span>
            </span>
          </Link>
        ))}
        {session && can(session.role, "searchHouseholds") ? (
          <Link href="/households" className="flex min-h-20 items-center gap-4 rounded-2xl bg-white px-4 py-4 text-navy shadow-sm">
            <Search aria-hidden className="h-8 w-8" />
            <span>
              <span className="block text-lg font-bold">Search households</span>
              <span className="block text-sm">Within your authorised scope.</span>
            </span>
          </Link>
        ) : null}
        {session && can(session.role, "viewDashboard") ? (
          <Link href="/dashboard" className="flex min-h-20 items-center gap-4 rounded-2xl bg-leaf px-4 py-4 text-white">
            <ClipboardList aria-hidden className="h-8 w-8" />
            <span className="text-lg font-bold">Coverage dashboard</span>
          </Link>
        ) : null}
        {session && can(session.role, "manageUsers") ? (
          <Link href="/admin" className="flex min-h-20 items-center gap-4 rounded-2xl border-2 border-navy bg-white px-4 py-4 text-navy">
            <Settings aria-hidden className="h-8 w-8" />
            <span className="text-lg font-bold">Administration</span>
          </Link>
        ) : null}
      </div>
    </Guard>
  );
}
