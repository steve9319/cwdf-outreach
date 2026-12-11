"use client";

import Link from "next/link";
import { useState } from "react";
import { SummaryPanel } from "@/components/summary-panel";
import { Guard } from "@/components/shell";
import { useOutreach } from "@/components/providers/outreach-provider";
import { Button } from "@/components/ui/button";
import { controlClass, Field } from "@/components/ui/field";
import { formatDisplayDate } from "@/lib/domain/dates";
import { agePhrase, assistanceOverviewLabel, compositionLabel, doorStatusLabel, followUpStatusLabel, genderLabel, relationshipLabel, visitOutcomeLabel } from "@/lib/domain/labels";
import type { SummaryInput } from "@/lib/domain/summaries";
import { SAFE_HOUSEHOLD_MESSAGE } from "@/lib/domain/types";

export function HouseholdDetailScreen({ householdId }: { householdId: string }) {
  const { view, session, createFollowUp } = useOutreach();
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Guard>
      <Detail householdId={householdId} description={description} setDescription={setDescription} message={message} onCreate={async () => {
        const result = await createFollowUp({ householdId, description, priority: "routine", dueDate: null, categoryId: null });
        setMessage(result.ok ? "Follow-up saved." : result.error);
        if (result.ok) setDescription("");
      }} viewReady={Boolean(view)} canSee={Boolean(view?.households.some((item) => item.household.id === householdId))} sessionRole={session?.role ?? "volunteer"} />
    </Guard>
  );
}

function Detail({
  householdId,
  description,
  setDescription,
  message,
  onCreate,
  canSee,
  sessionRole,
}: {
  householdId: string;
  description: string;
  setDescription: (value: string) => void;
  message: string | null;
  onCreate: () => Promise<void>;
  viewReady: boolean;
  canSee: boolean;
  sessionRole: "volunteer" | "coordinator" | "administrator";
}) {
  const { view } = useOutreach();
  const detail = view?.households.find((item) => item.household.id === householdId);
  if (!detail || !canSee) {
    return (
      <section className="rounded-2xl bg-white p-5">
        <h1 className="text-2xl font-bold text-navy">Household</h1>
        <p className="mt-2">{SAFE_HOUSEHOLD_MESSAGE}</p>
        <Link href="/home" className="mt-4 inline-flex min-h-12 items-center font-semibold text-navy">
          Back to home
        </Link>
      </section>
    );
  }
  const latest = detail.visits.at(-1);
  const category = (id: string) => view?.categories.find((item) => item.id === id)?.categoryName ?? "Assistance";
  const summary: SummaryInput = {
    householdReference: detail.household.householdReference,
    outreachType: latest?.outreachType ?? "door_to_door",
    visitDate: latest?.visitDate ?? detail.household.particularsReportedAt ?? "2026-12-11",
    doorStatus: latest?.doorStatus ?? "not_applicable",
    visitOutcome: latest?.visitOutcome ?? "other",
    contactName: detail.household.primaryContactName,
    contactNumber: detail.household.contactNumber,
    blockNumber: detail.blockNumber,
    streetName: detail.streetName,
    unitNumber: detail.unitNumber,
    postalCode: detail.postalCode,
    race: detail.household.race,
    husbandAge: ageOf(detail, "husband"),
    wifeAge: ageOf(detail, "wife"),
    children: detail.members
      .filter((member) => member.relationship === "child")
      .map((member) => ({ gender: member.gender ?? "unknown", ageYears: member.reportedAgeYears, ageMonths: member.reportedAgeMonths, ageCertainty: member.ageCertainty })),
    householdSize: detail.calculatedSize,
    assistanceLines: detail.assistance.map((item) => `${category(item.assistanceCategoryId)} — ${item.description}`),
    needLines: detail.needs.map((item) => `${category(item.assistanceCategoryId)} — ${item.description}`),
    followUpLine: detail.followUps.find((item) => item.status !== "completed" && item.status !== "closed" && item.status !== "cancelled")?.description ?? null,
    remarks: latest?.remarks ?? null,
    appUrl: typeof window === "undefined" ? "" : window.location.origin,
  };
  return (
    <article className="min-w-0">
      <p className="text-sm font-semibold text-leaf">Household {detail.household.householdReference}</p>
      <h1 className="text-3xl font-bold text-navy">
        Block {detail.blockNumber} {detail.streetName} #{detail.unitNumber}
      </h1>
      <p className="mt-1 text-sm">Last verified {detail.household.lastVerifiedAt ? formatDisplayDate(detail.household.lastVerifiedAt) : "not yet verified"}</p>
      <section className="mt-4 rounded-2xl bg-white p-4">
        <h2 className="text-xl font-bold">Household overview</h2>
        <dl className="mt-3 grid gap-3">
          <Info label="Primary contact" value={detail.household.primaryContactName ?? "Not stated"} />
          <Info label="Contact number" value={detail.household.contactNumber ?? "Not stated"} />
          <Info label="Composition" value={detail.household.householdComposition ? compositionLabel[detail.household.householdComposition] : "Unknown"} />
          <Info label="Current assistance" value={detail.household.currentAssistanceStatus ? assistanceOverviewLabel[detail.household.currentAssistanceStatus] : "Not stated"} />
          <Info label="Recorded household size" value={String(detail.calculatedSize)} />
        </dl>
        {detail.sizeWarning ? <p className="mt-3 rounded-xl bg-warn-soft p-3 text-sm text-warn">{detail.sizeWarning}</p> : null}
      </section>
      <section className="mt-4 rounded-2xl bg-white p-4">
        <h2 className="text-xl font-bold">Family composition</h2>
        <ul className="mt-3 grid gap-2">
          {detail.members.map((member) => (
            <li key={member.id} className="rounded-xl bg-paper p-3">
              {relationshipLabel[member.relationship]} · {member.gender ? genderLabel[member.gender] : "Gender not stated"} · {agePhrase(member.reportedAgeYears, member.reportedAgeMonths, member.ageCertainty)}
              {member.ageReportedAt ? <span className="block text-sm">Reported {formatDisplayDate(member.ageReportedAt)}</span> : null}
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-4 rounded-2xl bg-white p-4">
        <h2 className="text-xl font-bold">Current assistance</h2>
        <ul className="mt-3 grid gap-2">
          {detail.assistance.length === 0 ? <li>No active assistance records.</li> : detail.assistance.map((item) => <li key={item.id}>{category(item.assistanceCategoryId)} — {item.description}</li>)}
        </ul>
      </section>
      <section className="mt-4 rounded-2xl bg-white p-4">
        <h2 className="text-xl font-bold">Additional assistance required</h2>
        <ul className="mt-3 grid gap-2">
          {detail.needs.length === 0 ? <li>None recorded.</li> : detail.needs.map((item) => <li key={item.id}>{category(item.assistanceCategoryId)} — {item.description} ({item.urgency})</li>)}
        </ul>
      </section>
      <section className="mt-4 rounded-2xl bg-white p-4">
        <h2 className="text-xl font-bold">Assistance rendered</h2>
        <ul className="mt-3 grid gap-2">
          {detail.rendered.length === 0 ? <li>None recorded.</li> : detail.rendered.map((item) => <li key={item.id}>{formatDisplayDate(item.providedDate)} · {category(item.assistanceCategoryId)} — {item.description}</li>)}
        </ul>
      </section>
      <section className="mt-4 rounded-2xl bg-white p-4">
        <h2 className="text-xl font-bold">Outreach history</h2>
        <ul className="mt-3 grid gap-2">
          {detail.visits.map((visit) => (
            <li key={visit.id} className="rounded-xl bg-paper p-3">
              {formatDisplayDate(visit.visitDate)} {visit.visitTime} · {doorStatusLabel[visit.doorStatus]} · {visitOutcomeLabel[visit.visitOutcome]}
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-4 rounded-2xl bg-white p-4">
        <h2 className="text-xl font-bold">Follow-ups</h2>
        <ul className="mt-3 grid gap-2">
          {detail.followUps.map((item) => (
            <li key={item.id}>
              <Link href={`/follow-ups/${item.id}`} className="font-semibold text-navy">
                {item.description}
              </Link>
              <span className="block text-sm">{followUpStatusLabel[item.status]}</span>
            </li>
          ))}
        </ul>
        <Field label="New follow-up" htmlFor="new-follow">
          <textarea id="new-follow" className={`${controlClass} min-h-24 py-3`} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
        <Button type="button" onClick={() => void onCreate()}>
          Save follow-up
        </Button>
        {message ? <p className="mt-2 text-sm font-semibold">{message}</p> : null}
      </section>
      {detail.classifications.length > 0 ? (
        <section className="mt-4 rounded-2xl bg-white p-4">
          <h2 className="text-xl font-bold">CDWF classifications</h2>
          <p className="text-sm">TT, HH, and MMB do not have confirmed definitions and are not treated as mutually exclusive.</p>
          <ul className="mt-2">
            {detail.classifications.map((item) => (
              <li key={item.type}>
                {item.label}: {item.value}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <SummaryPanel input={summary} allowInternal={sessionRole !== "volunteer" || true} />
    </article>
  );
}

function ageOf(detail: { members: { relationship: string; reportedAgeYears: number | null }[] }, relationship: string) {
  const member = detail.members.find((item) => item.relationship === relationship);
  return member?.reportedAgeYears != null ? String(member.reportedAgeYears) : null;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm font-semibold text-ink/70">{label}</dt>
      <dd className="text-lg">{value}</dd>
    </div>
  );
}
