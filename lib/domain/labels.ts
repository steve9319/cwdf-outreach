import type {
  AdditionalStatus,
  AgeStatus,
  AssistanceOverview,
  ClassificationValue,
  Composition,
  ContactMethod,
  DoorStatus,
  FollowUpStatus,
  Frequency,
  Gender,
  HousingType,
  Language,
  NoticeAck,
  OutreachType,
  Priority,
  Provider,
  Race,
  Relationship,
  ResidentRequested,
  ReviewStatus,
  Role,
  Urgency,
  VisitOutcome,
} from "@/lib/domain/types";

export const doorStatusLabel: Record<DoorStatus, string> = {
  open: "Open",
  closed: "Closed",
  locked_confirmed: "Locked — confirmed",
  not_observed: "Not observed",
  not_applicable: "Not applicable",
};

export const visitOutcomeLabel: Record<VisitOutcome, string> = {
  resident_contacted: "Resident contacted",
  no_response: "No response",
  resident_unavailable: "Resident unavailable",
  resident_declined: "Resident declined engagement",
  requested_another_visit: "Resident requested another visit",
  appears_vacant_unverified: "Unit appears vacant — unverified",
  other: "Other",
};

export const housingLabel: Record<HousingType, string> = {
  hdb_rental: "HDB rental flat",
  hdb_owned: "HDB owned flat",
  private: "Private residential property",
  other: "Other",
  unknown: "Unknown",
  prefer_not_to_disclose: "Prefer not to disclose",
};

export const raceLabel: Record<Race, string> = {
  chinese: "Chinese",
  malay: "Malay",
  indian: "Indian",
  eurasian: "Eurasian",
  other: "Other",
  mixed: "Mixed",
  unknown: "Unknown",
  prefer_not_to_disclose: "Prefer not to disclose",
};

export const languageLabel: Record<Language, string> = {
  english: "English",
  mandarin: "Mandarin",
  malay: "Malay",
  tamil: "Tamil",
  chinese_dialect: "Chinese dialect",
  other: "Other",
  unknown: "Unknown",
};

export const contactLabel: Record<ContactMethod, string> = {
  telephone: "Telephone",
  sms: "SMS",
  whatsapp: "WhatsApp",
  in_person: "In-person visit",
  no_preference: "No preference",
  do_not_contact: "Do not contact",
  unknown: "Unknown",
};

export const compositionLabel: Record<Composition, string> = {
  elderly_alone: "Elderly person living alone",
  elderly_couple: "Elderly couple",
  couple_with_children: "Couple with children",
  single_parent_with_children: "Single parent with children",
  multigenerational: "Multigenerational household",
  individual_alone: "Individual living alone",
  other: "Other",
  unknown: "Unknown",
};

export const genderLabel: Record<Gender, string> = {
  male: "Male",
  female: "Female",
  other: "Other",
  unknown: "Unknown",
  prefer_not_to_disclose: "Prefer not to disclose",
};

export const genderShort: Record<Gender, string> = {
  male: "M",
  female: "F",
  other: "Other",
  unknown: "Unknown",
  prefer_not_to_disclose: "Undisclosed",
};

export const ageStatusLabel: Record<AgeStatus, string> = {
  known: "Known age",
  approximate: "Approximate age",
  unknown: "Unknown",
  not_applicable: "Not applicable",
  prefer_not_to_disclose: "Prefer not to disclose",
};

export const relationshipLabel: Record<Relationship, string> = {
  husband: "Husband",
  wife: "Wife",
  child: "Child",
  father: "Father",
  mother: "Mother",
  grandfather: "Grandfather",
  grandmother: "Grandmother",
  grandchild: "Grandchild",
  sibling: "Sibling",
  relative: "Relative",
  caregiver: "Caregiver",
  domestic_helper: "Domestic helper",
  other: "Other",
  unknown: "Unknown",
};

export const assistanceOverviewLabel: Record<AssistanceOverview, string> = {
  receiving: "Receiving assistance",
  no_current_assistance: "No current assistance",
  unknown: "Unknown",
  prefer_not_to_disclose: "Prefer not to disclose",
};

export const additionalStatusLabel: Record<AdditionalStatus, string> = {
  needs_identified: "Additional assistance identified",
  none_required: "No additional assistance required",
  unknown: "Unknown",
};

export const frequencyLabel: Record<Frequency, string> = {
  one_off: "One-off",
  daily: "Daily",
  weekly: "Weekly",
  fortnightly: "Fortnightly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  as_needed: "As needed",
  unknown: "Unknown",
};

export const providerLabel: Record<Provider, string> = {
  social_service_office: "Social Service Office",
  family_service_centre: "Family Service Centre",
  pa_grassroots: "PA or grassroots organisation",
  community_welfare: "Community welfare organisation",
  charity: "Charity",
  religious: "Religious organisation",
  healthcare: "Healthcare institution",
  cdwf: "CDWF",
  other: "Other",
  unknown: "Unknown",
};

export const urgencyLabel: Record<Urgency, string> = {
  routine: "Routine",
  priority: "Priority",
  urgent: "Urgent — coordinator review required",
};

export const residentRequestedLabel: Record<ResidentRequested, string> = {
  yes: "Yes",
  no: "No",
  unknown: "Unknown",
};

export const followUpStatusLabel: Record<FollowUpStatus, string> = {
  new: "New",
  pending_review: "Pending review",
  assigned: "Assigned",
  in_progress: "In progress",
  referred: "Referred",
  awaiting_resident: "Awaiting resident response",
  completed: "Completed",
  closed: "Closed",
  cancelled: "Cancelled",
};

export const priorityLabel: Record<Priority, string> = {
  routine: "Routine",
  priority: "Priority",
  urgent: "Urgent",
};

export const classificationValueLabel: Record<ClassificationValue, string> = {
  yes: "Yes",
  no: "No",
  unknown: "Unknown",
  not_applicable: "Not applicable",
};

export const outreachLabel: Record<OutreachType, string> = {
  door_to_door: "Door-to-Door",
  event: "Event Outreach",
  profile_registration: "Household Profile",
};

export const reviewLabel: Record<ReviewStatus, string> = {
  pending_review: "Pending review",
  verified: "Verified",
  rejected: "Rejected",
};

export const noticeLabel: Record<NoticeAck, string> = {
  acknowledged: "Acknowledged",
  declined: "Declined to provide information",
  not_recorded: "Not recorded",
};

export const roleLabel: Record<Role, string> = {
  volunteer: "Volunteer",
  coordinator: "CDWF Coordinator",
  administrator: "PA Administrator",
};

export function agePhrase(years: number | null, months: number | null, certainty: string): string {
  if (years == null && months == null) return certainty === "unknown" ? "Age unknown" : "Age not disclosed";
  if ((years == null || years === 0) && months != null) {
    const prefix = certainty === "approximate" ? "About " : "";
    return `${prefix}${months} months`;
  }
  const prefix = certainty === "approximate" ? "About " : "";
  return `${prefix}${years} years old`;
}
