import { weekRange } from "@/lib/domain/dates";
import { coveragePercent } from "@/lib/domain/household";
import { doorStatusLabel, visitOutcomeLabel } from "@/lib/domain/labels";
import type { AppState, FollowUpStatus, Household, Member, Session } from "@/lib/domain/types";
import { OPEN_FOLLOW_UP_STATUSES } from "@/lib/domain/types";
import { canViewHousehold } from "@/lib/domain/access";

export type SuppressedCount = { display: string; suppressed: boolean; value: number | null };

export function suppressCount(count: number, threshold: number): SuppressedCount {
  if (count > 0 && count < threshold) return { display: `<${threshold}`, suppressed: true, value: null };
  return { display: String(count), suppressed: false, value: count };
}

export type CountRow = { label: string; count: SuppressedCount };

export type DemographicReport = {
  threshold: number;
  elderly: CountRow[];
  compositions: CountRow[];
  childrenByAge: CountRow[];
  householdSizes: CountRow[];
  currentAssistance: CountRow[];
  additionalAssistance: CountRow[];
  assistanceGaps: CountRow[];
  race: CountRow[] | null;
  outreachTrend: { label: string; visits: number }[];
  note: string;
};

export type CoverageCell = {
  unitId: string;
  unitNumber: string;
  tone: "green" | "amber" | "grey" | "red";
  label: string;
};

export type BlockCoverage = {
  blockId: string;
  blockNumber: string;
  streetName: string;
  eligibleUnits: number | null;
  visitedUnits: number;
  percent: number | null;
  cells: CoverageCell[];
};

export type OperationalMetrics = {
  households: number;
  uniqueHouseholdsVisited: number;
  interactions: number;
  contacted: number;
  noResponse: number;
  requiringFollowUp: number;
  receivingAssistance: number;
  requiringAdditional: number;
  completedFollowUps: number;
  outstandingFollowUps: number;
  overdueFollowUps: number;
  dueThisWeek: number;
};

function tally(labels: string[], threshold: number): CountRow[] {
  const map = new Map<string, number>();
  for (const label of labels) map.set(label, (map.get(label) ?? 0) + 1);
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([label, count]) => ({ label, count: suppressCount(count, threshold) }));
}

export function buildDemographicReport(state: AppState, householdIds: Set<string>): DemographicReport {
  const threshold = state.settings.smallCellThreshold;
  const households = state.households.filter((household) => householdIds.has(household.id) && household.householdStatus !== "rejected");
  const members = state.members.filter((member) => householdIds.has(member.householdId) && member.recordStatus === "current" && member.residesInHousehold);
  const [t60, t65, t80] = state.settings.ageThresholds;
  const ages = members.map((member) => member.reportedAgeYears).filter((age): age is number => age != null);
  const elderly = [
    { label: `Residents aged ${t60} and above`, count: suppressCount(ages.filter((age) => age >= t60).length, threshold) },
    { label: `Residents aged ${t65} and above`, count: suppressCount(ages.filter((age) => age >= t65).length, threshold) },
    { label: `Residents aged ${t80} and above`, count: suppressCount(ages.filter((age) => age >= t80).length, threshold) },
    { label: "Elderly persons living alone", count: suppressCount(households.filter((household) => household.householdComposition === "elderly_alone").length, threshold) },
    { label: "Elderly couples", count: suppressCount(households.filter((household) => household.householdComposition === "elderly_couple").length, threshold) },
    { label: "Multigenerational households", count: suppressCount(households.filter((household) => household.householdComposition === "multigenerational").length, threshold) },
    {
      label: "Households with children",
      count: suppressCount(households.filter((household) => members.some((member) => member.householdId === household.id && member.relationship === "child")).length, threshold),
    },
  ];
  const childBands = members
    .filter((member) => member.relationship === "child")
    .map((member) => childBand(member));
  const sizes = households.map((household) => {
    const size = members.filter((member) => member.householdId === household.id).length;
    if (size <= 1) return "1";
    if (size === 2) return "2";
    if (size <= 4) return "3–4";
    return "5 or more";
  });
  const categoryName = new Map(state.categories.map((category) => [category.id, category.categoryName]));
  const current = state.currentAssistance
    .filter((row) => row.active && householdIds.has(row.householdId))
    .map((row) => categoryName.get(row.assistanceCategoryId) ?? "Other");
  const needs = state.needs
    .filter((row) => row.active && householdIds.has(row.householdId))
    .map((row) => categoryName.get(row.assistanceCategoryId) ?? "Other");
  const gaps = assistanceGapLabels(state, householdIds, categoryName);
  const trendMap = new Map<string, number>();
  for (const visit of state.visits) {
    const unit = state.units.find((item) => item.id === visit.residentialUnitId);
    const household = visit.householdId ? state.households.find((item) => item.id === visit.householdId) : null;
    const inScope = (household && householdIds.has(household.id)) || (unit && households.some((item) => item.residentialUnitId === unit.id));
    if (!inScope && householdIds.size > 0) {
      const blockInScope = unit && households.some((item) => state.units.find((candidate) => candidate.id === item.residentialUnitId)?.blockId === unit.blockId);
      if (!blockInScope) continue;
    }
    const label = visit.visitDate.slice(0, 7);
    trendMap.set(label, (trendMap.get(label) ?? 0) + 1);
  }
  return {
    threshold,
    elderly,
    compositions: tally(
      households.map((household) => household.householdComposition ?? "unknown"),
      threshold,
    ),
    childrenByAge: tally(childBands, threshold),
    householdSizes: tally(sizes, threshold),
    currentAssistance: tally(current, threshold),
    additionalAssistance: tally(needs, threshold),
    assistanceGaps: tally(gaps, threshold),
    race: state.settings.raceReportingEnabled
      ? tally(
          households.map((household) => household.race ?? "unknown"),
          threshold,
        )
      : null,
    outreachTrend: [...trendMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([label, visits]) => ({ label, visits })),
    note: `Groups smaller than ${threshold} are shown as <${threshold}. Race is not used to prioritise assistance. Counts are aggregates for authorised welfare planning.`,
  };
}

function childBand(member: Member): string {
  const years = member.reportedAgeYears;
  if (years == null) return "Age unknown";
  if (years <= 2) return "0–2 years";
  if (years <= 6) return "3–6 years";
  if (years <= 12) return "7–12 years";
  if (years <= 17) return "13–17 years";
  return "18 years and above";
}

function assistanceGapLabels(state: AppState, householdIds: Set<string>, categoryName: Map<string, string>): string[] {
  const labels: string[] = [];
  for (const householdId of householdIds) {
    const received = new Set(
      state.currentAssistance.filter((row) => row.active && row.householdId === householdId && row.status === "receiving").map((row) => row.assistanceCategoryId),
    );
    for (const need of state.needs.filter((row) => row.active && row.householdId === householdId)) {
      if (!received.has(need.assistanceCategoryId)) labels.push(categoryName.get(need.assistanceCategoryId) ?? "Other");
    }
  }
  return labels;
}

export function visibleHouseholdIds(state: AppState, session: Session, today: string): Set<string> {
  return new Set(state.households.filter((household) => canViewHousehold(state, session, household, today)).map((household) => household.id));
}

export function buildMetrics(state: AppState, householdIds: Set<string>, visitIds: Set<string>, today: string): OperationalMetrics {
  const households = state.households.filter((household) => householdIds.has(household.id) && (household.householdStatus === "active" || household.householdStatus === "pending_review"));
  const visits = state.visits.filter((visit) => visitIds.has(visit.id));
  const visitedHouseholds = new Set(visits.map((visit) => visit.householdId).filter((id): id is string => Boolean(id && householdIds.has(id))));
  const followUps = state.followUps.filter((item) => householdIds.has(item.householdId));
  const open = followUps.filter((item) => OPEN_FOLLOW_UP_STATUSES.includes(item.status));
  const week = weekRange(today);
  return {
    households: households.length,
    uniqueHouseholdsVisited: visitedHouseholds.size,
    interactions: visits.length,
    contacted: visits.filter((visit) => visit.visitOutcome === "resident_contacted").length,
    noResponse: visits.filter((visit) => visit.visitOutcome === "no_response").length,
    requiringFollowUp: new Set(open.map((item) => item.householdId)).size,
    receivingAssistance: households.filter((household) => isReceiving(state, household)).length,
    requiringAdditional: households.filter((household) => requiresAdditional(state, household)).length,
    completedFollowUps: followUps.filter((item) => item.status === "completed").length,
    outstandingFollowUps: open.length,
    overdueFollowUps: open.filter((item) => item.dueDate != null && item.dueDate < today).length,
    dueThisWeek: open.filter((item) => item.dueDate != null && item.dueDate >= week.start && item.dueDate <= week.end).length,
  };
}

export function isReceiving(state: AppState, household: Household): boolean {
  if (household.currentAssistanceStatus === "receiving") return true;
  return state.currentAssistance.some((row) => row.householdId === household.id && row.active && row.status === "receiving");
}

export function explicitNoAssistance(household: Household): boolean {
  return household.currentAssistanceStatus === "no_current_assistance";
}

export function requiresAdditional(state: AppState, household: Household): boolean {
  if (household.additionalAssistanceStatus === "needs_identified") return true;
  return state.needs.some((need) => need.householdId === household.id && need.active);
}

export function buildCoverage(state: AppState, blockIds: Set<string> | null, today: string): BlockCoverage[] {
  return state.blocks
    .filter((block) => (blockIds ? blockIds.has(block.id) : true))
    .map((block) => {
      const units = state.units.filter((unit) => unit.blockId === block.id).sort((a, b) => a.unitNumber.localeCompare(b.unitNumber));
      const cells = units.map((unit) => coverageCell(state, unit.id, unit.unitNumber, today));
      const visitedUnits = cells.filter((cell) => cell.tone !== "grey").length;
      return {
        blockId: block.id,
        blockNumber: block.blockNumber,
        streetName: block.streetName,
        eligibleUnits: block.totalEligibleUnits,
        visitedUnits,
        percent: coveragePercent(visitedUnits, block.totalEligibleUnits),
        cells,
      };
    });
}

function coverageCell(state: AppState, unitId: string, unitNumber: string, today: string): CoverageCell {
  const visits = state.visits
    .filter((visit) => visit.residentialUnitId === unitId)
    .sort((a, b) => `${a.visitDate}T${a.visitTime}`.localeCompare(`${b.visitDate}T${b.visitTime}`));
  const households = state.households.filter((household) => household.residentialUnitId === unitId && household.householdStatus !== "archived" && household.householdStatus !== "rejected");
  const openFollowUp = state.followUps.some(
    (item) => households.some((household) => household.id === item.householdId) && OPEN_FOLLOW_UP_STATUSES.includes(item.status) && (item.dueDate == null || item.dueDate <= addBuffer(today)),
  );
  if (visits.length === 0) return { unitId, unitNumber, tone: "grey", label: "Not visited" };
  if (openFollowUp || visits.at(-1)?.visitOutcome === "requested_another_visit") {
    return { unitId, unitNumber, tone: "amber", label: "Follow-up required" };
  }
  const latest = visits.at(-1)!;
  if (latest.visitOutcome === "resident_contacted") {
    return { unitId, unitNumber, tone: "green", label: "Resident contacted" };
  }
  if (latest.doorStatus === "locked_confirmed") {
    return { unitId, unitNumber, tone: "red", label: "Unsuccessful visit — locked door confirmed" };
  }
  if (latest.doorStatus === "closed") {
    return { unitId, unitNumber, tone: "red", label: `Unsuccessful visit — door closed (${visitOutcomeLabel[latest.visitOutcome]})` };
  }
  return { unitId, unitNumber, tone: "red", label: `${visitOutcomeLabel[latest.visitOutcome]} (${doorStatusLabel[latest.doorStatus]})` };
}

function addBuffer(today: string): string {
  return today;
}

export function followUpBucket(status: FollowUpStatus, dueDate: string | null, today: string): "outstanding" | "overdue" | "due_this_week" | "completed" | "closed" {
  if (status === "completed") return "completed";
  if (status === "closed" || status === "cancelled") return "closed";
  if (dueDate && dueDate < today) return "overdue";
  const week = weekRange(today);
  if (dueDate && dueDate >= week.start && dueDate <= week.end) return "due_this_week";
  return "outstanding";
}
