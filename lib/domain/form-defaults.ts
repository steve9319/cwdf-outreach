import type { ProfileInput, QuickVisitInput } from "@/lib/domain/types";

export function emptyQuickVisit(idempotencyKey: string): QuickVisitInput {
  return {
    blockNumber: "",
    streetName: "",
    unitNumber: "",
    postalCode: "",
    visitDate: "",
    visitTime: "",
    doorStatus: "not_observed",
    visitOutcome: "no_response",
    remarks: "",
    idempotencyKey,
    fictitiousConfirmed: false,
  };
}

export function emptyProfile(mode: ProfileInput["mode"], idempotencyKey: string): ProfileInput {
  return {
    mode,
    blockNumber: "",
    streetName: "",
    unitNumber: "",
    postalCode: "",
    visitDate: "",
    visitTime: "",
    doorStatus: mode === "event" || mode === "profile_registration" ? "not_applicable" : "not_observed",
    visitOutcome: "resident_contacted",
    remarks: "",
    idempotencyKey,
    fictitiousConfirmed: false,
    eventId: "",
    adHocEventName: "",
    eventLocation: "",
    housingType: "",
    contactName: "",
    contactNumber: "",
    race: "",
    preferredLanguage: "",
    preferredContactMethod: "",
    composition: "",
    reportedHouseholdSize: "",
    husband: { ageStatus: "not_applicable", ageYears: "" },
    wife: { ageStatus: "not_applicable", ageYears: "" },
    children: [],
    others: [],
    currentAssistanceStatus: "",
    assistanceRecords: [],
    additionalAssistanceStatus: "",
    needs: [],
    rendered: [],
    classifications: { TT: "", HH: "", MMB: "" },
    followUp: { enabled: false, description: "", priority: "routine", dueDate: "", categoryId: "" },
    noticeAcknowledgement: "",
    householdId: null,
  };
}
