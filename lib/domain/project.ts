import { canViewHousehold } from "@/lib/domain/access";
import { calculatedHouseholdSize, householdSizeWarning } from "@/lib/domain/household";
import { buildCoverage, buildDemographicReport, buildMetrics, followUpBucket, visibleHouseholdIds, type BlockCoverage, type DemographicReport, type OperationalMetrics } from "@/lib/domain/reports";
import { can } from "@/lib/domain/permissions";
import type {
  AppState,
  AuditLog,
  Category,
  CurrentAssistance,
  FollowUp,
  FollowUpHistory,
  Household,
  Invitation,
  Member,
  Need,
  OutreachEvent,
  Profile,
  ProfileInput,
  RenderedAssistance,
  Session,
  Settings,
  Submission,
  Visit,
} from "@/lib/domain/types";
import { OPEN_FOLLOW_UP_STATUSES } from "@/lib/domain/types";

export type HouseholdDetail = {
  household: Household;
  blockNumber: string;
  streetName: string;
  unitNumber: string;
  postalCode: string | null;
  members: Member[];
  previousMemberCount: number;
  assistance: CurrentAssistance[];
  needs: Need[];
  rendered: RenderedAssistance[];
  visits: Visit[];
  followUps: FollowUp[];
  classifications: { type: string; label: string; value: string }[];
  calculatedSize: number;
  sizeWarning: string | null;
};

export type SubmissionView = {
  id: string;
  reviewStatus: Submission["reviewStatus"];
  createdAt: string;
  submittedBy: string;
  householdId: string | null;
  householdReference: string | null;
  payload: ProfileInput | null;
};

export type FollowUpView = FollowUp & {
  householdReference: string | null;
  address: string | null;
  history: FollowUpHistory[];
  bucket: ReturnType<typeof followUpBucket>;
};

export type AppView = {
  revoked: boolean;
  message: string | null;
  settings: Settings;
  categories: Category[];
  events: OutreachEvent[];
  blocks: AppState["blocks"];
  units: AppState["units"];
  households: HouseholdDetail[];
  myVisits: Visit[];
  submissions: SubmissionView[];
  followUps: FollowUpView[];
  users: Profile[] | null;
  invitations: Invitation[] | null;
  audit: AuditLog[] | null;
  metrics: OperationalMetrics | null;
  coverage: BlockCoverage[] | null;
  demographics: DemographicReport | null;
  pendingReviewCount: number;
};

export function projectView(state: AppState, session: Session, today: string): AppView {
  if (session.accountStatus !== "active") {
    return emptyView(state.settings, "This account has been deactivated. Access has been removed.");
  }
  const user = state.users.find((item) => item.id === session.userId);
  if (!user || user.accountStatus !== "active" || user.role !== session.role) {
    return emptyView(state.settings, "This account has been deactivated. Access has been removed.");
  }
  const visible = visibleHouseholdIds(state, session, today);
  const households = [...visible]
    .map((id) => state.households.find((item) => item.id === id))
    .filter((item): item is Household => Boolean(item))
    .sort((a, b) => a.householdReference.localeCompare(b.householdReference))
    .map((household) => toDetail(state, household));
  const visitVisible = (visit: Visit) => {
    if (visit.volunteerId === session.userId) return true;
    if (visit.householdId && visible.has(visit.householdId)) return true;
    if (session.role === "administrator") return true;
    if (session.role === "coordinator") {
      const unit = state.units.find((item) => item.id === visit.residentialUnitId);
      return Boolean(unit && state.blockScopes.some((scope) => scope.profileId === session.userId && scope.blockId === unit.blockId));
    }
    return false;
  };
  const myVisits = state.visits.filter(visitVisible).map((visit) => {
    const household = visit.householdId ? state.households.find((item) => item.id === visit.householdId) : null;
    const allowed = household ? canViewHousehold(state, session, household, today) : false;
    return allowed || session.role !== "volunteer" ? visit : { ...visit, householdId: visit.volunteerId === session.userId ? null : visit.householdId };
  });
  const submissions = state.submissions
    .filter((submission) => submission.submittedBy === session.userId || (can(session.role, "reviewSubmissions") && (submission.householdId == null || visible.has(submission.householdId))))
    .map((submission) => ({
      id: submission.id,
      reviewStatus: submission.reviewStatus,
      createdAt: submission.createdAt,
      submittedBy: submission.submittedBy,
      householdId: submission.householdId && (visible.has(submission.householdId) || submission.submittedBy === session.userId) ? submission.householdId : null,
      householdReference: state.households.find((item) => item.id === submission.householdId)?.householdReference ?? null,
      payload: submission.submittedBy === session.userId || can(session.role, "reviewSubmissions") ? submission.submittedProfile : null,
    }));
  const followUps = state.followUps
    .filter((item) => visible.has(item.householdId) || item.createdBy === session.userId || item.assignedTo === session.userId)
    .map((item) => {
      const household = state.households.find((householdItem) => householdItem.id === item.householdId);
      const allowed = household ? visible.has(household.id) : false;
      const unit = household ? state.units.find((unitItem) => unitItem.id === household.residentialUnitId) : null;
      const block = unit ? state.blocks.find((blockItem) => blockItem.id === unit.blockId) : null;
      return {
        ...item,
        householdReference: household?.householdReference ?? null,
        address: allowed && block && unit ? `Block ${block.blockNumber} ${block.streetName} #${unit.unitNumber}` : null,
        history: state.followUpHistory.filter((history) => history.followUpId === item.id),
        bucket: followUpBucket(item.status, item.dueDate, today),
      };
    });
  const scopedVisits = new Set(state.visits.filter(visitVisible).map((visit) => visit.id));
  const staff = can(session.role, "viewDashboard");
  const blockIds = session.role === "administrator" ? null : new Set(state.blockScopes.filter((scope) => scope.profileId === session.userId).map((scope) => scope.blockId));
  return {
    revoked: false,
    message: null,
    settings: state.settings,
    categories: state.categories.filter((category) => category.isActive || staff),
    events: state.events,
    blocks: state.blocks,
    units: state.units,
    households,
    myVisits,
    submissions,
    followUps,
    users: can(session.role, "manageUsers") ? state.users : null,
    invitations: can(session.role, "manageUsers") ? state.invitations : null,
    audit: can(session.role, "viewAudit") ? state.audit : null,
    metrics: staff ? buildMetrics(state, visible, scopedVisits, today) : null,
    coverage: staff ? buildCoverage(state, blockIds, today) : null,
    demographics: staff ? buildDemographicReport(state, visible) : null,
    pendingReviewCount: staff ? state.submissions.filter((item) => item.reviewStatus === "pending_review" && (item.householdId == null || visible.has(item.householdId))).length : 0,
  };
}

function toDetail(state: AppState, household: Household): HouseholdDetail {
  const unit = state.units.find((item) => item.id === household.residentialUnitId);
  const block = state.blocks.find((item) => item.id === unit?.blockId);
  const allMembers = state.members.filter((member) => member.householdId === household.id);
  const members = allMembers.filter((member) => member.recordStatus === "current");
  const latestClass = new Map<string, { type: string; label: string; value: string }>();
  for (const item of state.classifications.filter((classification) => classification.householdId === household.id)) {
    const definition = state.settings.classificationDefinitions[item.classificationType];
    latestClass.set(item.classificationType, { type: item.classificationType, label: definition?.label ?? item.classificationType, value: item.classificationValue });
  }
  const calculatedSize = calculatedHouseholdSize(members);
  return {
    household,
    blockNumber: block?.blockNumber ?? "",
    streetName: block?.streetName ?? "",
    unitNumber: unit?.unitNumber ?? "",
    postalCode: block?.postalCode ?? null,
    members,
    previousMemberCount: allMembers.length - members.length,
    assistance: state.currentAssistance.filter((item) => item.householdId === household.id && item.active),
    needs: state.needs.filter((item) => item.householdId === household.id && item.active),
    rendered: state.rendered.filter((item) => item.householdId === household.id),
    visits: state.visits.filter((item) => item.householdId === household.id).sort((a, b) => `${a.visitDate}T${a.visitTime}`.localeCompare(`${b.visitDate}T${b.visitTime}`)),
    followUps: state.followUps.filter((item) => item.householdId === household.id),
    classifications: [...latestClass.values()],
    calculatedSize,
    sizeWarning: householdSizeWarning(household.reportedHouseholdSize, calculatedSize),
  };
}

function emptyView(settings: Settings, message: string): AppView {
  return {
    revoked: true,
    message,
    settings,
    categories: [],
    events: [],
    blocks: [],
    units: [],
    households: [],
    myVisits: [],
    submissions: [],
    followUps: [],
    users: null,
    invitations: null,
    audit: null,
    metrics: null,
    coverage: null,
    demographics: null,
    pendingReviewCount: 0,
  };
}

export function openFollowUpCount(view: AppView): number {
  return view.followUps.filter((item) => OPEN_FOLLOW_UP_STATUSES.includes(item.status)).length;
}
