export const ROLES = ["volunteer", "coordinator", "administrator"] as const;
export type Role = (typeof ROLES)[number];

export const ACCOUNT_STATUSES = ["pending", "active", "deactivated"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const DOOR_STATUSES = ["open", "closed", "locked_confirmed", "not_observed", "not_applicable"] as const;
export type DoorStatus = (typeof DOOR_STATUSES)[number];

export const VISIT_OUTCOMES = [
  "resident_contacted",
  "no_response",
  "resident_unavailable",
  "resident_declined",
  "requested_another_visit",
  "appears_vacant_unverified",
  "other",
] as const;
export type VisitOutcome = (typeof VISIT_OUTCOMES)[number];

export const OUTREACH_TYPES = ["door_to_door", "event", "profile_registration"] as const;
export type OutreachType = (typeof OUTREACH_TYPES)[number];

export const VERIFICATION_STATUSES = ["pending_review", "verified", "rejected", "not_required"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const HOUSING_TYPES = [
  "hdb_rental",
  "hdb_owned",
  "private",
  "other",
  "unknown",
  "prefer_not_to_disclose",
] as const;
export type HousingType = (typeof HOUSING_TYPES)[number];

export const RACES = ["chinese", "malay", "indian", "eurasian", "other", "mixed", "unknown", "prefer_not_to_disclose"] as const;
export type Race = (typeof RACES)[number];

export const LANGUAGES = ["english", "mandarin", "malay", "tamil", "chinese_dialect", "other", "unknown"] as const;
export type Language = (typeof LANGUAGES)[number];

export const CONTACT_METHODS = [
  "telephone",
  "sms",
  "whatsapp",
  "in_person",
  "no_preference",
  "do_not_contact",
  "unknown",
] as const;
export type ContactMethod = (typeof CONTACT_METHODS)[number];

export const COMPOSITIONS = [
  "elderly_alone",
  "elderly_couple",
  "couple_with_children",
  "single_parent_with_children",
  "multigenerational",
  "individual_alone",
  "other",
  "unknown",
] as const;
export type Composition = (typeof COMPOSITIONS)[number];

export const GENDERS = ["male", "female", "other", "unknown", "prefer_not_to_disclose"] as const;
export type Gender = (typeof GENDERS)[number];

export const AGE_CERTAINTIES = ["exact", "approximate", "unknown"] as const;
export type AgeCertainty = (typeof AGE_CERTAINTIES)[number];

export const AGE_STATUSES = ["known", "approximate", "unknown", "not_applicable", "prefer_not_to_disclose"] as const;
export type AgeStatus = (typeof AGE_STATUSES)[number];

export const RELATIONSHIPS = [
  "husband",
  "wife",
  "child",
  "father",
  "mother",
  "grandfather",
  "grandmother",
  "grandchild",
  "sibling",
  "relative",
  "caregiver",
  "domestic_helper",
  "other",
  "unknown",
] as const;
export type Relationship = (typeof RELATIONSHIPS)[number];

export const ASSISTANCE_OVERVIEWS = ["receiving", "no_current_assistance", "unknown", "prefer_not_to_disclose"] as const;
export type AssistanceOverview = (typeof ASSISTANCE_OVERVIEWS)[number];

export const ADDITIONAL_STATUSES = ["needs_identified", "none_required", "unknown"] as const;
export type AdditionalStatus = (typeof ADDITIONAL_STATUSES)[number];

export const FREQUENCIES = ["one_off", "daily", "weekly", "fortnightly", "monthly", "quarterly", "as_needed", "unknown"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export const PROVIDERS = [
  "social_service_office",
  "family_service_centre",
  "pa_grassroots",
  "community_welfare",
  "charity",
  "religious",
  "healthcare",
  "cdwf",
  "other",
  "unknown",
] as const;
export type Provider = (typeof PROVIDERS)[number];

export const URGENCIES = ["routine", "priority", "urgent"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const RESIDENT_REQUESTED = ["yes", "no", "unknown"] as const;
export type ResidentRequested = (typeof RESIDENT_REQUESTED)[number];

export const FOLLOW_UP_STATUSES = [
  "new",
  "pending_review",
  "assigned",
  "in_progress",
  "referred",
  "awaiting_resident",
  "completed",
  "closed",
  "cancelled",
] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export const PRIORITIES = ["routine", "priority", "urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const CLASSIFICATION_VALUES = ["yes", "no", "unknown", "not_applicable"] as const;
export type ClassificationValue = (typeof CLASSIFICATION_VALUES)[number];

export const CLASSIFICATION_TYPES = ["TT", "HH", "MMB"] as const;
export type ClassificationType = (typeof CLASSIFICATION_TYPES)[number];

export const HOUSEHOLD_STATUSES = ["pending_review", "active", "archived", "rejected"] as const;
export type HouseholdStatus = (typeof HOUSEHOLD_STATUSES)[number];

export const REVIEW_STATUSES = ["pending_review", "verified", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const NOTICE_ACKS = ["acknowledged", "declined", "not_recorded"] as const;
export type NoticeAck = (typeof NOTICE_ACKS)[number];

export const ASSIGNMENT_SCOPES = ["view", "follow_up", "update"] as const;
export type AssignmentScope = (typeof ASSIGNMENT_SCOPES)[number];

export const EVENT_STATUSES = ["scheduled", "completed", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export type Profile = {
  id: string;
  authUserId: string | null;
  displayName: string;
  email: string;
  role: Role;
  accountStatus: AccountStatus;
  createdAt: string;
  updatedAt: string;
};

export type Session = {
  userId: string;
  role: Role;
  displayName: string;
  email: string;
  accountStatus: AccountStatus;
  /** Set for the dedicated test-passcode accounts. Invited accounts omit it. */
  passcodeTestAccount?: boolean;
};

export type Block = {
  id: string;
  blockNumber: string;
  streetName: string;
  postalCode: string | null;
  totalEligibleUnits: number | null;
  createdAt: string;
  updatedAt: string;
};

export type Unit = {
  id: string;
  blockId: string;
  unitNumber: string;
  createdAt: string;
  updatedAt: string;
};

export type Household = {
  id: string;
  householdReference: string;
  residentialUnitId: string;
  primaryContactName: string | null;
  contactNumber: string | null;
  race: Race | null;
  preferredLanguage: Language | null;
  preferredContactMethod: ContactMethod | null;
  housingType: HousingType | null;
  householdComposition: Composition | null;
  reportedHouseholdSize: number | null;
  currentAssistanceStatus: AssistanceOverview | null;
  additionalAssistanceStatus: AdditionalStatus | null;
  householdStatus: HouseholdStatus;
  particularsReportedAt: string | null;
  lastVerifiedAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
};

export type Member = {
  id: string;
  householdId: string;
  relationship: Relationship;
  gender: Gender | null;
  reportedAgeYears: number | null;
  reportedAgeMonths: number | null;
  ageCertainty: AgeCertainty;
  ageDisclosure: "provided" | "unknown" | "prefer_not_to_disclose";
  ageReportedAt: string | null;
  residesInHousehold: boolean;
  recordStatus: "current" | "superseded";
  createdAt: string;
  updatedAt: string;
};

export type Visit = {
  id: string;
  householdId: string | null;
  residentialUnitId: string;
  outreachType: OutreachType;
  eventId: string | null;
  adHocEventName: string | null;
  visitDate: string;
  visitTime: string;
  doorStatus: DoorStatus;
  visitOutcome: VisitOutcome;
  volunteerId: string;
  remarks: string;
  verificationStatus: VerificationStatus;
  needsHouseholdLink: boolean;
  idempotencyKey: string | null;
  createdAt: string;
};

export type Submission = {
  id: string;
  householdId: string | null;
  outreachVisitId: string;
  submittedProfile: ProfileInput;
  submittedBy: string;
  reviewStatus: ReviewStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type OutreachEvent = {
  id: string;
  eventName: string;
  eventDate: string;
  eventLocation: string;
  eventStatus: EventStatus;
  createdBy: string;
  createdAt: string;
};

export type Category = {
  id: string;
  categoryName: string;
  categoryType: "any";
  isActive: boolean;
  displayOrder: number;
};

export type CurrentAssistance = {
  id: string;
  householdId: string;
  assistanceCategoryId: string;
  description: string;
  provider: string;
  frequency: Frequency | null;
  startDate: string | null;
  endDate: string | null;
  status: "receiving" | "unknown" | "prefer_not_to_disclose";
  remarks: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Need = {
  id: string;
  householdId: string;
  outreachVisitId: string | null;
  assistanceCategoryId: string;
  description: string;
  residentRequested: ResidentRequested;
  urgency: Urgency;
  followUpRequired: boolean;
  suggestedProvider: string;
  status: "open" | "closed";
  active: boolean;
  remarks: string;
  createdAt: string;
  updatedAt: string;
};

export type RenderedAssistance = {
  id: string;
  householdId: string;
  outreachVisitId: string | null;
  assistanceCategoryId: string;
  description: string;
  quantity: string | null;
  provider: string;
  providedDate: string;
  providedBy: string;
  referral: string;
  outcome: string;
  remarks: string;
  createdAt: string;
};

export type FollowUp = {
  id: string;
  householdId: string;
  outreachVisitId: string | null;
  assistanceNeedId: string | null;
  description: string;
  assistanceCategoryId: string | null;
  priority: Priority;
  assignedTo: string | null;
  dueDate: string | null;
  status: FollowUpStatus;
  outcome: string;
  completedAt: string | null;
  remarks: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type FollowUpHistory = {
  id: string;
  followUpId: string;
  previousStatus: FollowUpStatus | null;
  newStatus: FollowUpStatus;
  changedBy: string;
  remarks: string;
  createdAt: string;
};

export type Assignment = {
  id: string;
  householdId: string;
  assignedUserId: string;
  assignedBy: string;
  accessScope: AssignmentScope;
  validFrom: string;
  validUntil: string | null;
  assignmentStatus: "active" | "revoked";
};

export type BlockScope = {
  id: string;
  profileId: string;
  blockId: string;
  assignedBy: string;
  createdAt: string;
};

export type Classification = {
  id: string;
  householdId: string;
  classificationType: ClassificationType;
  classificationValue: ClassificationValue;
  recordedBy: string;
  recordedAt: string;
};

export type NoticeRecord = {
  id: string;
  householdId: string;
  outreachVisitId: string | null;
  noticeVersion: string;
  acknowledgementStatus: NoticeAck;
  recordedBy: string;
  recordedAt: string;
};

export type AuditLog = {
  id: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  changedFieldNames: string[];
  timestamp: string;
  requestReference: string;
};

export type Invitation = {
  id: string;
  email: string;
  role: Role;
  invitedBy: string;
  status: "pending" | "accepted" | "revoked" | "expired";
  expiresAt: string;
  createdAt: string;
};

export type IdempotencyRecord = {
  key: string;
  userId: string;
  visitId: string;
  submissionId: string | null;
  householdReference: string | null;
};

export type AuthEvent = {
  id: string;
  userId: string | null;
  email: string;
  eventType: string;
  createdAt: string;
};

export type ClassificationDefinition = {
  label: string;
  description: string;
};

export type Settings = {
  environment: "test" | "production";
  allowTestReset: boolean;
  smallCellThreshold: number;
  ageThresholds: [number, number, number];
  retentionMonths: number;
  archiveAfterMonths: number;
  noticeVersion: string;
  noticeText: string;
  referencePrefix: string;
  requireAdminMfa: boolean;
  allowPasscodeSignIn: boolean;
  raceReportingEnabled: boolean;
  classificationDefinitions: Record<ClassificationType, ClassificationDefinition>;
  priorityLabels: Record<Priority, string>;
  updatedAt: string;
};

export type SpouseInput = {
  ageStatus: AgeStatus;
  ageYears: string;
};

export type ChildInput = {
  gender: Gender | "";
  ageYears: string;
  ageMonths: string;
  ageCertainty: AgeCertainty;
};

export type OtherMemberInput = {
  relationship: Relationship | "";
  gender: Gender | "";
  ageYears: string;
  ageCertainty: AgeCertainty;
  resides: boolean;
};

export type AssistanceRecordInput = {
  categoryId: string;
  description: string;
  provider: string;
  frequency: Frequency | "";
  startDate: string;
  endDate: string;
  status: "receiving" | "unknown" | "prefer_not_to_disclose";
  remarks: string;
};

export type NeedInput = {
  categoryId: string;
  description: string;
  residentRequested: ResidentRequested;
  urgency: Urgency;
  followUpRequired: boolean;
  suggestedProvider: string;
  remarks: string;
};

export type RenderedInput = {
  categoryId: string;
  description: string;
  quantity: string;
  provider: string;
  providedDate: string;
  referral: string;
  outcome: string;
  remarks: string;
};

export type ProfileInput = {
  mode: "door_to_door" | "event" | "profile_registration";
  blockNumber: string;
  streetName: string;
  unitNumber: string;
  postalCode: string;
  visitDate: string;
  visitTime: string;
  doorStatus: DoorStatus;
  visitOutcome: VisitOutcome;
  remarks: string;
  idempotencyKey: string;
  fictitiousConfirmed: boolean;
  eventId: string;
  adHocEventName: string;
  eventLocation: string;
  housingType: HousingType | "";
  contactName: string;
  contactNumber: string;
  race: Race | "";
  preferredLanguage: Language | "";
  preferredContactMethod: ContactMethod | "";
  composition: Composition | "";
  reportedHouseholdSize: string;
  husband: SpouseInput;
  wife: SpouseInput;
  children: ChildInput[];
  others: OtherMemberInput[];
  currentAssistanceStatus: AssistanceOverview | "";
  assistanceRecords: AssistanceRecordInput[];
  additionalAssistanceStatus: AdditionalStatus | "";
  needs: NeedInput[];
  rendered: RenderedInput[];
  classifications: Record<ClassificationType, ClassificationValue | "">;
  followUp: {
    enabled: boolean;
    description: string;
    priority: Priority;
    dueDate: string;
    categoryId: string;
  };
  noticeAcknowledgement: NoticeAck | "";
  householdId: string | null;
};

export type QuickVisitInput = {
  blockNumber: string;
  streetName: string;
  unitNumber: string;
  postalCode: string;
  visitDate: string;
  visitTime: string;
  doorStatus: DoorStatus;
  visitOutcome: VisitOutcome;
  remarks: string;
  idempotencyKey: string;
  fictitiousConfirmed: boolean;
};

export type AppState = {
  users: Profile[];
  blocks: Block[];
  units: Unit[];
  households: Household[];
  members: Member[];
  visits: Visit[];
  submissions: Submission[];
  events: OutreachEvent[];
  categories: Category[];
  currentAssistance: CurrentAssistance[];
  needs: Need[];
  rendered: RenderedAssistance[];
  followUps: FollowUp[];
  followUpHistory: FollowUpHistory[];
  assignments: Assignment[];
  blockScopes: BlockScope[];
  classifications: Classification[];
  notices: NoticeRecord[];
  audit: AuditLog[];
  invitations: Invitation[];
  idempotency: IdempotencyRecord[];
  authEvents: AuthEvent[];
  settings: Settings;
};

export type MutationDeps = {
  ids: string[];
  nowIso: string;
  today: string;
};

export const OPEN_FOLLOW_UP_STATUSES: FollowUpStatus[] = [
  "new",
  "pending_review",
  "assigned",
  "in_progress",
  "referred",
  "awaiting_resident",
];

export const SAFE_HOUSEHOLD_MESSAGE = "This household is not available to your account.";
