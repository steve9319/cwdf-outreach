import { canViewHousehold, findAddressMatches } from "@/lib/domain/access";
import { normalizeBlock, normalizeStreet, normalizeUnit } from "@/lib/domain/duplicates";
import { can } from "@/lib/domain/permissions";
import { parseProfile, parseQuickVisit } from "@/lib/domain/validation";
import { createSeedState } from "@/lib/demo/seed";
import type { Sheet } from "@/lib/export/spreadsheet";
import type {
  AppState,
  Assignment,
  AssistanceRecordInput,
  Block,
  Category,
  CurrentAssistance,
  DoorStatus,
  FollowUp,
  FollowUpStatus,
  Household,
  HouseholdStatus,
  Member,
  MutationDeps,
  Need,
  OutreachEvent,
  Priority,
  Profile,
  ProfileInput,
  RenderedAssistance,
  Role,
  Session,
  SpouseInput,
  Unit,
  Visit,
  VisitOutcome,
} from "@/lib/domain/types";
import { CLASSIFICATION_TYPES } from "@/lib/domain/types";

export type DomainError = { ok: false; code: "forbidden" | "validation" | "not_found" | "conflict" | "revoked" | "confirmation_required"; error: string; state: AppState };
export type DomainOk<T> = { ok: true; data: T; state: AppState };
export type DomainResult<T> = DomainOk<T> | DomainError;

export type QuickConfirmation = {
  visitId: string;
  duplicate: boolean;
  doorStatus: DoorStatus;
  visitOutcome: VisitOutcome;
  message: string;
  possibleExistingRecord: boolean;
  householdId: string | null;
};

export type ProfileConfirmation = {
  visitId: string;
  submissionId: string;
  householdId: string | null;
  householdReference: string | null;
  duplicate: boolean;
  queued: boolean;
  message: string;
};

function fail(state: AppState, code: DomainError["code"], error: string): DomainError {
  return { ok: false, code, error, state };
}

function idFactory(deps: MutationDeps) {
  let cursor = 0;
  return () => {
    const id = deps.ids[cursor];
    cursor += 1;
    if (!id) throw new Error("Identifier pool exhausted");
    return id;
  };
}

function gate(state: AppState, session: Session, roles: Role[]): DomainError | null {
  const user = state.users.find((item) => item.id === session.userId);
  if (!user || user.accountStatus === "deactivated" || session.accountStatus === "deactivated") {
    return fail(state, "revoked", "This account has been deactivated. Access has been removed.");
  }
  if (user.accountStatus !== "active" || session.accountStatus !== "active") {
    return fail(state, "forbidden", "This account is not active.");
  }
  if (user.role !== session.role || !roles.includes(user.role)) {
    return fail(state, "forbidden", "You do not have permission to do that.");
  }
  return null;
}

function requireTestConfirmation(state: AppState, confirmed: boolean): DomainError | null {
  if (state.settings.environment !== "production" && !confirmed) {
    return fail(state, "confirmation_required", "Confirm that this submission uses fictitious information only.");
  }
  return null;
}

function audit(state: AppState, nextId: () => string, session: Session, deps: MutationDeps, action: string, entityType: string, entityId: string | null, fields: string[]): AppState {
  return {
    ...state,
    audit: [
      ...state.audit,
      {
        id: nextId(),
        userId: session.userId,
        action,
        entityType,
        entityId,
        changedFieldNames: fields,
        timestamp: deps.nowIso,
        requestReference: nextId(),
      },
    ],
  };
}

function nextReference(state: AppState): string {
  const prefix = state.settings.referencePrefix || "DEMO";
  const pattern = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(\\d+)$`);
  let max = 0;
  for (const household of state.households) {
    const match = pattern.exec(household.householdReference);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${String(max + 1).padStart(3, "0")}`;
}

function ensureAddress(state: AppState, nextId: () => string, deps: MutationDeps, address: { blockNumber: string; streetName: string; unitNumber: string; postalCode: string }): { state: AppState; block: Block; unit: Unit } {
  const blockNumber = address.blockNumber.trim();
  const streetName = address.streetName.trim().replace(/\s+/g, " ");
  const unitNumber = normalizeUnit(address.unitNumber);
  let block = state.blocks.find((item) => normalizeBlock(item.blockNumber) === normalizeBlock(blockNumber) && normalizeStreet(item.streetName) === normalizeStreet(streetName));
  let blocks = state.blocks;
  if (!block) {
    block = {
      id: nextId(),
      blockNumber,
      streetName,
      postalCode: address.postalCode.trim() || null,
      totalEligibleUnits: null,
      createdAt: deps.nowIso,
      updatedAt: deps.nowIso,
    };
    blocks = [...blocks, block];
  }
  let unit = state.units.find((item) => item.blockId === block!.id && normalizeUnit(item.unitNumber) === unitNumber);
  let units = state.units;
  if (!unit) {
    unit = { id: nextId(), blockId: block.id, unitNumber, createdAt: deps.nowIso, updatedAt: deps.nowIso };
    units = [...units, unit];
  }
  return { state: { ...state, blocks, units }, block, unit };
}

function blankToNull<T extends string>(value: T | ""): T | null {
  return value ? (value as T) : null;
}

function memberFromSpouse(householdId: string, relationship: "husband" | "wife", spouse: SpouseInput, nextId: () => string, deps: MutationDeps): Member | null {
  if (spouse.ageStatus === "not_applicable") return null;
  const provided = spouse.ageStatus === "known" || spouse.ageStatus === "approximate";
  return {
    id: nextId(),
    householdId,
    relationship,
    gender: relationship === "husband" ? "male" : "female",
    reportedAgeYears: provided ? Number(spouse.ageYears) : null,
    reportedAgeMonths: null,
    ageCertainty: spouse.ageStatus === "known" ? "exact" : spouse.ageStatus === "approximate" ? "approximate" : "unknown",
    ageDisclosure: spouse.ageStatus === "prefer_not_to_disclose" ? "prefer_not_to_disclose" : provided ? "provided" : "unknown",
    ageReportedAt: provided ? deps.today : null,
    residesInHousehold: true,
    recordStatus: "current",
    createdAt: deps.nowIso,
    updatedAt: deps.nowIso,
  };
}

function buildMembers(householdId: string, input: ProfileInput, nextId: () => string, deps: MutationDeps): Member[] {
  const members: Member[] = [];
  const husband = memberFromSpouse(householdId, "husband", input.husband, nextId, deps);
  const wife = memberFromSpouse(householdId, "wife", input.wife, nextId, deps);
  if (husband) members.push(husband);
  if (wife) members.push(wife);
  for (const child of input.children) {
    const years = child.ageYears.trim() ? Number(child.ageYears) : null;
    const months = child.ageMonths.trim() ? Number(child.ageMonths) : null;
    members.push({
      id: nextId(),
      householdId,
      relationship: "child",
      gender: child.gender || "unknown",
      reportedAgeYears: child.ageCertainty === "unknown" ? null : years,
      reportedAgeMonths: child.ageCertainty === "unknown" ? null : months,
      ageCertainty: child.ageCertainty,
      ageDisclosure: child.ageCertainty === "unknown" ? "unknown" : "provided",
      ageReportedAt: child.ageCertainty === "unknown" ? null : deps.today,
      residesInHousehold: true,
      recordStatus: "current",
      createdAt: deps.nowIso,
      updatedAt: deps.nowIso,
    });
  }
  for (const other of input.others) {
    if (!other.relationship) continue;
    const years = other.ageYears.trim() ? Number(other.ageYears) : null;
    members.push({
      id: nextId(),
      householdId,
      relationship: other.relationship,
      gender: other.gender || null,
      reportedAgeYears: other.ageCertainty === "unknown" ? null : years,
      reportedAgeMonths: null,
      ageCertainty: other.ageCertainty,
      ageDisclosure: other.ageCertainty === "unknown" ? "unknown" : "provided",
      ageReportedAt: other.ageCertainty === "unknown" ? null : deps.today,
      residesInHousehold: other.resides,
      recordStatus: "current",
      createdAt: deps.nowIso,
      updatedAt: deps.nowIso,
    });
  }
  return members;
}

function householdPatch(input: ProfileInput, verified: boolean, deps: MutationDeps): Partial<Household> {
  return {
    primaryContactName: input.contactName.trim() || null,
    contactNumber: input.contactNumber.trim() || null,
    race: blankToNull(input.race),
    preferredLanguage: blankToNull(input.preferredLanguage),
    preferredContactMethod: blankToNull(input.preferredContactMethod),
    housingType: blankToNull(input.housingType),
    householdComposition: blankToNull(input.composition),
    reportedHouseholdSize: input.reportedHouseholdSize.trim() ? Number(input.reportedHouseholdSize) : null,
    currentAssistanceStatus: blankToNull(input.currentAssistanceStatus),
    additionalAssistanceStatus: blankToNull(input.additionalAssistanceStatus),
    particularsReportedAt: deps.today,
    lastVerifiedAt: verified ? deps.nowIso : null,
    householdStatus: verified ? "active" : "pending_review",
    updatedAt: deps.nowIso,
    archivedAt: null,
  };
}

function applyProfile(state: AppState, householdId: string, input: ProfileInput, session: Session, nextId: () => string, deps: MutationDeps, visitId: string | null): AppState {
  const members = state.members.map((member) => (member.householdId === householdId && member.recordStatus === "current" ? { ...member, recordStatus: "superseded" as const, residesInHousehold: false, updatedAt: deps.nowIso } : member));
  const built = buildMembers(householdId, input, nextId, deps);
  const assistance = state.currentAssistance.map((row) => (row.householdId === householdId && row.active ? { ...row, active: false, updatedAt: deps.nowIso } : row));
  const needs = state.needs.map((row) => (row.householdId === householdId && row.active ? { ...row, active: false, status: "closed" as const, updatedAt: deps.nowIso } : row));
  const newAssistance: CurrentAssistance[] = input.assistanceRecords.map((record) => assistanceRow(householdId, record, nextId, deps));
  const newNeeds: Need[] = input.needs.map((need) => ({
    id: nextId(),
    householdId,
    outreachVisitId: visitId,
    assistanceCategoryId: need.categoryId,
    description: need.description.trim(),
    residentRequested: need.residentRequested,
    urgency: need.urgency,
    followUpRequired: need.followUpRequired || need.urgency === "urgent",
    suggestedProvider: need.suggestedProvider.trim(),
    status: "open",
    active: true,
    remarks: need.remarks.trim(),
    createdAt: deps.nowIso,
    updatedAt: deps.nowIso,
  }));
  const rendered = input.rendered.filter((row) => row.categoryId && row.description.trim()).map((row) => renderedRow(householdId, visitId, row, session, nextId, deps));
  const classifications = [...state.classifications];
  for (const type of CLASSIFICATION_TYPES) {
    const value = input.classifications[type];
    if (!value) continue;
    classifications.push({ id: nextId(), householdId, classificationType: type, classificationValue: value, recordedBy: session.userId, recordedAt: deps.nowIso });
  }
  const notices = input.noticeAcknowledgement
    ? [...state.notices, { id: nextId(), householdId, outreachVisitId: visitId, noticeVersion: state.settings.noticeVersion, acknowledgementStatus: input.noticeAcknowledgement, recordedBy: session.userId, recordedAt: deps.nowIso }]
    : state.notices;
  let followUps = state.followUps;
  let history = state.followUpHistory;
  const followSources = newNeeds.filter((need) => need.followUpRequired || need.urgency === "urgent");
  if (input.followUp.enabled || input.followUp.description.trim() || followSources.length > 0) {
    const created = createFollowUpRows({
      state: { ...state, needs: [...needs, ...newNeeds] },
      householdId,
      visitId,
      needIds: followSources.map((need) => need.id),
      description: input.followUp.description.trim() || followSources[0]?.description || "Coordinator review required",
      priority: followSources.some((need) => need.urgency === "urgent") ? "urgent" : input.followUp.priority,
      dueDate: input.followUp.dueDate || null,
      categoryId: input.followUp.categoryId || followSources[0]?.assistanceCategoryId || null,
      session,
      nextId,
      deps,
    });
    followUps = [...followUps, ...created.followUps];
    history = [...history, ...created.history];
  }
  return {
    ...state,
    households: state.households.map((household) => (household.id === householdId ? { ...household, ...householdPatch(input, true, deps) } : household)),
    members: [...members, ...built],
    currentAssistance: [...assistance, ...newAssistance],
    needs: [...needs, ...newNeeds],
    rendered: [...state.rendered, ...rendered],
    classifications,
    notices,
    followUps,
    followUpHistory: history,
  };
}

function assistanceRow(householdId: string, record: AssistanceRecordInput, nextId: () => string, deps: MutationDeps): CurrentAssistance {
  return {
    id: nextId(),
    householdId,
    assistanceCategoryId: record.categoryId,
    description: record.description.trim(),
    provider: record.provider.trim(),
    frequency: blankToNull(record.frequency),
    startDate: record.startDate || null,
    endDate: record.endDate || null,
    status: record.status,
    remarks: record.remarks.trim(),
    active: true,
    createdAt: deps.nowIso,
    updatedAt: deps.nowIso,
  };
}

function renderedRow(householdId: string, visitId: string | null, row: ProfileInput["rendered"][number], session: Session, nextId: () => string, deps: MutationDeps): RenderedAssistance {
  return {
    id: nextId(),
    householdId,
    outreachVisitId: visitId,
    assistanceCategoryId: row.categoryId,
    description: row.description.trim(),
    quantity: row.quantity.trim() || null,
    provider: row.provider.trim() || "CDWF",
    providedDate: row.providedDate || deps.today,
    providedBy: session.userId,
    referral: row.referral.trim(),
    outcome: row.outcome.trim(),
    remarks: row.remarks.trim(),
    createdAt: deps.nowIso,
  };
}

function createFollowUpRows(input: {
  state: AppState;
  householdId: string;
  visitId: string | null;
  needIds: string[];
  description: string;
  priority: Priority;
  dueDate: string | null;
  categoryId: string | null;
  session: Session;
  nextId: () => string;
  deps: MutationDeps;
}): { followUps: FollowUp[]; history: AppState["followUpHistory"] } {
  const targets = input.needIds.length > 0 ? input.needIds : [null];
  const followUps: FollowUp[] = [];
  const history: AppState["followUpHistory"] = [];
  targets.forEach((needId, index) => {
    const id = input.nextId();
    const description = index === 0 ? input.description : input.state.needs.find((need) => need.id === needId)?.description || input.description;
    followUps.push({
      id,
      householdId: input.householdId,
      outreachVisitId: input.visitId,
      assistanceNeedId: needId,
      description,
      assistanceCategoryId: input.categoryId,
      priority: input.priority,
      assignedTo: null,
      dueDate: input.dueDate,
      status: input.priority === "urgent" ? "pending_review" : "new",
      outcome: "",
      completedAt: null,
      remarks: input.priority === "urgent" ? "Urgent requests require human coordinator review. No eligibility decision was made." : "",
      createdBy: input.session.userId,
      createdAt: input.deps.nowIso,
      updatedAt: input.deps.nowIso,
    });
    history.push({ id: input.nextId(), followUpId: id, previousStatus: null, newStatus: followUps.at(-1)!.status, changedBy: input.session.userId, remarks: "Created", createdAt: input.deps.nowIso });
  });
  return { followUps, history };
}

export function submitQuickVisit(state: AppState, session: Session, input: unknown, deps: MutationDeps): DomainResult<QuickConfirmation> {
  const denied = gate(state, session, ["volunteer", "coordinator", "administrator"]);
  if (denied) return denied;
  const parsed = parseQuickVisit(input);
  if (!parsed.ok) return fail(state, "validation", parsed.error);
  const confirmation = requireTestConfirmation(state, parsed.data.fictitiousConfirmed);
  if (confirmation) return confirmation;
  const existing = state.idempotency.find((item) => item.userId === session.userId && item.key === parsed.data.idempotencyKey);
  if (existing) {
    const visit = state.visits.find((item) => item.id === existing.visitId);
    return {
      ok: true,
      state,
      data: {
        visitId: existing.visitId,
        duplicate: true,
        doorStatus: visit?.doorStatus ?? parsed.data.doorStatus,
        visitOutcome: visit?.visitOutcome ?? parsed.data.visitOutcome,
        message: "Record saved",
        possibleExistingRecord: Boolean(visit?.householdId),
        householdId: null,
      },
    };
  }
  const nextId = idFactory(deps);
  const addressed = ensureAddress(state, nextId, deps, parsed.data);
  const matches = findAddressMatches(addressed.state, parsed.data).filter((match) => match.kind === "exact" && (match.household.householdStatus === "active" || match.household.householdStatus === "pending_review"));
  const linked = matches.length === 1 ? matches[0]!.household : null;
  const canView = linked ? canViewHousehold(addressed.state, session, linked, deps.today) : false;
  const visit: Visit = {
    id: nextId(),
    householdId: linked?.id ?? null,
    residentialUnitId: addressed.unit.id,
    outreachType: "door_to_door",
    eventId: null,
    adHocEventName: null,
    visitDate: parsed.data.visitDate,
    visitTime: parsed.data.visitTime,
    doorStatus: parsed.data.doorStatus,
    visitOutcome: parsed.data.visitOutcome,
    volunteerId: session.userId,
    remarks: parsed.data.remarks.trim(),
    verificationStatus: matches.length > 1 ? "pending_review" : "not_required",
    needsHouseholdLink: matches.length > 1,
    idempotencyKey: parsed.data.idempotencyKey,
    createdAt: deps.nowIso,
  };
  const next = audit(
    {
      ...addressed.state,
      visits: [...addressed.state.visits, visit],
      idempotency: [...addressed.state.idempotency, { key: parsed.data.idempotencyKey, userId: session.userId, visitId: visit.id, submissionId: null, householdReference: null }],
    },
    nextId,
    session,
    deps,
    "create",
    "outreach_visits",
    visit.id,
    ["door_status", "visit_outcome", "visit_date", "visit_time", "residential_unit_id"],
  );
  return {
    ok: true,
    state: next,
    data: {
      visitId: visit.id,
      duplicate: false,
      doorStatus: visit.doorStatus,
      visitOutcome: visit.visitOutcome,
      message: linked && !canView ? "Record saved. Existing household details were not shown or changed." : "Record saved",
      possibleExistingRecord: matches.length > 0,
      householdId: canView ? linked?.id ?? null : null,
    },
  };
}

export function submitProfile(state: AppState, session: Session, input: unknown, deps: MutationDeps): DomainResult<ProfileConfirmation> {
  const denied = gate(state, session, ["volunteer", "coordinator", "administrator"]);
  if (denied) return denied;
  const parsed = parseProfile(input);
  if (!parsed.ok) return fail(state, "validation", parsed.error);
  const confirmation = requireTestConfirmation(state, parsed.data.fictitiousConfirmed);
  if (confirmation) return confirmation;
  const existing = state.idempotency.find((item) => item.userId === session.userId && item.key === parsed.data.idempotencyKey);
  if (existing) {
    return {
      ok: true,
      state,
      data: {
        visitId: existing.visitId,
        submissionId: existing.submissionId ?? "",
        householdId: null,
        householdReference: existing.householdReference,
        duplicate: true,
        queued: false,
        message: "Record saved",
      },
    };
  }
  const nextId = idFactory(deps);
  const addressed = ensureAddress(state, nextId, deps, parsed.data);
  const data = parsed.data;
  const staff = session.role === "coordinator" || session.role === "administrator";
  if (session.role === "coordinator" && !addressed.state.blockScopes.some((scope) => scope.profileId === session.userId && scope.blockId === addressed.block.id)) {
    const requested = data.householdId ? addressed.state.households.find((household) => household.id === data.householdId) : null;
    if (!requested || !canViewHousehold(addressed.state, session, requested, deps.today)) {
      return fail(addressed.state, "forbidden", "This address is outside your assigned scope.");
    }
  }
  const matches = findAddressMatches(addressed.state, data).filter((match) => match.kind === "exact" && match.household.householdStatus !== "archived" && match.household.householdStatus !== "rejected");
  let target: Household | null = null;
  if (data.householdId) {
    const requested = addressed.state.households.find((household) => household.id === data.householdId);
    if (requested && canViewHousehold(addressed.state, session, requested, deps.today)) target = requested;
  }
  if (!target && matches.length === 1) target = matches[0]!.household;
  const ambiguous = !target && matches.length > 1;
  const visitId = nextId();
  const submissionId = nextId();
  const outreachType = data.mode === "event" ? "event" : data.mode === "profile_registration" ? "profile_registration" : "door_to_door";
  let working = addressed.state;
  let householdId = target?.id ?? null;
  let reference = target?.householdReference ?? null;
  let queued = !staff || ambiguous;
  if (!target && !ambiguous) {
    householdId = nextId();
    reference = nextReference(working);
    const created: Household = {
      id: householdId,
      householdReference: reference,
      residentialUnitId: addressed.unit.id,
      primaryContactName: null,
      contactNumber: null,
      race: null,
      preferredLanguage: null,
      preferredContactMethod: null,
      housingType: null,
      householdComposition: null,
      reportedHouseholdSize: null,
      currentAssistanceStatus: null,
      additionalAssistanceStatus: null,
      householdStatus: "pending_review",
      particularsReportedAt: null,
      lastVerifiedAt: null,
      createdBy: session.userId,
      createdAt: deps.nowIso,
      updatedAt: deps.nowIso,
      archivedAt: null,
    };
    working = { ...working, households: [...working.households, created] };
    target = created;
  }
  if (staff && !ambiguous && householdId) {
    working = applyProfile(working, householdId, data, session, nextId, deps, visitId);
    queued = false;
    reference = working.households.find((household) => household.id === householdId)?.householdReference ?? reference;
  } else if (!staff && !ambiguous && householdId && !matches.length) {
    working = {
      ...working,
      households: working.households.map((household) => (household.id === householdId ? { ...household, ...householdPatch(data, false, deps), householdStatus: "pending_review" } : household)),
      members: [...working.members, ...buildMembers(householdId, data, nextId, deps)],
    };
    const assistance = data.assistanceRecords.map((record) => assistanceRow(householdId!, record, nextId, deps));
    const needs: Need[] = data.needs.map((need) => ({
      id: nextId(),
      householdId: householdId!,
      outreachVisitId: visitId,
      assistanceCategoryId: need.categoryId,
      description: need.description.trim(),
      residentRequested: need.residentRequested,
      urgency: need.urgency,
      followUpRequired: need.followUpRequired || need.urgency === "urgent",
      suggestedProvider: need.suggestedProvider.trim(),
      status: "open",
      active: true,
      remarks: need.remarks.trim(),
      createdAt: deps.nowIso,
      updatedAt: deps.nowIso,
    }));
    const urgentNeeds = needs.filter((need) => need.followUpRequired || need.urgency === "urgent");
    if (data.followUp.enabled || data.followUp.description.trim() || urgentNeeds.length > 0) {
      const created = createFollowUpRows({
        state: working,
        householdId,
        visitId,
        needIds: urgentNeeds.map((need) => need.id),
        description: data.followUp.description.trim() || urgentNeeds[0]?.description || "Coordinator review required",
        priority: urgentNeeds.some((need) => need.urgency === "urgent") ? "urgent" : data.followUp.priority,
        dueDate: data.followUp.dueDate || null,
        categoryId: data.followUp.categoryId || urgentNeeds[0]?.assistanceCategoryId || null,
        session,
        nextId,
        deps,
      });
      working = { ...working, followUps: [...working.followUps, ...created.followUps], followUpHistory: [...working.followUpHistory, ...created.history] };
    }
    working = { ...working, currentAssistance: [...working.currentAssistance, ...assistance], needs: [...working.needs, ...needs] };
    queued = true;
  }
  const canSee = householdId ? canViewHousehold(working, session, working.households.find((household) => household.id === householdId)!, deps.today) : false;
  const visit: Visit = {
    id: visitId,
    householdId,
    residentialUnitId: addressed.unit.id,
    outreachType,
    eventId: data.eventId || null,
    adHocEventName: data.adHocEventName.trim() || null,
    visitDate: data.visitDate,
    visitTime: data.visitTime,
    doorStatus: data.doorStatus,
    visitOutcome: data.visitOutcome,
    volunteerId: session.userId,
    remarks: data.remarks.trim(),
    verificationStatus: queued ? "pending_review" : "verified",
    needsHouseholdLink: ambiguous,
    idempotencyKey: data.idempotencyKey,
    createdAt: deps.nowIso,
  };
  working = {
    ...working,
    visits: [...working.visits, visit],
    submissions: [
      ...working.submissions,
      {
        id: submissionId,
        householdId,
        outreachVisitId: visitId,
        submittedProfile: data,
        submittedBy: session.userId,
        reviewStatus: queued ? "pending_review" : "verified",
        reviewedBy: queued ? null : session.userId,
        reviewedAt: queued ? null : deps.nowIso,
        createdAt: deps.nowIso,
      },
    ],
    idempotency: [...working.idempotency, { key: data.idempotencyKey, userId: session.userId, visitId, submissionId, householdReference: canSee || !matches.length ? reference : null }],
  };
  working = audit(working, nextId, session, deps, "create", "household_profile_submissions", submissionId, ["review_status", "household_id", "outreach_visit_id"]);
  const revealReference = staff || canSee || (!matches.length && !ambiguous);
  return {
    ok: true,
    state: working,
    data: {
      visitId,
      submissionId,
      householdId: canSee || staff ? householdId : null,
      householdReference: revealReference ? reference : null,
      duplicate: false,
      queued,
      message: queued
        ? "Submitted for coordinator review. Previous household information was not overwritten."
        : "Record saved",
    },
  };
}

export function reviewSubmission(state: AppState, session: Session, input: { submissionId: string; decision: "verified" | "rejected" }, deps: MutationDeps): DomainResult<{ submissionId: string }> {
  const denied = gate(state, session, ["coordinator", "administrator"]);
  if (denied) return denied;
  const submission = state.submissions.find((item) => item.id === input.submissionId);
  if (!submission || submission.reviewStatus !== "pending_review") return fail(state, "not_found", "That submission is not waiting for review.");
  const household = submission.householdId ? state.households.find((item) => item.id === submission.householdId) : null;
  if (household && !canViewHousehold(state, session, household, deps.today)) return fail(state, "forbidden", "This household is not available to your account.");
  const nextId = idFactory(deps);
  let working = state;
  if (input.decision === "verified") {
    let householdId = submission.householdId;
    if (!householdId) {
      const addressed = ensureAddress(working, nextId, deps, submission.submittedProfile);
      working = addressed.state;
      householdId = nextId();
      working = {
        ...working,
        households: [
          ...working.households,
          {
            id: householdId,
            householdReference: nextReference(working),
            residentialUnitId: addressed.unit.id,
            primaryContactName: null,
            contactNumber: null,
            race: null,
            preferredLanguage: null,
            preferredContactMethod: null,
            housingType: null,
            householdComposition: null,
            reportedHouseholdSize: null,
            currentAssistanceStatus: null,
            additionalAssistanceStatus: null,
            householdStatus: "pending_review",
            particularsReportedAt: null,
            lastVerifiedAt: null,
            createdBy: submission.submittedBy,
            createdAt: deps.nowIso,
            updatedAt: deps.nowIso,
            archivedAt: null,
          },
        ],
      };
    }
    working = applyProfile(working, householdId, submission.submittedProfile, session, nextId, deps, submission.outreachVisitId);
    working = {
      ...working,
      visits: working.visits.map((visit) => (visit.id === submission.outreachVisitId ? { ...visit, verificationStatus: "verified", householdId } : visit)),
    };
  } else if (household?.householdStatus === "pending_review") {
    working = {
      ...working,
      households: working.households.map((item) => (item.id === household.id ? { ...item, householdStatus: "rejected", updatedAt: deps.nowIso } : item)),
      visits: working.visits.map((visit) => (visit.id === submission.outreachVisitId ? { ...visit, verificationStatus: "rejected" } : visit)),
    };
  }
  working = {
    ...working,
    submissions: working.submissions.map((item) =>
      item.id === submission.id ? { ...item, reviewStatus: input.decision, reviewedBy: session.userId, reviewedAt: deps.nowIso } : item,
    ),
  };
  working = audit(working, nextId, session, deps, "review", "household_profile_submissions", submission.id, ["review_status"]);
  return { ok: true, state: working, data: { submissionId: submission.id } };
}

export function updateFollowUp(
  state: AppState,
  session: Session,
  input: { id: string; status: FollowUpStatus; outcome: string; remarks: string; assignedTo: string | null; dueDate: string | null },
  deps: MutationDeps,
): DomainResult<{ id: string }> {
  const denied = gate(state, session, ["coordinator", "administrator"]);
  if (denied) return denied;
  const current = state.followUps.find((item) => item.id === input.id);
  if (!current) return fail(state, "not_found", "Follow-up not found.");
  const household = state.households.find((item) => item.id === current.householdId);
  if (!household || !canViewHousehold(state, session, household, deps.today)) return fail(state, "forbidden", "This household is not available to your account.");
  const nextId = idFactory(deps);
  const completed = input.status === "completed" || input.status === "closed" ? deps.nowIso : null;
  let working: AppState = {
    ...state,
    followUps: state.followUps.map((item) =>
      item.id === current.id
        ? { ...item, status: input.status, outcome: input.outcome.trim(), remarks: input.remarks.trim(), assignedTo: input.assignedTo, dueDate: input.dueDate, completedAt: completed, updatedAt: deps.nowIso }
        : item,
    ),
  };
  if (current.status !== input.status) {
    working = {
      ...working,
      followUpHistory: [
        ...working.followUpHistory,
        { id: nextId(), followUpId: current.id, previousStatus: current.status, newStatus: input.status, changedBy: session.userId, remarks: input.remarks.trim(), createdAt: deps.nowIso },
      ],
    };
  }
  working = audit(working, nextId, session, deps, "update", "follow_ups", current.id, ["status", "assigned_to", "due_date", "outcome"]);
  return { ok: true, state: working, data: { id: current.id } };
}

export function createFollowUp(
  state: AppState,
  session: Session,
  input: { householdId: string; description: string; priority: Priority; dueDate: string | null; categoryId: string | null },
  deps: MutationDeps,
): DomainResult<{ id: string }> {
  const denied = gate(state, session, ["volunteer", "coordinator", "administrator"]);
  if (denied) return denied;
  const household = state.households.find((item) => item.id === input.householdId);
  if (!household || !canViewHousehold(state, session, household, deps.today)) return fail(state, "forbidden", "This household is not available to your account.");
  if (!input.description.trim()) return fail(state, "validation", "Describe the follow-up.");
  const nextId = idFactory(deps);
  const id = nextId();
  const status: FollowUpStatus = input.priority === "urgent" ? "pending_review" : "new";
  const followUp: FollowUp = {
    id,
    householdId: household.id,
    outreachVisitId: null,
    assistanceNeedId: null,
    description: input.description.trim(),
    assistanceCategoryId: input.categoryId,
    priority: input.priority,
    assignedTo: null,
    dueDate: input.dueDate,
    status,
    outcome: "",
    completedAt: null,
    remarks: input.priority === "urgent" ? "Urgent requests require human coordinator review. No eligibility decision was made." : "",
    createdBy: session.userId,
    createdAt: deps.nowIso,
    updatedAt: deps.nowIso,
  };
  let working: AppState = {
    ...state,
    followUps: [...state.followUps, followUp],
    followUpHistory: [...state.followUpHistory, { id: nextId(), followUpId: id, previousStatus: null, newStatus: status, changedBy: session.userId, remarks: "Created", createdAt: deps.nowIso }],
  };
  working = audit(working, nextId, session, deps, "create", "follow_ups", id, ["status", "priority", "due_date"]);
  return { ok: true, state: working, data: { id } };
}

export function archiveHousehold(state: AppState, session: Session, householdId: string, deps: MutationDeps): DomainResult<{ id: string }> {
  const denied = gate(state, session, ["coordinator", "administrator"]);
  if (denied) return denied;
  const household = state.households.find((item) => item.id === householdId);
  if (!household || !canViewHousehold(state, session, household, deps.today)) return fail(state, "forbidden", "This household is not available to your account.");
  const nextId = idFactory(deps);
  const working = audit(
    {
      ...state,
      households: state.households.map((item) => (item.id === householdId ? { ...item, householdStatus: "archived", archivedAt: deps.nowIso, updatedAt: deps.nowIso } : item)),
    },
    nextId,
    session,
    deps,
    "archive",
    "households",
    householdId,
    ["household_status", "archived_at"],
  );
  return { ok: true, state: working, data: { id: householdId } };
}

export function mergeHouseholds(state: AppState, session: Session, input: { targetId: string; sourceId: string }, deps: MutationDeps): DomainResult<{ targetId: string }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  if (!can(session.role, "merge")) return fail(state, "forbidden", "You do not have permission to do that.");
  if (input.targetId === input.sourceId) return fail(state, "validation", "Choose two different household records.");
  const target = state.households.find((item) => item.id === input.targetId);
  const source = state.households.find((item) => item.id === input.sourceId);
  if (!target || !source) return fail(state, "not_found", "Both household records must exist.");
  const nextId = idFactory(deps);
  const move = <T extends { householdId: string }>(rows: T[]) => rows.map((row) => (row.householdId === source.id ? { ...row, householdId: target.id } : row));
  let working: AppState = {
    ...state,
    members: move(state.members),
    visits: state.visits.map((visit) => (visit.householdId === source.id ? { ...visit, householdId: target.id } : visit)),
    submissions: state.submissions.map((item) => (item.householdId === source.id ? { ...item, householdId: target.id } : item)),
    currentAssistance: move(state.currentAssistance),
    needs: move(state.needs),
    rendered: move(state.rendered),
    followUps: move(state.followUps),
    assignments: move(state.assignments),
    classifications: move(state.classifications),
    notices: move(state.notices),
    households: state.households.map((item) => (item.id === source.id ? { ...item, householdStatus: "archived" as HouseholdStatus, archivedAt: deps.nowIso, updatedAt: deps.nowIso } : item)),
  };
  working = audit(working, nextId, session, deps, "merge", "households", target.id, ["merged_source", "household_status"]);
  return { ok: true, state: working, data: { targetId: target.id } };
}

export function assignHousehold(state: AppState, session: Session, input: { householdId: string; userId: string; scope: Assignment["accessScope"] }, deps: MutationDeps): DomainResult<{ id: string }> {
  const denied = gate(state, session, ["coordinator", "administrator"]);
  if (denied) return denied;
  const household = state.households.find((item) => item.id === input.householdId);
  const user = state.users.find((item) => item.id === input.userId);
  if (!household || !canViewHousehold(state, session, household, deps.today) || !user || user.accountStatus !== "active") {
    return fail(state, "forbidden", "This household is not available to your account.");
  }
  const nextId = idFactory(deps);
  const id = nextId();
  const assignment: Assignment = {
    id,
    householdId: household.id,
    assignedUserId: user.id,
    assignedBy: session.userId,
    accessScope: input.scope,
    validFrom: deps.today,
    validUntil: null,
    assignmentStatus: "active",
  };
  const working = audit({ ...state, assignments: [...state.assignments, assignment] }, nextId, session, deps, "assign", "household_assignments", id, ["assigned_user_id", "access_scope"]);
  return { ok: true, state: working, data: { id } };
}

export function setUserRole(state: AppState, session: Session, input: { userId: string; role: Role }, deps: MutationDeps): DomainResult<{ id: string }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  const user = state.users.find((item) => item.id === input.userId);
  if (!user) return fail(state, "not_found", "User not found.");
  const activeAdmins = state.users.filter((item) => item.role === "administrator" && item.accountStatus === "active");
  if (user.role === "administrator" && input.role !== "administrator" && activeAdmins.length < 2) {
    return fail(state, "conflict", "Keep at least one active PA administrator.");
  }
  const nextId = idFactory(deps);
  const working = audit(
    { ...state, users: state.users.map((item) => (item.id === user.id ? { ...item, role: input.role, updatedAt: deps.nowIso } : item)) },
    nextId,
    session,
    deps,
    "update",
    "profiles",
    user.id,
    ["role"],
  );
  return { ok: true, state: working, data: { id: user.id } };
}

export function setUserStatus(state: AppState, session: Session, input: { userId: string; accountStatus: Profile["accountStatus"] }, deps: MutationDeps): DomainResult<{ id: string }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  const user = state.users.find((item) => item.id === input.userId);
  if (!user) return fail(state, "not_found", "User not found.");
  const activeAdmins = state.users.filter((item) => item.role === "administrator" && item.accountStatus === "active");
  if (user.role === "administrator" && user.accountStatus === "active" && input.accountStatus !== "active" && activeAdmins.length < 2) {
    return fail(state, "conflict", "Keep at least one active PA administrator.");
  }
  const nextId = idFactory(deps);
  const working = audit(
    { ...state, users: state.users.map((item) => (item.id === user.id ? { ...item, accountStatus: input.accountStatus, updatedAt: deps.nowIso } : item)) },
    nextId,
    session,
    deps,
    "update",
    "profiles",
    user.id,
    ["account_status"],
  );
  return { ok: true, state: working, data: { id: user.id } };
}

export function inviteUser(state: AppState, session: Session, input: { email: string; role: Role }, deps: MutationDeps): DomainResult<{ id: string }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(state, "validation", "Enter a valid email address.");
  const nextId = idFactory(deps);
  const id = nextId();
  const expires = new Date(deps.nowIso);
  expires.setUTCDate(expires.getUTCDate() + 14);
  const working = audit(
    {
      ...state,
      invitations: [...state.invitations, { id, email, role: input.role, invitedBy: session.userId, status: "pending", expiresAt: expires.toISOString(), createdAt: deps.nowIso }],
    },
    nextId,
    session,
    deps,
    "invite",
    "invitations",
    id,
    ["email", "role"],
  );
  return { ok: true, state: working, data: { id } };
}

export function acceptInvitation(state: AppState, session: Session, invitationId: string, deps: MutationDeps): DomainResult<{ userId: string }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  const invitation = state.invitations.find((item) => item.id === invitationId && item.status === "pending");
  if (!invitation) return fail(state, "not_found", "Invitation not found.");
  const nextId = idFactory(deps);
  let users = state.users;
  let user = users.find((item) => item.email.toLowerCase() === invitation.email);
  if (!user) {
    user = {
      id: nextId(),
      authUserId: null,
      displayName: invitation.email.split("@")[0] ?? invitation.email,
      email: invitation.email,
      role: invitation.role,
      accountStatus: "active",
      createdAt: deps.nowIso,
      updatedAt: deps.nowIso,
    };
    users = [...users, user];
  } else {
    users = users.map((item) => (item.id === user!.id ? { ...item, role: invitation.role, accountStatus: "active", updatedAt: deps.nowIso } : item));
  }
  const working = audit(
    { ...state, users, invitations: state.invitations.map((item) => (item.id === invitation.id ? { ...item, status: "accepted" as const } : item)) },
    nextId,
    session,
    deps,
    "accept_invitation",
    "invitations",
    invitation.id,
    ["status"],
  );
  return { ok: true, state: working, data: { userId: user.id } };
}

export function saveBlock(state: AppState, session: Session, input: { id?: string; blockNumber: string; streetName: string; postalCode: string; totalEligibleUnits: number | null }, deps: MutationDeps): DomainResult<{ id: string }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  if (!input.blockNumber.trim() || !input.streetName.trim()) return fail(state, "validation", "Enter the block number and street.");
  const nextId = idFactory(deps);
  const existing = input.id ? state.blocks.find((item) => item.id === input.id) : null;
  const id = existing?.id ?? nextId();
  const block: Block = {
    id,
    blockNumber: input.blockNumber.trim(),
    streetName: input.streetName.trim().replace(/\s+/g, " "),
    postalCode: input.postalCode.trim() || null,
    totalEligibleUnits: input.totalEligibleUnits,
    createdAt: existing?.createdAt ?? deps.nowIso,
    updatedAt: deps.nowIso,
  };
  const blocks = existing ? state.blocks.map((item) => (item.id === id ? block : item)) : [...state.blocks, block];
  const working = audit({ ...state, blocks }, nextId, session, deps, existing ? "update" : "create", "residential_blocks", id, ["block_number", "street_name", "postal_code", "total_eligible_units"]);
  return { ok: true, state: working, data: { id } };
}

export function saveUnit(state: AppState, session: Session, input: { blockId: string; unitNumber: string }, deps: MutationDeps): DomainResult<{ id: string }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  const block = state.blocks.find((item) => item.id === input.blockId);
  if (!block) return fail(state, "not_found", "Block not found.");
  const unitNumber = normalizeUnit(input.unitNumber);
  if (!unitNumber) return fail(state, "validation", "Enter the unit number.");
  if (state.units.some((item) => item.blockId === block.id && normalizeUnit(item.unitNumber) === unitNumber)) {
    return fail(state, "conflict", "That unit is already recorded.");
  }
  const nextId = idFactory(deps);
  const id = nextId();
  const working = audit(
    { ...state, units: [...state.units, { id, blockId: block.id, unitNumber, createdAt: deps.nowIso, updatedAt: deps.nowIso }] },
    nextId,
    session,
    deps,
    "create",
    "residential_units",
    id,
    ["unit_number"],
  );
  return { ok: true, state: working, data: { id } };
}

export function saveEvent(state: AppState, session: Session, input: { id?: string; eventName: string; eventDate: string; eventLocation: string; eventStatus: OutreachEvent["eventStatus"] }, deps: MutationDeps): DomainResult<{ id: string }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  if (!input.eventName.trim() || !input.eventDate || !input.eventLocation.trim()) return fail(state, "validation", "Enter the event name, date, and location.");
  const nextId = idFactory(deps);
  const existing = input.id ? state.events.find((item) => item.id === input.id) : null;
  const id = existing?.id ?? nextId();
  const event: OutreachEvent = {
    id,
    eventName: input.eventName.trim(),
    eventDate: input.eventDate,
    eventLocation: input.eventLocation.trim(),
    eventStatus: input.eventStatus,
    createdBy: existing?.createdBy ?? session.userId,
    createdAt: existing?.createdAt ?? deps.nowIso,
  };
  const events = existing ? state.events.map((item) => (item.id === id ? event : item)) : [...state.events, event];
  const working = audit({ ...state, events }, nextId, session, deps, existing ? "update" : "create", "events", id, ["event_name", "event_date", "event_location", "event_status"]);
  return { ok: true, state: working, data: { id } };
}

export function saveCategory(state: AppState, session: Session, input: { id?: string; categoryName: string; isActive: boolean; displayOrder: number }, deps: MutationDeps): DomainResult<{ id: string }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  if (!input.categoryName.trim()) return fail(state, "validation", "Enter a category name.");
  const nextId = idFactory(deps);
  const existing = input.id ? state.categories.find((item) => item.id === input.id) : null;
  const id = existing?.id ?? nextId();
  const category: Category = { id, categoryName: input.categoryName.trim(), categoryType: "any", isActive: input.isActive, displayOrder: input.displayOrder };
  const categories = existing ? state.categories.map((item) => (item.id === id ? category : item)) : [...state.categories, category];
  const working = audit({ ...state, categories }, nextId, session, deps, existing ? "update" : "create", "assistance_categories", id, ["category_name", "is_active", "display_order"]);
  return { ok: true, state: working, data: { id } };
}

export function updateSettings(state: AppState, session: Session, patch: Partial<AppState["settings"]> & { confirmProduction?: string }, deps: MutationDeps): DomainResult<{ updated: true }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  if (patch.environment === "production" && patch.confirmProduction !== "PRODUCTION") {
    return fail(state, "confirmation_required", "Type PRODUCTION to mark this database as a production environment. Do this only after PA approval.");
  }
  const nextId = idFactory(deps);
  const { confirmProduction: _confirmProduction, ...rest } = patch;
  void _confirmProduction;
  const settings = { ...state.settings, ...rest, updatedAt: deps.nowIso };
  if (settings.smallCellThreshold < 2) return fail(state, "validation", "Small-cell suppression must be at least 2.");
  const working = audit({ ...state, settings }, nextId, session, deps, "update", "app_settings", "settings", Object.keys(rest));
  return { ok: true, state: working, data: { updated: true } };
}

export function resetFictitiousData(state: AppState, session: Session, phrase: string, deps: MutationDeps): DomainResult<{ reset: true }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  if (phrase !== "RESET FICTITIOUS DATA") return fail(state, "confirmation_required", "Type RESET FICTITIOUS DATA to restore the fictitious dataset.");
  if (state.settings.environment === "production" || !state.settings.allowTestReset) {
    return fail(state, "forbidden", "Test data reset is disabled for this environment.");
  }
  const fresh = createSeedState();
  const nextId = idFactory(deps);
  const working = audit(fresh, nextId, session, deps, "reset_test_data", "app_settings", "settings", ["fictitious_dataset"]);
  return { ok: true, state: working, data: { reset: true } };
}

export function buildExport(state: AppState, session: Session, deps: MutationDeps): DomainResult<{ sheets: Sheet[]; recordCount: number }> {
  const denied = gate(state, session, ["administrator"]);
  if (denied) return denied;
  if (!can(session.role, "export")) return fail(state, "forbidden", "You do not have permission to export resident records.");
  const categoryName = (id: string | null) => state.categories.find((item) => item.id === id)?.categoryName ?? "";
  const userName = (id: string | null) => state.users.find((item) => item.id === id)?.displayName ?? "";
  const addressOf = (unitId: string) => {
    const unit = state.units.find((item) => item.id === unitId);
    const block = state.blocks.find((item) => item.id === unit?.blockId);
    return { block: block?.blockNumber ?? "", street: block?.streetName ?? "", unit: unit?.unitNumber ?? "", postal: block?.postalCode ?? "" };
  };
  const referenceOf = (householdId: string | null) => state.households.find((item) => item.id === householdId)?.householdReference ?? "";
  const households = state.households.filter((item) => item.householdStatus !== "rejected");
  const sheets: Sheet[] = [
    {
      name: "Household Master",
      headers: ["household_reference", "block_number", "street_name", "unit_number", "postal_code", "housing_type", "composition", "reported_household_size", "assistance_status", "additional_assistance_status", "race", "contact_name", "contact_number", "status", "last_verified_at"],
      rows: households.map((household) => {
        const address = addressOf(household.residentialUnitId);
        return [household.householdReference, address.block, address.street, address.unit, address.postal, household.housingType ?? "", household.householdComposition ?? "", household.reportedHouseholdSize?.toString() ?? "", household.currentAssistanceStatus ?? "", household.additionalAssistanceStatus ?? "", household.race ?? "", household.primaryContactName ?? "", household.contactNumber ?? "", household.householdStatus, household.lastVerifiedAt ?? ""];
      }),
    },
    {
      name: "Household Members",
      headers: ["household_reference", "relationship", "gender", "age_years", "age_months", "age_certainty", "age_disclosure", "age_reported_at", "resides", "record_status"],
      rows: state.members.filter((member) => households.some((household) => household.id === member.householdId)).map((member) => [referenceOf(member.householdId), member.relationship, member.gender ?? "", member.reportedAgeYears?.toString() ?? "", member.reportedAgeMonths?.toString() ?? "", member.ageCertainty, member.ageDisclosure, member.ageReportedAt ?? "", member.residesInHousehold ? "yes" : "no", member.recordStatus]),
    },
    {
      name: "Outreach History",
      headers: ["household_reference", "block_number", "unit_number", "outreach_type", "visit_date", "visit_time", "door_status", "visit_outcome", "volunteer", "verification_status", "remarks"],
      rows: state.visits.map((visit) => {
        const address = addressOf(visit.residentialUnitId);
        return [referenceOf(visit.householdId), address.block, address.unit, visit.outreachType, visit.visitDate, visit.visitTime, visit.doorStatus, visit.visitOutcome, userName(visit.volunteerId), visit.verificationStatus, visit.remarks];
      }),
    },
    {
      name: "Current Assistance",
      headers: ["household_reference", "category", "description", "provider", "frequency", "start_date", "end_date", "status", "active", "remarks"],
      rows: state.currentAssistance.map((row) => [referenceOf(row.householdId), categoryName(row.assistanceCategoryId), row.description, row.provider, row.frequency ?? "", row.startDate ?? "", row.endDate ?? "", row.status, row.active ? "yes" : "no", row.remarks]),
    },
    {
      name: "Additional Assistance Required",
      headers: ["household_reference", "category", "description", "resident_requested", "urgency", "follow_up_required", "suggested_provider", "status", "remarks"],
      rows: state.needs.map((row) => [referenceOf(row.householdId), categoryName(row.assistanceCategoryId), row.description, row.residentRequested, row.urgency, row.followUpRequired ? "yes" : "no", row.suggestedProvider, row.status, row.remarks]),
    },
    {
      name: "Assistance Rendered",
      headers: ["household_reference", "category", "description", "quantity", "provider", "provided_date", "provided_by", "referral", "outcome", "remarks"],
      rows: state.rendered.map((row) => [referenceOf(row.householdId), categoryName(row.assistanceCategoryId), row.description, row.quantity ?? "", row.provider, row.providedDate, userName(row.providedBy), row.referral, row.outcome, row.remarks]),
    },
    {
      name: "Follow-ups",
      headers: ["household_reference", "description", "priority", "status", "assigned_to", "due_date", "outcome", "created_by"],
      rows: state.followUps.map((row) => [referenceOf(row.householdId), row.description, row.priority, row.status, userName(row.assignedTo), row.dueDate ?? "", row.outcome, userName(row.createdBy)]),
    },
  ];
  const recordCount = sheets.reduce((sum, sheet) => sum + sheet.rows.length, 0);
  const nextId = idFactory(deps);
  const working = audit(state, nextId, session, deps, "export", "export", null, ["record_count"]);
  const exported = {
    ...working,
    audit: working.audit.map((entry, index) => (index === working.audit.length - 1 ? { ...entry, changedFieldNames: ["record_count"], requestReference: `${entry.requestReference}:${recordCount}` } : entry)),
  };
  return { ok: true, state: exported, data: { sheets, recordCount } };
}

export type SearchQuery = {
  blockNumber?: string;
  streetName?: string;
  unitNumber?: string;
  postalCode?: string;
  reference?: string;
  name?: string;
  includeArchived?: boolean;
  page?: number;
  pageSize?: number;
};

export function searchHouseholds(state: AppState, session: Session, query: SearchQuery, today: string): DomainResult<{ items: Household[]; total: number; page: number; pageSize: number }> {
  const denied = gate(state, session, ["coordinator", "administrator"]);
  if (denied) return denied;
  const pageSize = Math.min(50, Math.max(1, query.pageSize ?? 8));
  const page = Math.max(1, query.page ?? 1);
  const items = state.households.filter((household) => {
    if (!canViewHousehold(state, session, household, today)) return false;
    if (!query.includeArchived && (household.householdStatus === "archived" || household.householdStatus === "rejected")) return false;
    const unit = state.units.find((item) => item.id === household.residentialUnitId);
    const block = state.blocks.find((item) => item.id === unit?.blockId);
    if (query.blockNumber && !normalizeBlock(block?.blockNumber ?? "").includes(normalizeBlock(query.blockNumber))) return false;
    if (query.streetName && !normalizeStreet(block?.streetName ?? "").includes(normalizeStreet(query.streetName))) return false;
    if (query.unitNumber && !normalizeUnit(unit?.unitNumber ?? "").includes(normalizeUnit(query.unitNumber))) return false;
    if (query.postalCode && !(block?.postalCode ?? "").includes(query.postalCode.trim())) return false;
    if (query.reference && !household.householdReference.toLowerCase().includes(query.reference.trim().toLowerCase())) return false;
    if (query.name && !(household.primaryContactName ?? "").toLowerCase().includes(query.name.trim().toLowerCase())) return false;
    return true;
  });
  const start = (page - 1) * pageSize;
  return { ok: true, state, data: { items: items.slice(start, start + pageSize), total: items.length, page, pageSize } };
}

export function getHousehold(state: AppState, session: Session, householdId: string, today: string): DomainResult<{ household: Household }> {
  if (session.accountStatus !== "active") return fail(state, "revoked", "This account has been deactivated. Access has been removed.");
  const household = state.households.find((item) => item.id === householdId);
  const allowed = household ? canViewHousehold(state, session, household, today) : false;
  if (!allowed || !household) {
    if (session.role === "administrator" && !household) return fail(state, "not_found", "No household matches that reference.");
    return fail(state, "forbidden", "This household is not available to your account.");
  }
  return { ok: true, state, data: { household } };
}
