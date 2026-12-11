"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Guard } from "@/components/shell";
import { useOutreach } from "@/components/providers/outreach-provider";
import { controlClass, Field } from "@/components/ui/field";
import { can } from "@/lib/domain/permissions";

export function DashboardScreen() {
  const { view } = useOutreach();
  const [blockId, setBlockId] = useState("");
  const metrics = view?.metrics;
  const coverage = (view?.coverage ?? []).filter((block) => !blockId || block.blockId === blockId);
  return (
    <Guard allow={(role) => can(role, "viewDashboard")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Outreach coverage</h1>
      <Field label="Residential block" htmlFor="coverage-block">
        <select id="coverage-block" className={controlClass} value={blockId} onChange={(event) => setBlockId(event.target.value)}>
          <option value="">All blocks in scope</option>
          {view?.blocks.map((block) => <option key={block.id} value={block.id}>Block {block.blockNumber} {block.streetName}</option>)}
        </select>
      </Field>
      {metrics ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <Stat label="Registered households" value={metrics.households} />
          <Stat label="Unique households visited" value={metrics.uniqueHouseholdsVisited} />
          <Stat label="Outreach interactions" value={metrics.interactions} />
          <Stat label="Households contacted" value={metrics.contacted} />
          <Stat label="No response" value={metrics.noResponse} />
          <Stat label="Requiring follow-up" value={metrics.requiringFollowUp} />
          <Stat label="Receiving assistance" value={metrics.receivingAssistance} />
          <Stat label="Requiring additional assistance" value={metrics.requiringAdditional} />
          <Stat label="Completed follow-ups" value={metrics.completedFollowUps} />
          <Stat label="Outstanding follow-ups" value={metrics.outstandingFollowUps} />
          <Stat label="Overdue follow-ups" value={metrics.overdueFollowUps} />
          <Stat label="Due this week" value={metrics.dueThisWeek} />
        </div>
      ) : null}
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Legend tone="bg-leaf" label="Resident contacted" />
        <Legend tone="bg-warn-soft" label="Follow-up required" />
        <Legend tone="bg-line" label="Not visited" />
        <Legend tone="bg-banner" label="No response or unsuccessful visit" />
      </div>
      {coverage.map((block) => (
        <section key={block.blockId} className="mb-4 rounded-2xl bg-white p-4">
          <h2 className="text-xl font-bold">Block {block.blockNumber} {block.streetName}</h2>
          <p className="text-sm">{block.percent == null ? "Coverage percentage is hidden because the number of eligible units is not known." : `${block.percent}% of ${block.eligibleUnits} eligible units have a visit. Registered households are not used as the denominator.`}</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {block.cells.map((cell) => (
              <li key={cell.unitId} className={`rounded-xl p-3 text-sm font-semibold ${cell.tone === "green" ? "bg-leaf text-white" : cell.tone === "amber" ? "bg-warn-soft text-warn" : cell.tone === "red" ? "bg-banner text-white" : "bg-line text-ink"}`}>
                <span className="block">#{cell.unitNumber}</span>
                <span className="block font-medium">{cell.label}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Guard>
  );
}

export function ReportsScreen() {
  const { view } = useOutreach();
  const report = view?.demographics;
  return (
    <Guard allow={(role) => can(role, "viewReports")}>
      <h1 className="mb-2 text-3xl font-bold text-navy">Demographic reports</h1>
      <p className="mb-4 text-sm">{report?.note}</p>
      {report?.race ? <p className="mb-4 rounded-xl bg-warn-soft p-3 text-sm">Race figures are limited to approved welfare planning. They are never used to prioritise assistance or eligibility.</p> : <p className="mb-4 text-sm">Race reporting is off.</p>}
      <Chart title="Current assistance by category" rows={report?.currentAssistance ?? []} />
      <Chart title="Additional assistance required" rows={report?.additionalAssistance ?? []} />
      <CountTable title="Elderly residents and household types" rows={report?.elderly ?? []} />
      <CountTable title="Children by age group" rows={report?.childrenByAge ?? []} />
      <CountTable title="Household size" rows={report?.householdSizes ?? []} />
      <CountTable title="Assistance gaps" rows={report?.assistanceGaps ?? []} />
    </Guard>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl bg-white p-4"><p className="text-3xl font-bold text-navy">{value}</p><p className="text-sm">{label}</p></div>;
}

function Legend({ tone, label }: { tone: string; label: string }) {
  return <span className="inline-flex items-center gap-2"><span className={`inline-block h-4 w-4 rounded ${tone}`} />{label}</span>;
}

function Chart({ title, rows }: { title: string; rows: { label: string; count: { display: string; suppressed: boolean; value: number | null } }[] }) {
  const data = rows.filter((row) => !row.count.suppressed && row.count.value).map((row) => ({ label: row.label, value: row.count.value }));
  return (
    <section className="mb-6 rounded-2xl bg-white p-4">
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      {data.length === 0 ? <p className="text-sm">Every group is smaller than the suppression threshold, so the chart is hidden.</p> : (
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ left: 8, right: 8, bottom: 40 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" interval={0} angle={-25} textAnchor="end" height={70} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" fill="#0e2a47" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <CountTable title="" rows={rows} />
    </section>
  );
}

function CountTable({ title, rows }: { title: string; rows: { label: string; count: { display: string } }[] }) {
  return (
    <div className="mt-3">
      {title ? <h2 className="mb-2 text-xl font-bold">{title}</h2> : null}
      <table className="w-full text-left text-sm">
        <tbody>
          {rows.map((row) => <tr key={row.label} className="border-t border-line"><th className="py-2 pr-3 font-medium">{row.label}</th><td>{row.count.display}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}
