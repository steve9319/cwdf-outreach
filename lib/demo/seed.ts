import { householdId, IDS } from "@/lib/demo/ids";
import type {
  AppState,
  Assignment,
  Block,
  Category,
  Classification,
  CurrentAssistance,
  FollowUp,
  FollowUpHistory,
  Household,
  Member,
  Need,
  NoticeRecord,
  OutreachEvent,
  Profile,
  ProfileInput,
  RenderedAssistance,
  Settings,
  Unit,
  Visit,
} from "@/lib/domain/types";

const AT = "2026-11-15T02:00:00.000Z";
const DAY = "2026-11-15";

const CATEGORY_NAMES = [
  "ComCare financial assistance",
  "Other financial assistance",
  "Food rations",
  "Food vouchers",
  "Meals-on-Wheels",
  "Medical and healthcare assistance",
  "Medical subsidies",
  "Mobility assistance",
  "Home care",
  "Caregiver support",
  "Befriending services",
  "Housing assistance",
  "Education assistance",
  "Employment assistance",
  "Utility assistance",
  "Food and daily necessities",
  "Home maintenance",
  "Social isolation and befriending",
  "Digital literacy",
  "Government assistance scheme referral",
  "Other",
] as const;

export function categoryId(name: (typeof CATEGORY_NAMES)[number]): string {
  return `00000000-0000-4000-8000-${String(500 + CATEGORY_NAMES.indexOf(name)).padStart(12, "0")}`;
}

type MemberSpec = {
  relationship: Member["relationship"];
  gender?: Member["gender"];
  years?: number | null;
  months?: number | null;
  certainty?: Member["ageCertainty"];
  disclosure?: Member["ageDisclosure"];
  resides?: boolean;
};

type HouseholdSpec = {
  n: number;
  blockId: string;
  unit: string;
  name?: string | null;
  phone?: string | null;
  race?: Household["race"];
  language?: Household["preferredLanguage"];
  contact?: Household["preferredContactMethod"];
  housing?: Household["housingType"];
  composition?: Household["householdComposition"];
  reported?: number | null;
  assistanceStatus?: Household["currentAssistanceStatus"];
  additionalStatus?: Household["additionalAssistanceStatus"];
  status?: Household["householdStatus"];
  verified?: boolean;
  createdBy: string;
  members?: MemberSpec[];
  assistance?: { category: (typeof CATEGORY_NAMES)[number]; description: string; provider: string; frequency?: CurrentAssistance["frequency"] }[];
  needs?: { category: (typeof CATEGORY_NAMES)[number]; description: string; urgency: Need["urgency"]; requested?: Need["residentRequested"] }[];
  rendered?: { category: (typeof CATEGORY_NAMES)[number]; description: string; quantity?: string; date: string; by: string }[];
  visits?: { date: string; time: string; door: Visit["doorStatus"]; outcome: Visit["visitOutcome"]; by: string; remarks?: string; eventId?: string }[];
  classes?: Partial<Record<Classification["classificationType"], Classification["classificationValue"]>>;
  notice?: NoticeRecord["acknowledgementStatus"];
};

const NOTICE = "CDWF Outreach collects household information so authorised volunteers and staff can understand household needs, coordinate follow-up, and plan community welfare programmes. Providing information is voluntary. You may answer Unknown or Prefer not to disclose. The record may include household composition, ages, assistance received, and assistance needed. It does not ask for NRIC numbers or full dates of birth. Access is limited to authorised accounts. This test system is not approved for real resident information. During testing, enter fictitious information only.";

function settings(): Settings {
  return {
    environment: "test",
    allowTestReset: true,
    smallCellThreshold: 5,
    ageThresholds: [60, 65, 80],
    retentionMonths: 36,
    archiveAfterMonths: 24,
    noticeVersion: "test-2026-12",
    noticeText: NOTICE,
    referencePrefix: "DEMO",
    requireAdminMfa: true,
    allowPasscodeSignIn: true,
    raceReportingEnabled: false,
    classificationDefinitions: {
      TT: { label: "TT", description: "Definition to be confirmed by CDWF. Do not assume a meaning, and do not treat TT, HH, and MMB as mutually exclusive." },
      HH: { label: "HH", description: "Definition to be confirmed by CDWF. Do not assume a meaning, and do not treat TT, HH, and MMB as mutually exclusive." },
      MMB: { label: "MMB", description: "Definition to be confirmed by CDWF. Do not assume a meaning, and do not treat TT, HH, and MMB as mutually exclusive." },
    },
    priorityLabels: { routine: "Routine", priority: "Priority", urgent: "Urgent" },
    updatedAt: AT,
  };
}

function baseProfile(over: Partial<ProfileInput> = {}): ProfileInput {
  return {
    mode: "event",
    blockNumber: "410",
    streetName: "Evaluation Lane",
    unitNumber: "05-05",
    postalCode: "999410",
    visitDate: "2026-12-05",
    visitTime: "11:00",
    doorStatus: "not_applicable",
    visitOutcome: "resident_contacted",
    remarks: "Fictitious event conversation.",
    idempotencyKey: "seed-submission-032",
    fictitiousConfirmed: true,
    eventId: IDS.eventParty,
    adHocEventName: "",
    eventLocation: "Fictitious Crescent void deck",
    housingType: "unknown",
    contactName: "",
    contactNumber: "",
    race: "unknown",
    preferredLanguage: "unknown",
    preferredContactMethod: "unknown",
    composition: "unknown",
    reportedHouseholdSize: "",
    husband: { ageStatus: "unknown", ageYears: "" },
    wife: { ageStatus: "not_applicable", ageYears: "" },
    children: [],
    others: [],
    currentAssistanceStatus: "unknown",
    assistanceRecords: [],
    additionalAssistanceStatus: "unknown",
    needs: [],
    rendered: [],
    classifications: { TT: "unknown", HH: "unknown", MMB: "unknown" },
    followUp: { enabled: false, description: "", priority: "routine", dueDate: "", categoryId: "" },
    noticeAcknowledgement: "not_recorded",
    householdId: householdId(32),
    ...over,
  };
}

export function createSeedState(): AppState {
  const users: Profile[] = [
    user(IDS.admin, "Alicia Admin", "demo-admin@example.test", "administrator"),
    user(IDS.coordinator, "Calvin Coordinator", "demo-coordinator@example.test", "coordinator"),
    user(IDS.vera, "Vera Volunteer", "demo-volunteer@example.test", "volunteer"),
    user(IDS.victor, "Victor Volunteer", "demo-volunteer-2@example.test", "volunteer"),
    user(IDS.revoked, "Rita Revoked", "demo-revoked@example.test", "volunteer", "deactivated"),
  ];
  const blocks: Block[] = [
    block(IDS.block101, "101", "Fictitious Crescent", "999101", 12),
    block(IDS.block102, "102", "Fictitious Crescent", "999102", 10),
    block(IDS.block215, "215", "Sample Avenue", "999215", 8),
    block(IDS.block88, "88", "Demo Road", "999088", null),
    block(IDS.block410, "410", "Evaluation Lane", "999410", 6),
  ];
  const events: OutreachEvent[] = [
    { id: IDS.eventParty, eventName: "Fictitious Block Party", eventDate: "2026-12-05", eventLocation: "Fictitious Crescent void deck", eventStatus: "completed", createdBy: IDS.admin, createdAt: AT },
    { id: IDS.eventHealth, eventName: "Demo Health Screening", eventDate: "2026-12-20", eventLocation: "Sample Avenue pavilion", eventStatus: "scheduled", createdBy: IDS.admin, createdAt: AT },
    { id: IDS.eventSeniors, eventName: "Evaluation Seniors Morning", eventDate: "2026-11-28", eventLocation: "Demo Road fictitious pavilion", eventStatus: "completed", createdBy: IDS.coordinator, createdAt: AT },
  ];
  const categories: Category[] = CATEGORY_NAMES.map((categoryName, index) => ({
    id: categoryId(categoryName),
    categoryName,
    categoryType: "any",
    isActive: true,
    displayOrder: index + 1,
  }));
  const units: Unit[] = [{ id: unitId(1), blockId: IDS.block101, unitNumber: "01-01", createdAt: AT, updatedAt: AT }];
  const households: Household[] = [];
  const members: Member[] = [];
  const visits: Visit[] = [];
  const assistance: CurrentAssistance[] = [];
  const needs: Need[] = [];
  const rendered: RenderedAssistance[] = [];
  const followUps: FollowUp[] = [];
  const followUpHistory: FollowUpHistory[] = [];
  const classifications: Classification[] = [];
  const notices: NoticeRecord[] = [];
  let unitCounter = 2;
  let row = 800;

  const addUnit = (blockId: string, unitNumber: string) => {
    const found = units.find((item) => item.blockId === blockId && item.unitNumber === unitNumber);
    if (found) return found;
    const created = { id: unitId(unitCounter), blockId, unitNumber, createdAt: AT, updatedAt: AT };
    unitCounter += 1;
    units.push(created);
    return created;
  };

  const addHousehold = (spec: HouseholdSpec) => {
    const unit = addUnit(spec.blockId, spec.unit);
    const id = householdId(spec.n);
    households.push({
      id,
      householdReference: `DEMO-${String(spec.n).padStart(3, "0")}`,
      residentialUnitId: unit.id,
      primaryContactName: spec.name ?? null,
      contactNumber: spec.phone ?? null,
      race: spec.race ?? null,
      preferredLanguage: spec.language ?? null,
      preferredContactMethod: spec.contact ?? null,
      housingType: spec.housing ?? null,
      householdComposition: spec.composition ?? null,
      reportedHouseholdSize: spec.reported ?? null,
      currentAssistanceStatus: spec.assistanceStatus ?? null,
      additionalAssistanceStatus: spec.additionalStatus ?? null,
      householdStatus: spec.status ?? "active",
      particularsReportedAt: DAY,
      lastVerifiedAt: spec.verified === false ? null : AT,
      createdBy: spec.createdBy,
      createdAt: AT,
      updatedAt: AT,
      archivedAt: spec.status === "archived" ? AT : null,
    });
    for (const member of spec.members ?? []) {
      const years = member.years ?? null;
      members.push({
        id: rowId(row),
        householdId: id,
        relationship: member.relationship,
        gender: member.gender ?? null,
        reportedAgeYears: years,
        reportedAgeMonths: member.months ?? null,
        ageCertainty: member.certainty ?? (years == null ? "unknown" : "exact"),
        ageDisclosure: member.disclosure ?? (years == null ? "unknown" : "provided"),
        ageReportedAt: years == null && member.months == null ? null : DAY,
        residesInHousehold: member.resides ?? true,
        recordStatus: "current",
        createdAt: AT,
        updatedAt: AT,
      });
      row += 1;
    }
    for (const item of spec.assistance ?? []) {
      assistance.push({
        id: rowId(row),
        householdId: id,
        assistanceCategoryId: categoryId(item.category),
        description: item.description,
        provider: item.provider,
        frequency: item.frequency ?? "monthly",
        startDate: "2026-01-01",
        endDate: null,
        status: "receiving",
        remarks: "",
        active: true,
        createdAt: AT,
        updatedAt: AT,
      });
      row += 1;
    }
    for (const item of spec.needs ?? []) {
      needs.push({
        id: rowId(row),
        householdId: id,
        outreachVisitId: null,
        assistanceCategoryId: categoryId(item.category),
        description: item.description,
        residentRequested: item.requested ?? "yes",
        urgency: item.urgency,
        followUpRequired: item.urgency !== "routine",
        suggestedProvider: "",
        status: "open",
        active: true,
        remarks: "",
        createdAt: AT,
        updatedAt: AT,
      });
      row += 1;
    }
    for (const item of spec.rendered ?? []) {
      rendered.push({
        id: rowId(row),
        householdId: id,
        outreachVisitId: null,
        assistanceCategoryId: categoryId(item.category),
        description: item.description,
        quantity: item.quantity ?? null,
        provider: "CDWF",
        providedDate: item.date,
        providedBy: item.by,
        referral: "",
        outcome: "Delivered",
        remarks: "",
        createdAt: AT,
      });
      row += 1;
    }
    for (const item of spec.visits ?? []) {
      visits.push({
        id: rowId(row),
        householdId: id,
        residentialUnitId: unit.id,
        outreachType: item.eventId ? "event" : "door_to_door",
        eventId: item.eventId ?? null,
        adHocEventName: null,
        visitDate: item.date,
        visitTime: item.time,
        doorStatus: item.door,
        visitOutcome: item.outcome,
        volunteerId: item.by,
        remarks: item.remarks ?? "",
        verificationStatus: "verified",
        needsHouseholdLink: false,
        idempotencyKey: null,
        createdAt: AT,
      });
      row += 1;
    }
    for (const [type, value] of Object.entries(spec.classes ?? {})) {
      if (!value) continue;
      classifications.push({
        id: rowId(row),
        householdId: id,
        classificationType: type as Classification["classificationType"],
        classificationValue: value,
        recordedBy: IDS.coordinator,
        recordedAt: AT,
      });
      row += 1;
    }
    if (spec.notice) {
      notices.push({ id: rowId(row), householdId: id, outreachVisitId: null, noticeVersion: "test-2026-12", acknowledgementStatus: spec.notice, recordedBy: spec.createdBy, recordedAt: AT });
      row += 1;
    }
    return id;
  };

  const visit = (date: string, time: string, door: Visit["doorStatus"], outcome: Visit["visitOutcome"], by: string, remarks = ""): HouseholdSpec["visits"] => [{ date, time, door, outcome, by, remarks }];

  addHousehold({
    n: 1, blockId: IDS.block101, unit: "02-15", name: "Mdm Demo Tan", phone: "61110001", race: "chinese", language: "mandarin", contact: "whatsapp", housing: "hdb_rental", composition: "elderly_alone", reported: 1, assistanceStatus: "receiving", additionalStatus: "needs_identified", createdBy: IDS.vera,
    members: [{ relationship: "other", gender: "female", years: 82 }],
    assistance: [{ category: "Food rations", description: "Monthly food assistance", provider: "Social Service Office" }],
    needs: [{ category: "Mobility assistance", description: "Walking frame requested", urgency: "urgent" }],
    rendered: [{ category: "Food rations", description: "Food hamper", quantity: "1", date: "2026-12-01", by: IDS.vera }],
    visits: visit("2026-12-10", "15:05", "open", "resident_contacted", IDS.vera, "Fictitious resident was willing to talk."),
    classes: { TT: "yes", HH: "unknown", MMB: "no" },
    notice: "acknowledged",
  });
  addHousehold({
    n: 2, blockId: IDS.block215, unit: "03-08", name: "Mr Sample Lim", phone: "61110002", race: "chinese", language: "english", contact: "telephone", housing: "hdb_owned", composition: "elderly_couple", reported: 2, assistanceStatus: "no_current_assistance", additionalStatus: "none_required", createdBy: IDS.admin,
    members: [{ relationship: "husband", gender: "male", years: 78 }, { relationship: "wife", gender: "female", years: 75 }],
    visits: visit("2026-12-02", "10:15", "open", "resident_contacted", IDS.admin),
    notice: "acknowledged",
  });
  addHousehold({
    n: 3, blockId: IDS.block101, unit: "05-22", name: "Mdm Fictitious Ong", race: "chinese", language: "english", contact: "in_person", housing: "hdb_owned", composition: "multigenerational", reported: 4, assistanceStatus: "unknown", additionalStatus: "unknown", createdBy: IDS.coordinator,
    members: [
      { relationship: "husband", gender: "male", years: 70 },
      { relationship: "wife", gender: "female", years: 68 },
      { relationship: "child", gender: "male", years: 35 },
      { relationship: "child", gender: "female", years: 32 },
    ],
    visits: visit("2026-11-20", "16:00", "open", "resident_contacted", IDS.coordinator),
  });
  addHousehold({
    n: 4, blockId: IDS.block102, unit: "04-06", name: "Mr Example Koh", phone: "61110004", race: "chinese", language: "english", contact: "sms", housing: "hdb_owned", composition: "couple_with_children", reported: 5, assistanceStatus: "receiving", additionalStatus: "none_required", createdBy: IDS.vera,
    members: [
      { relationship: "husband", gender: "male", years: 38 },
      { relationship: "wife", gender: "female", years: 36 },
      { relationship: "child", gender: "male", years: 7 },
      { relationship: "child", gender: "female", years: 6 },
      { relationship: "child", gender: "female", years: 0, months: 8 },
    ],
    assistance: [{ category: "Education assistance", description: "School supplies support", provider: "Family Service Centre", frequency: "quarterly" }],
    visits: visit("2026-12-08", "11:40", "open", "resident_contacted", IDS.vera),
    notice: "acknowledged",
  });
  addHousehold({
    n: 5, blockId: IDS.block102, unit: "06-01", name: "Mdm Demo Rahman", race: "malay", language: "malay", contact: "whatsapp", housing: "hdb_owned", composition: "multigenerational", reported: 5, assistanceStatus: "receiving", additionalStatus: "needs_identified", createdBy: IDS.coordinator,
    members: [
      { relationship: "grandfather", gender: "male", years: 80 },
      { relationship: "grandmother", gender: "female", years: 78 },
      { relationship: "mother", gender: "female", years: 45 },
      { relationship: "child", gender: "male", years: 10 },
      { relationship: "child", gender: "female", years: 4 },
    ],
    assistance: [{ category: "Meals-on-Wheels", description: "Weekday lunch for older adults", provider: "Community welfare organisation", frequency: "daily" }],
    needs: [{ category: "Caregiver support", description: "Respite for the caregiver", urgency: "priority" }],
    visits: visit("2026-12-03", "09:20", "open", "resident_contacted", IDS.coordinator),
  });
  addHousehold({
    n: 6, blockId: IDS.block101, unit: "03-11", name: "Mr Fictitious Singh", phone: "61110006", race: "indian", language: "tamil", contact: "telephone", housing: "hdb_rental", composition: "elderly_alone", reported: 1, assistanceStatus: "receiving", additionalStatus: "needs_identified", createdBy: IDS.victor,
    members: [{ relationship: "other", gender: "male", years: 76 }],
    assistance: [
      { category: "ComCare financial assistance", description: "Monthly financial assistance", provider: "Social Service Office" },
      { category: "Food vouchers", description: "Supermarket vouchers", provider: "Family Service Centre" },
      { category: "Befriending services", description: "Weekly befriending visit", provider: "Community welfare organisation", frequency: "weekly" },
      { category: "Medical and healthcare assistance", description: "Clinic follow-up transport", provider: "Healthcare institution", frequency: "as_needed" },
    ],
    needs: [{ category: "Home care", description: "Help with housework", urgency: "priority" }],
    visits: visit("2026-12-04", "14:10", "open", "resident_contacted", IDS.victor),
    classes: { TT: "no", HH: "yes", MMB: "unknown" },
  });
  addHousehold({
    n: 7, blockId: IDS.block101, unit: "07-10", name: "Mdm Sample Teo", race: "chinese", language: "mandarin", contact: "in_person", housing: "hdb_rental", composition: "individual_alone", reported: 1, assistanceStatus: "no_current_assistance", additionalStatus: "needs_identified", createdBy: IDS.vera,
    members: [{ relationship: "other", gender: "female", years: 69 }],
    needs: [{ category: "Other financial assistance", description: "Short-term financial help requested", urgency: "urgent" }],
    visits: visit("2026-12-06", "13:00", "open", "resident_contacted", IDS.vera, "Asked for a coordinator to call."),
    notice: "acknowledged",
  });
  addHousehold({
    n: 11, blockId: IDS.block101, unit: "06-12", name: null, composition: "unknown", assistanceStatus: "unknown", additionalStatus: "unknown", createdBy: IDS.vera, verified: false, status: "active",
    visits: visit("2026-12-07", "18:05", "open", "resident_unavailable", IDS.vera, "Only a short conversation. Many fields left unknown."),
    notice: "not_recorded",
  });
  addHousehold({
    n: 12, blockId: IDS.block102, unit: "08-08", name: null, race: "prefer_not_to_disclose", housing: "prefer_not_to_disclose", contact: "do_not_contact", composition: "individual_alone", reported: 1, assistanceStatus: "prefer_not_to_disclose", additionalStatus: "unknown", createdBy: IDS.coordinator,
    members: [{ relationship: "other", gender: "prefer_not_to_disclose", years: null, disclosure: "prefer_not_to_disclose", certainty: "unknown" }],
    visits: visit("2026-11-18", "17:30", "open", "resident_contacted", IDS.coordinator, "Resident preferred not to disclose several fields."),
    notice: "declined",
  });
  addHousehold({
    n: 13, blockId: IDS.block101, unit: "09-01", name: "Mr History Goh", race: "chinese", language: "english", contact: "telephone", housing: "hdb_owned", composition: "elderly_couple", reported: 2, assistanceStatus: "receiving", additionalStatus: "none_required", createdBy: IDS.victor,
    members: [{ relationship: "husband", gender: "male", years: 74 }, { relationship: "wife", gender: "female", years: 71 }],
    assistance: [{ category: "Utility assistance", description: "Utility voucher", provider: "Social Service Office", frequency: "one_off" }],
    visits: [
      { date: "2026-11-01", time: "10:00", door: "closed", outcome: "no_response", by: IDS.victor, remarks: "First visit. Door closed. No response. Not recorded as locked." },
      { date: "2026-11-15", time: "10:30", door: "open", outcome: "requested_another_visit", by: IDS.victor, remarks: "Asked for another weekday visit." },
      { date: "2026-12-02", time: "11:00", door: "open", outcome: "resident_contacted", by: IDS.victor, remarks: "Profile confirmed. Earlier visits remain on the record." },
    ],
  });
  addHousehold({
    n: 14, blockId: IDS.block102, unit: "03-03", name: "Mdm Follow Up Chan", race: "chinese", language: "mandarin", contact: "whatsapp", housing: "hdb_owned", composition: "elderly_alone", reported: 1, assistanceStatus: "receiving", additionalStatus: "needs_identified", createdBy: IDS.vera,
    members: [{ relationship: "other", gender: "female", years: 81 }],
    assistance: [{ category: "Befriending services", description: "Fortnightly call", provider: "PA or grassroots organisation", frequency: "fortnightly" }],
    needs: [{ category: "Home maintenance", description: "Loose bathroom grab bar", urgency: "priority" }],
    visits: visit("2026-12-01", "09:45", "open", "resident_contacted", IDS.vera),
  });
  addHousehold({
    n: 15, blockId: IDS.block215, unit: "01-02", name: "Ms Demo Siti", race: "malay", language: "malay", contact: "whatsapp", housing: "hdb_rental", composition: "single_parent_with_children", reported: 3, assistanceStatus: "receiving", additionalStatus: "needs_identified", createdBy: IDS.admin,
    members: [
      { relationship: "mother", gender: "female", years: 34 },
      { relationship: "child", gender: "male", years: 8 },
      { relationship: "child", gender: "female", years: 5 },
    ],
    assistance: [{ category: "ComCare financial assistance", description: "Financial assistance", provider: "Social Service Office" }],
    needs: [{ category: "Food and daily necessities", description: "Milk powder and rice", urgency: "priority" }],
    visits: visit("2026-11-25", "15:15", "open", "resident_contacted", IDS.admin),
  });
  addHousehold({
    n: 16, blockId: IDS.block88, unit: "02-02", name: "Mr No Aid Poh", race: "chinese", composition: "individual_alone", reported: 1, assistanceStatus: "no_current_assistance", additionalStatus: "none_required", createdBy: IDS.coordinator,
    members: [{ relationship: "other", gender: "male", years: 54 }],
    visits: visit("2026-11-22", "12:00", "open", "resident_contacted", IDS.coordinator, "Explicitly reported no current assistance."),
  });
  addHousehold({
    n: 17, blockId: IDS.block88, unit: "02-03", name: "Mdm Unknown Aid", race: "unknown", composition: "elderly_alone", reported: 1, assistanceStatus: "unknown", additionalStatus: "unknown", createdBy: IDS.coordinator,
    members: [{ relationship: "other", gender: "female", years: 83 }],
    visits: visit("2026-11-22", "12:20", "open", "resident_contacted", IDS.coordinator, "Assistance status is unknown and must not be treated as no assistance."),
  });
  addHousehold({
    n: 18, blockId: IDS.block101, unit: "10-04", name: null, composition: "unknown", assistanceStatus: "unknown", additionalStatus: "unknown", createdBy: IDS.victor,
    visits: visit("2026-12-09", "19:10", "open", "resident_declined", IDS.victor, "Resident declined further engagement."),
    notice: "declined",
  });
  addHousehold({
    n: 20, blockId: IDS.block102, unit: "01-04", name: "Previous Occupant Demo", composition: "elderly_couple", reported: 2, status: "archived", assistanceStatus: "unknown", additionalStatus: "unknown", createdBy: IDS.admin,
    members: [{ relationship: "husband", gender: "male", years: 77 }, { relationship: "wife", gender: "female", years: 74 }],
    visits: visit("2025-06-01", "10:00", "open", "resident_contacted", IDS.admin, "Earlier occupancy. Archived when the household moved."),
  });
  addHousehold({
    n: 21, blockId: IDS.block102, unit: "01-04", name: "New Occupant Example", race: "indian", composition: "couple_with_children", reported: 3, assistanceStatus: "no_current_assistance", additionalStatus: "none_required", createdBy: IDS.coordinator,
    members: [
      { relationship: "husband", gender: "male", years: 41 },
      { relationship: "wife", gender: "female", years: 39 },
      { relationship: "child", gender: "male", years: 9 },
    ],
    visits: visit("2026-10-12", "16:40", "open", "resident_contacted", IDS.coordinator, "New household at the same unit. Not merged with the archived occupancy."),
  });
  addHousehold({
    n: 22, blockId: IDS.block101, unit: "2-15", name: "Mr Possible Duplicate", composition: "unknown", assistanceStatus: "unknown", additionalStatus: "unknown", createdBy: IDS.victor, verified: false,
    visits: visit("2026-12-09", "20:00", "not_observed", "no_response", IDS.victor, "Unit captured without a leading zero. Possible duplicate of 02-15."),
  });
  addHousehold({
    n: 23, blockId: IDS.block410, unit: "02-02", name: "Mdm Helper Household", race: "chinese", composition: "multigenerational", reported: 4, assistanceStatus: "receiving", additionalStatus: "needs_identified", createdBy: IDS.admin,
    members: [
      { relationship: "grandmother", gender: "female", years: 86 },
      { relationship: "mother", gender: "female", years: 50 },
      { relationship: "caregiver", gender: "female", years: 46 },
      { relationship: "domestic_helper", gender: "female", years: 33 },
    ],
    assistance: [{ category: "Home care", description: "Home nursing visit", provider: "Healthcare institution", frequency: "weekly" }],
    needs: [{ category: "Caregiver support", description: "Caregiver training", urgency: "routine" }],
    visits: visit("2026-11-30", "14:00", "open", "resident_contacted", IDS.admin),
  });
  addHousehold({
    n: 24, blockId: IDS.block410, unit: "03-01", name: "Ms Infant Example", race: "malay", composition: "single_parent_with_children", reported: 2, assistanceStatus: "receiving", additionalStatus: "needs_identified", createdBy: IDS.vera,
    members: [
      { relationship: "mother", gender: "female", years: 29 },
      { relationship: "child", gender: "male", years: 0, months: 8 },
    ],
    assistance: [{ category: "Food and daily necessities", description: "Infant supplies", provider: "Charity", frequency: "monthly" }],
    needs: [{ category: "Government assistance scheme referral", description: "Ask coordinator about infant support schemes", urgency: "routine" }],
    visits: visit("2026-12-05", "10:10", "not_applicable", "resident_contacted", IDS.vera, "", ),
  });
  addHousehold({
    n: 25, blockId: IDS.block215, unit: "04-04", name: "Mr Five Children", race: "indian", composition: "couple_with_children", reported: 7, assistanceStatus: "receiving", additionalStatus: "needs_identified", createdBy: IDS.admin,
    members: [
      { relationship: "husband", gender: "male", years: 42 },
      { relationship: "wife", gender: "female", years: 40 },
      { relationship: "child", gender: "male", years: 12 },
      { relationship: "child", gender: "female", years: 9 },
      { relationship: "child", gender: "male", years: 7 },
      { relationship: "child", gender: "female", years: 4 },
      { relationship: "child", gender: "male", years: 2 },
    ],
    assistance: [{ category: "Education assistance", description: "School pocket money", provider: "Family Service Centre" }],
    needs: [{ category: "Education assistance", description: "Extra school shoes", urgency: "routine" }],
    visits: visit("2026-11-27", "18:20", "open", "resident_contacted", IDS.admin),
  });
  addHousehold({
    n: 26, blockId: IDS.block215, unit: "05-05", name: "Mdm Do Not Contact", contact: "do_not_contact", composition: "elderly_alone", reported: 1, assistanceStatus: "unknown", additionalStatus: "none_required", createdBy: IDS.coordinator,
    members: [{ relationship: "other", gender: "female", years: 72 }],
    visits: visit("2026-11-19", "09:00", "open", "resident_contacted", IDS.coordinator, "Preferred contact method is do not contact."),
    notice: "acknowledged",
  });
  addHousehold({
    n: 27, blockId: IDS.block88, unit: "05-01", name: "Mr Event Booth", race: "eurasian", composition: "individual_alone", reported: 1, assistanceStatus: "no_current_assistance", additionalStatus: "needs_identified", createdBy: IDS.vera,
    members: [{ relationship: "other", gender: "male", years: 67 }],
    needs: [{ category: "Digital literacy", description: "Help setting up Singpass on a phone", urgency: "routine" }],
    visits: [{ date: "2026-12-05", time: "11:30", door: "not_applicable", outcome: "resident_contacted", by: IDS.vera, remarks: "Captured at the fictitious block party.", eventId: IDS.eventParty }],
  });
  addHousehold({
    n: 28, blockId: IDS.block410, unit: "04-02", name: "Mdm Rendered Twice", composition: "elderly_couple", reported: 2, assistanceStatus: "receiving", additionalStatus: "none_required", createdBy: IDS.coordinator,
    members: [{ relationship: "husband", gender: "male", years: 73 }, { relationship: "wife", gender: "female", years: 70 }],
    rendered: [
      { category: "Food rations", description: "Rice pack", quantity: "2", date: "2026-10-01", by: IDS.coordinator },
      { category: "Mobility assistance", description: "Loaned walking stick", quantity: "1", date: "2026-11-12", by: IDS.vera },
    ],
    visits: visit("2026-11-12", "15:40", "open", "resident_contacted", IDS.vera),
  });
  addHousehold({
    n: 29, blockId: IDS.block88, unit: "06-06", name: "Mr Closed Case", composition: "individual_alone", reported: 1, assistanceStatus: "no_current_assistance", additionalStatus: "none_required", createdBy: IDS.coordinator,
    members: [{ relationship: "other", gender: "male", years: 48 }],
    visits: visit("2026-10-20", "13:10", "open", "resident_contacted", IDS.coordinator),
  });
  addHousehold({
    n: 30, blockId: IDS.block102, unit: "09-09", name: "Mx Mixed Household", race: "mixed", language: "english", composition: "couple_with_children", reported: 3, assistanceStatus: "unknown", additionalStatus: "unknown", createdBy: IDS.admin,
    members: [
      { relationship: "husband", gender: "male", years: 37 },
      { relationship: "wife", gender: "female", years: 36 },
      { relationship: "child", gender: "other", years: 3 },
    ],
    visits: visit("2026-11-29", "16:16", "open", "resident_contacted", IDS.admin),
    notice: "acknowledged",
  });
  addHousehold({
    n: 31, blockId: IDS.block215, unit: "06-06", name: "Mdm Size Mismatch", composition: "couple_with_children", reported: 3, assistanceStatus: "unknown", additionalStatus: "unknown", createdBy: IDS.coordinator,
    members: [
      { relationship: "husband", gender: "male", years: 44 },
      { relationship: "wife", gender: "female", years: 42 },
      { relationship: "child", gender: "male", years: 11 },
      { relationship: "child", gender: "female", years: 8 },
    ],
    visits: visit("2026-12-02", "17:05", "open", "resident_contacted", IDS.coordinator, "Reported size does not match the member count."),
  });
  addHousehold({
    n: 8, blockId: IDS.block102, unit: "10-01", name: "Mr Closed Door", composition: "elderly_alone", reported: 1, assistanceStatus: "unknown", additionalStatus: "unknown", createdBy: IDS.coordinator,
    members: [{ relationship: "other", gender: "male", years: 66 }],
    visits: visit("2026-12-08", "08:10", "closed", "no_response", IDS.coordinator, "Door was closed. No response was recorded, and the door was not marked locked."),
  });
  addHousehold({
    n: 9, blockId: IDS.block102, unit: "10-02", name: "Mdm Locked Door", composition: "unknown", assistanceStatus: "unknown", additionalStatus: "unknown", createdBy: IDS.victor,
    visits: visit("2026-12-08", "08:20", "locked_confirmed", "no_response", IDS.victor, "Locked door was confirmed separately from a merely closed door."),
  });
  addHousehold({
    n: 10, blockId: IDS.block215, unit: "02-01", name: "Mr No Response", composition: "unknown", assistanceStatus: "unknown", additionalStatus: "unknown", createdBy: IDS.admin,
    visits: visit("2026-12-08", "08:30", "not_observed", "no_response", IDS.admin, "No response. Door status was not observed."),
  });
  addHousehold({
    n: 19, blockId: IDS.block410, unit: "06-01", name: "Ms Vacant Note", composition: "unknown", assistanceStatus: "unknown", additionalStatus: "unknown", verified: false, createdBy: IDS.coordinator,
    visits: visit("2026-11-02", "09:00", "closed", "appears_vacant_unverified", IDS.coordinator, "Appears vacant, unverified. The household shell is kept for the visit history."),
  });
  addHousehold({
    n: 32, blockId: IDS.block410, unit: "05-05", name: null, composition: "unknown", assistanceStatus: "unknown", additionalStatus: "unknown", status: "pending_review", verified: false, createdBy: IDS.vera,
    visits: [{ date: "2026-12-05", time: "12:15", door: "not_applicable", outcome: "resident_contacted", by: IDS.vera, remarks: "Incomplete event profile waiting for review.", eventId: IDS.eventParty }],
    notice: "not_recorded",
  });

  const looseVisit = (blockId: string, unitNumber: string, door: Visit["doorStatus"], outcome: Visit["visitOutcome"], by: string, remarks: string) => {
    const unit = addUnit(blockId, unitNumber);
    visits.push({
      id: rowId(row),
      householdId: null,
      residentialUnitId: unit.id,
      outreachType: "door_to_door",
      eventId: null,
      adHocEventName: null,
      visitDate: "2026-12-09",
      visitTime: "19:30",
      doorStatus: door,
      visitOutcome: outcome,
      volunteerId: by,
      remarks,
      verificationStatus: "not_required",
      needsHouseholdLink: false,
      idempotencyKey: null,
      createdAt: AT,
    });
    row += 1;
  };
  looseVisit(IDS.block101, "08-01", "not_observed", "no_response", IDS.vera, "No response. Door was not observed, so it was not recorded as locked.");
  looseVisit(IDS.block101, "08-02", "closed", "no_response", IDS.vera, "Door closed. No response. Closed does not mean locked.");
  looseVisit(IDS.block101, "08-03", "locked_confirmed", "no_response", IDS.victor, "Door was confirmed locked by a neighbour's description and a visible latch. Still unverified vacancy.");
  looseVisit(IDS.block410, "01-01", "closed", "appears_vacant_unverified", IDS.coordinator, "Appears vacant. This is unverified and is not treated as confirmed empty.");

  const follow = (householdNumber: number, description: string, priority: FollowUp["priority"], status: FollowUp["status"], due: string | null, assignedTo: string | null, createdBy: string, completed = false) => {
    const id = rowId(row);
    row += 1;
    followUps.push({
      id,
      householdId: householdId(householdNumber),
      outreachVisitId: null,
      assistanceNeedId: null,
      description,
      assistanceCategoryId: null,
      priority,
      assignedTo,
      dueDate: due,
      status,
      outcome: completed ? "Completed in the fictitious record." : "",
      completedAt: completed ? "2026-11-30T04:00:00.000Z" : status === "closed" ? "2026-11-01T04:00:00.000Z" : null,
      remarks: priority === "urgent" ? "Urgent requests require human coordinator review. No eligibility decision was made." : "",
      createdBy,
      createdAt: AT,
      updatedAt: AT,
    });
    followUpHistory.push({ id: rowId(row), followUpId: id, previousStatus: null, newStatus: "new", changedBy: createdBy, remarks: "Created", createdAt: AT });
    row += 1;
    if (status !== "new") {
      followUpHistory.push({ id: rowId(row), followUpId: id, previousStatus: "new", newStatus: status, changedBy: IDS.coordinator, remarks: "Status updated", createdAt: AT });
      row += 1;
    }
  };
  follow(1, "Coordinator review for mobility assistance", "urgent", "in_progress", "2026-12-12", IDS.coordinator, IDS.vera);
  follow(7, "Urgent financial assistance review", "urgent", "pending_review", "2026-12-01", IDS.coordinator, IDS.vera);
  follow(14, "Earlier befriending check-in", "routine", "completed", "2026-11-20", IDS.vera, IDS.vera, true);
  follow(14, "Inspect fictitious grab bar", "priority", "assigned", "2026-12-20", IDS.vera, IDS.coordinator);
  follow(6, "Arrange home care conversation", "routine", "assigned", "2026-12-18", IDS.victor, IDS.coordinator);
  follow(29, "Closed fictitious enquiry", "routine", "closed", "2026-10-01", IDS.coordinator, IDS.coordinator);

  const assignments: Assignment[] = [
    assignment(1, IDS.vera, "view"),
    assignment(4, IDS.vera, "view"),
    assignment(14, IDS.vera, "follow_up"),
    assignment(6, IDS.victor, "view"),
    assignment(13, IDS.victor, "view"),
  ];

  return {
    users,
    blocks,
    units,
    households,
    members,
    visits,
    submissions: [
      {
        id: rowId(row),
        householdId: householdId(32),
        outreachVisitId: visits.find((item) => item.householdId === householdId(32))?.id ?? null!,
        submittedProfile: baseProfile(),
        submittedBy: IDS.vera,
        reviewStatus: "pending_review",
        reviewedBy: null,
        reviewedAt: null,
        createdAt: AT,
      },
    ],
    events,
    categories,
    currentAssistance: assistance,
    needs,
    rendered,
    followUps,
    followUpHistory,
    assignments,
    blockScopes: [
      { id: rowId(901), profileId: IDS.coordinator, blockId: IDS.block101, assignedBy: IDS.admin, createdAt: AT },
      { id: rowId(902), profileId: IDS.coordinator, blockId: IDS.block102, assignedBy: IDS.admin, createdAt: AT },
    ],
    classifications,
    notices,
    audit: [
      { id: rowId(910), userId: IDS.admin, action: "seed", entityType: "app_settings", entityId: "settings", changedFieldNames: ["environment"], timestamp: AT, requestReference: "seed-init" },
    ],
    invitations: [
      { id: rowId(920), email: "new.volunteer@example.test", role: "volunteer", invitedBy: IDS.admin, status: "pending", expiresAt: "2027-01-01T00:00:00.000Z", createdAt: AT },
    ],
    idempotency: [],
    authEvents: [{ id: rowId(930), userId: IDS.admin, email: "demo-admin@example.test", eventType: "seed_account_prepared", createdAt: AT }],
    settings: settings(),
  };
}

function user(id: string, displayName: string, email: string, role: Profile["role"], accountStatus: Profile["accountStatus"] = "active"): Profile {
  return { id, authUserId: null, displayName, email, role, accountStatus, createdAt: AT, updatedAt: AT };
}

function block(id: string, blockNumber: string, streetName: string, postalCode: string, totalEligibleUnits: number | null): Block {
  return { id, blockNumber, streetName, postalCode, totalEligibleUnits, createdAt: AT, updatedAt: AT };
}

function unitId(n: number): string {
  return `00000000-0000-4000-8000-${String(700 + n).padStart(12, "0")}`;
}

function rowId(n: number): string {
  return `00000000-0000-4000-8000-${String(2000 + n).padStart(12, "0")}`;
}

function assignment(demoNumber: number, userId: string, scope: Assignment["accessScope"]): Assignment {
  return {
    id: rowId(300 + demoNumber),
    householdId: householdId(demoNumber),
    assignedUserId: userId,
    assignedBy: IDS.coordinator,
    accessScope: scope,
    validFrom: "2026-01-01",
    validUntil: null,
    assignmentStatus: "active",
  };
}

export const DEMO_ACCOUNTS = [
  { id: IDS.vera, label: "Vera Volunteer", detail: "Volunteer · submit-only, plus three assigned households" },
  { id: IDS.victor, label: "Victor Volunteer", detail: "Volunteer · a different set of assigned households" },
  { id: IDS.coordinator, label: "Calvin Coordinator", detail: "CDWF Coordinator · Fictitious Crescent blocks 101 and 102" },
  { id: IDS.admin, label: "Alicia Admin", detail: "PA Administrator · full fictitious dataset" },
  { id: IDS.revoked, label: "Rita Revoked", detail: "Deactivated volunteer · access denied" },
] as const;
