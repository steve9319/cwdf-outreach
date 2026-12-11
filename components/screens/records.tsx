"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Guard } from "@/components/shell";
import { useOutreach } from "@/components/providers/outreach-provider";
import { controlClass, Field } from "@/components/ui/field";
import { formatDisplayDate } from "@/lib/domain/dates";
import { followUpStatusLabel, reviewLabel } from "@/lib/domain/labels";
import { can } from "@/lib/domain/permissions";
import { Button } from "@/components/ui/button";

export function AssignedScreen() {
  const { view } = useOutreach();
  return (
    <Guard>
      <h1 className="mb-4 text-3xl font-bold text-navy">My assigned households</h1>
      <HouseholdList households={view?.households ?? []} empty="No households are assigned to you." />
    </Guard>
  );
}

export function SearchScreen() {
  const { view, session } = useOutreach();
  const [block, setBlock] = useState("");
  const [street, setStreet] = useState("");
  const [unit, setUnit] = useState("");
  const [reference, setReference] = useState("");
  const [name, setName] = useState("");
  const [page, setPage] = useState(1);
  const filtered = useMemo(() => {
    return (view?.households ?? []).filter((item) => {
      if (block && !item.blockNumber.toLowerCase().includes(block.toLowerCase())) return false;
      if (street && !item.streetName.toLowerCase().includes(street.toLowerCase())) return false;
      if (unit && !item.unitNumber.toLowerCase().includes(unit.toLowerCase())) return false;
      if (reference && !item.household.householdReference.toLowerCase().includes(reference.toLowerCase())) return false;
      if (name && !(item.household.primaryContactName ?? "").toLowerCase().includes(name.toLowerCase())) return false;
      return item.household.householdStatus !== "archived";
    });
  }, [view, block, street, unit, reference, name]);
  const pageSize = 8;
  const slice = filtered.slice((page - 1) * pageSize, page * pageSize);
  return (
    <Guard allow={(role) => can(role, "searchHouseholds")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Search households</h1>
      <div className="mb-4 grid gap-3 md:grid-cols-2">
        <Field label="Block number" htmlFor="search-block"><input id="search-block" className={controlClass} value={block} onChange={(event) => { setBlock(event.target.value); setPage(1); }} /></Field>
        <Field label="Street name" htmlFor="search-street"><input id="search-street" className={controlClass} value={street} onChange={(event) => { setStreet(event.target.value); setPage(1); }} /></Field>
        <Field label="Unit number" htmlFor="search-unit"><input id="search-unit" className={controlClass} value={unit} onChange={(event) => { setUnit(event.target.value); setPage(1); }} /></Field>
        <Field label="Household reference" htmlFor="search-ref"><input id="search-ref" className={controlClass} value={reference} onChange={(event) => { setReference(event.target.value); setPage(1); }} /></Field>
        {session?.role !== "volunteer" ? <Field label="Resident name" htmlFor="search-name"><input id="search-name" className={controlClass} value={name} onChange={(event) => { setName(event.target.value); setPage(1); }} /></Field> : null}
      </div>
      <p className="mb-3 text-sm">{filtered.length} records in your scope.</p>
      <div className="grid gap-3 md:hidden">
        {slice.map((item) => <HouseholdCard key={item.household.id} item={item} />)}
      </div>
      <div className="hidden md:block overflow-x-auto rounded-2xl bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-navy text-white">
            <tr>
              <th className="p-3">Reference</th>
              <th className="p-3">Block</th>
              <th className="p-3">Unit</th>
              <th className="p-3">Name</th>
            </tr>
          </thead>
          <tbody>
            {slice.map((item) => (
              <tr key={item.household.id} className="border-t border-line">
                <td className="p-3"><Link className="font-semibold text-navy" href={`/households/${item.household.id}`}>{item.household.householdReference}</Link></td>
                <td className="p-3">{item.blockNumber}</td>
                <td className="p-3">{item.unitNumber}</td>
                <td className="p-3">{item.household.primaryContactName ?? "Not stated"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex gap-2">
        <Button type="button" variant="outline" size="auto" disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</Button>
        <Button type="button" variant="outline" size="auto" disabled={page * pageSize >= filtered.length} onClick={() => setPage((current) => current + 1)}>Next</Button>
      </div>
    </Guard>
  );
}

export function FollowUpsScreen() {
  const { view } = useOutreach();
  const groups = [
    ["Overdue", view?.followUps.filter((item) => item.bucket === "overdue") ?? []],
    ["Due this week", view?.followUps.filter((item) => item.bucket === "due_this_week") ?? []],
    ["Outstanding", view?.followUps.filter((item) => item.bucket === "outstanding") ?? []],
    ["Completed", view?.followUps.filter((item) => item.bucket === "completed") ?? []],
  ] as const;
  return (
    <Guard>
      <h1 className="mb-4 text-3xl font-bold text-navy">Follow-ups</h1>
      {groups.map(([title, items]) => (
        <section key={title} className="mb-4">
          <h2 className="text-xl font-bold">{title}</h2>
          <ul className="mt-2 grid gap-2">
            {items.length === 0 ? <li className="text-sm">None.</li> : items.map((item) => (
              <li key={item.id} className="rounded-2xl bg-white p-3">
                <Link href={`/follow-ups/${item.id}`} className="font-semibold text-navy">{item.description}</Link>
                <p className="text-sm">{followUpStatusLabel[item.status]}{item.dueDate ? ` · due ${formatDisplayDate(item.dueDate)}` : ""}{item.householdReference ? ` · ${item.householdReference}` : ""}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Guard>
  );
}

export function FollowUpDetailScreen({ followUpId }: { followUpId: string }) {
  const { view, updateFollowUp, session } = useOutreach();
  const item = view?.followUps.find((followUp) => followUp.id === followUpId);
  const [status, setStatus] = useState(item?.status ?? "new");
  const [remarks, setRemarks] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Guard>
      {!item ? <p>This follow-up is not available to your account.</p> : (
        <article className="rounded-2xl bg-white p-4">
          <h1 className="text-2xl font-bold text-navy">{item.description}</h1>
          <p className="mt-2">{followUpStatusLabel[item.status]}{item.address ? ` · ${item.address}` : ""}</p>
          <ol className="mt-4 grid gap-2 text-sm">
            {item.history.map((entry) => <li key={entry.id}>{formatDisplayDate(entry.createdAt)} · {entry.previousStatus ?? "—"} → {followUpStatusLabel[entry.newStatus]}</li>)}
          </ol>
          {session && session.role !== "volunteer" ? (
            <form className="mt-4" onSubmit={async (event) => {
              event.preventDefault();
              const result = await updateFollowUp({ id: item.id, status, outcome: "", remarks, assignedTo: item.assignedTo, dueDate: item.dueDate });
              setMessage(result.ok ? "Follow-up updated." : result.error);
            }}>
              <Field label="Status" htmlFor="follow-status">
                <select id="follow-status" className={controlClass} value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
                  {Object.entries(followUpStatusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </Field>
              <Field label="Remarks" htmlFor="follow-remarks"><textarea id="follow-remarks" className={`${controlClass} min-h-24 py-3`} value={remarks} onChange={(event) => setRemarks(event.target.value)} /></Field>
              <Button type="submit">Update follow-up</Button>
              {message ? <p className="mt-2 font-semibold">{message}</p> : null}
            </form>
          ) : null}
        </article>
      )}
    </Guard>
  );
}

export function SubmissionsScreen() {
  const { view } = useOutreach();
  return (
    <Guard>
      <h1 className="mb-4 text-3xl font-bold text-navy">My submissions</h1>
      <ul className="grid gap-3">
        {(view?.submissions ?? []).map((item) => (
          <li key={item.id} className="rounded-2xl bg-white p-4">
            <Link href={`/submissions/${item.id}`} className="text-lg font-bold text-navy">{item.householdReference ?? "Submission"} · {reviewLabel[item.reviewStatus]}</Link>
            <p className="text-sm">{formatDisplayDate(item.createdAt)}</p>
          </li>
        ))}
      </ul>
    </Guard>
  );
}

export function SubmissionDetailScreen({ submissionId }: { submissionId: string }) {
  const { view } = useOutreach();
  const item = view?.submissions.find((submission) => submission.id === submissionId);
  return (
    <Guard>
      {!item?.payload ? <p>This submission is not available to your account.</p> : (
        <article className="rounded-2xl bg-white p-4">
          <h1 className="text-2xl font-bold text-navy">{reviewLabel[item.reviewStatus]}</h1>
          <p className="mt-2 text-sm">This is the information you submitted. It does not replace the household master until a coordinator verifies it.</p>
          <dl className="mt-4 grid gap-3">
            <div><dt className="text-sm font-semibold">Block</dt><dd>{item.payload.blockNumber}</dd></div>
            <div><dt className="text-sm font-semibold">Street</dt><dd>{item.payload.streetName}</dd></div>
            <div><dt className="text-sm font-semibold">Unit</dt><dd>{item.payload.unitNumber}</dd></div>
            <div><dt className="text-sm font-semibold">Name</dt><dd>{item.payload.contactName || "Not stated"}</dd></div>
            <div><dt className="text-sm font-semibold">Children</dt><dd>{item.payload.children.length}</dd></div>
          </dl>
        </article>
      )}
    </Guard>
  );
}

export function ReviewScreen() {
  const { view, reviewSubmission } = useOutreach();
  const [message, setMessage] = useState<string | null>(null);
  const pending = view?.submissions.filter((item) => item.reviewStatus === "pending_review") ?? [];
  return (
    <Guard allow={(role) => can(role, "reviewSubmissions")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Review submissions</h1>
      <ul className="grid gap-3">
        {pending.length === 0 ? <li>No submissions are waiting.</li> : pending.map((item) => (
          <li key={item.id} className="rounded-2xl bg-white p-4">
            <p className="font-bold">{item.householdReference ?? item.payload?.blockNumber} · {item.payload?.unitNumber}</p>
            <p className="text-sm">{item.payload?.contactName || "Name not stated"}</p>
            <div className="mt-3 grid gap-2">
              <Button type="button" onClick={async () => setMessage((await reviewSubmission(item.id, "verified")).ok ? "Verified. Previous visits were kept." : "Could not verify.")}>Verify and update master</Button>
              <Button type="button" variant="outline" onClick={async () => setMessage((await reviewSubmission(item.id, "rejected")).ok ? "Rejected. The master record was not overwritten." : "Could not reject.")}>Reject</Button>
            </div>
          </li>
        ))}
      </ul>
      {message ? <p className="mt-3 font-semibold" role="status">{message}</p> : null}
    </Guard>
  );
}

function HouseholdList({ households, empty }: { households: NonNullable<ReturnType<typeof useOutreach>["view"]>["households"]; empty: string }) {
  if (households.length === 0) return <p>{empty}</p>;
  return (
    <div className="grid gap-3">
      {households.map((item) => <HouseholdCard key={item.household.id} item={item} />)}
    </div>
  );
}

function HouseholdCard({ item }: { item: NonNullable<ReturnType<typeof useOutreach>["view"]>["households"][number] }) {
  return (
    <Link href={`/households/${item.household.id}`} className="block rounded-2xl bg-white p-4 shadow-sm">
      <span className="text-sm font-semibold text-leaf">{item.household.householdReference}</span>
      <span className="mt-1 block text-lg font-bold text-navy">Block {item.blockNumber} #{item.unitNumber}</span>
      <span className="block text-sm">{item.streetName}</span>
    </Link>
  );
}
