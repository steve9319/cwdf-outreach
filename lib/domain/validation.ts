import { z } from "zod";
import { isIsoDate, isTime } from "@/lib/domain/dates";
import { findProhibitedIdentifier, PROHIBITED_IDENTIFIER_MESSAGE } from "@/lib/domain/prohibited";
import {
  ADDITIONAL_STATUSES,
  AGE_CERTAINTIES,
  AGE_STATUSES,
  ASSISTANCE_OVERVIEWS,
  CLASSIFICATION_TYPES,
  CLASSIFICATION_VALUES,
  COMPOSITIONS,
  CONTACT_METHODS,
  DOOR_STATUSES,
  FREQUENCIES,
  GENDERS,
  HOUSING_TYPES,
  LANGUAGES,
  NOTICE_ACKS,
  type ProfileInput,
  RACES,
  RELATIONSHIPS,
  RESIDENT_REQUESTED,
  URGENCIES,
  VISIT_OUTCOMES,
  type QuickVisitInput,
} from "@/lib/domain/types";

const optionalText = (max: number) => z.string().trim().max(max);

function enumOrEmpty<T extends readonly [string, ...string[]]>(values: T) {
  return z.union([z.literal(""), z.enum(values)]);
}

export const quickVisitSchema = z
  .object({
    blockNumber: z.string().trim().min(1, "Enter the block number.").max(20),
    streetName: z.string().trim().min(1, "Enter the street name.").max(120),
    unitNumber: z.string().trim().min(1, "Enter the unit number.").max(20),
    postalCode: optionalText(12),
    visitDate: z.string().refine(isIsoDate, "Enter a valid visit date."),
    visitTime: z.string().refine(isTime, "Enter a valid visit time."),
    doorStatus: z.enum(DOOR_STATUSES, { error: "Select a door status." }),
    visitOutcome: z.enum(VISIT_OUTCOMES, { error: "Select a visit outcome." }),
    remarks: optionalText(1000),
    idempotencyKey: z.string().trim().min(8).max(80),
    fictitiousConfirmed: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (findProhibitedIdentifier([value.blockNumber, value.streetName, value.unitNumber, value.remarks, value.postalCode])) {
      ctx.addIssue({ code: "custom", message: PROHIBITED_IDENTIFIER_MESSAGE, path: ["remarks"] });
    }
  });

const spouseSchema = z.object({
  ageStatus: z.enum(AGE_STATUSES),
  ageYears: z.string(),
});

const childSchema = z.object({
  gender: enumOrEmpty(GENDERS),
  ageYears: z.string(),
  ageMonths: z.string(),
  ageCertainty: z.enum(AGE_CERTAINTIES),
});

const otherSchema = z.object({
  relationship: enumOrEmpty(RELATIONSHIPS),
  gender: enumOrEmpty(GENDERS),
  ageYears: z.string(),
  ageCertainty: z.enum(AGE_CERTAINTIES),
  resides: z.boolean(),
});

const assistanceSchema = z.object({
  categoryId: z.string(),
  description: optionalText(500),
  provider: optionalText(160),
  frequency: enumOrEmpty(FREQUENCIES),
  startDate: z.string(),
  endDate: z.string(),
  status: z.enum(["receiving", "unknown", "prefer_not_to_disclose"]),
  remarks: optionalText(500),
});

const needSchema = z.object({
  categoryId: z.string(),
  description: optionalText(500),
  residentRequested: z.enum(RESIDENT_REQUESTED),
  urgency: z.enum(URGENCIES),
  followUpRequired: z.boolean(),
  suggestedProvider: optionalText(160),
  remarks: optionalText(500),
});

const renderedSchema = z.object({
  categoryId: z.string(),
  description: optionalText(500),
  quantity: optionalText(40),
  provider: optionalText(160),
  providedDate: z.string(),
  referral: optionalText(160),
  outcome: optionalText(160),
  remarks: optionalText(500),
});

function parseOptionalAge(value: string, ctx: z.RefinementCtx, path: (string | number)[]): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d{1,3}$/.test(trimmed)) {
    ctx.addIssue({ code: "custom", message: "Enter age as a whole number.", path });
    return null;
  }
  const age = Number(trimmed);
  if (age > 120) {
    ctx.addIssue({ code: "custom", message: "Enter an age from 0 to 120.", path });
    return null;
  }
  return age;
}

export const profileSchema = z
  .object({
    mode: z.enum(["door_to_door", "event", "profile_registration"]),
    blockNumber: z.string().trim().min(1, "Enter the block number.").max(20),
    streetName: z.string().trim().min(1, "Enter the street name.").max(120),
    unitNumber: z.string().trim().min(1, "Enter the unit number.").max(20),
    postalCode: optionalText(12),
    visitDate: z.string().refine(isIsoDate, "Enter a valid date."),
    visitTime: z.string().refine(isTime, "Enter a valid time."),
    doorStatus: z.enum(DOOR_STATUSES),
    visitOutcome: z.enum(VISIT_OUTCOMES),
    remarks: optionalText(1000),
    idempotencyKey: z.string().trim().min(8).max(80),
    fictitiousConfirmed: z.boolean(),
    eventId: z.string(),
    adHocEventName: optionalText(160),
    eventLocation: optionalText(160),
    housingType: enumOrEmpty(HOUSING_TYPES),
    contactName: optionalText(120),
    contactNumber: z.string().trim().max(20),
    race: enumOrEmpty(RACES),
    preferredLanguage: enumOrEmpty(LANGUAGES),
    preferredContactMethod: enumOrEmpty(CONTACT_METHODS),
    composition: enumOrEmpty(COMPOSITIONS),
    reportedHouseholdSize: z.string(),
    husband: spouseSchema,
    wife: spouseSchema,
    children: z.array(childSchema).max(25, "Record up to 25 children in this form. Contact a coordinator if there are more."),
    others: z.array(otherSchema).max(25),
    currentAssistanceStatus: enumOrEmpty(ASSISTANCE_OVERVIEWS),
    assistanceRecords: z.array(assistanceSchema).max(30),
    additionalAssistanceStatus: enumOrEmpty(ADDITIONAL_STATUSES),
    needs: z.array(needSchema).max(30),
    rendered: z.array(renderedSchema).max(30),
    classifications: z.object({
      TT: enumOrEmpty(CLASSIFICATION_VALUES),
      HH: enumOrEmpty(CLASSIFICATION_VALUES),
      MMB: enumOrEmpty(CLASSIFICATION_VALUES),
    }),
    followUp: z.object({
      enabled: z.boolean(),
      description: optionalText(500),
      priority: z.enum(["routine", "priority", "urgent"]),
      dueDate: z.string(),
      categoryId: z.string(),
    }),
    noticeAcknowledgement: enumOrEmpty(NOTICE_ACKS),
    householdId: z.string().nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.mode === "event" && !value.eventId && !value.adHocEventName.trim()) {
      ctx.addIssue({ code: "custom", message: "Choose an event or enter an event name.", path: ["adHocEventName"] });
    }
    if (value.mode === "event" && value.doorStatus !== "not_applicable") {
      ctx.addIssue({ code: "custom", message: "Door status is not applicable for event outreach.", path: ["doorStatus"] });
    }
    if (value.contactNumber && !/^[0-9+\s()-]{8,20}$/.test(value.contactNumber)) {
      ctx.addIssue({ code: "custom", message: "Enter a contact number using digits, spaces, or + only.", path: ["contactNumber"] });
    }
    if (value.reportedHouseholdSize.trim()) {
      if (!/^\d{1,2}$/.test(value.reportedHouseholdSize.trim()) || Number(value.reportedHouseholdSize) > 40) {
        ctx.addIssue({ code: "custom", message: "Enter household size as a number from 0 to 40, or leave it blank.", path: ["reportedHouseholdSize"] });
      }
    }
    refineSpouse(value.husband, "husband", ctx);
    refineSpouse(value.wife, "wife", ctx);
    value.children.forEach((child, index) => refineChild(child, index, ctx));
    value.others.forEach((member, index) => {
      if (!member.relationship) return;
      parseOptionalAge(member.ageYears, ctx, ["others", index, "ageYears"]);
      if (member.ageCertainty !== "unknown" && !member.ageYears.trim()) {
        ctx.addIssue({ code: "custom", message: "Enter an age or mark it unknown.", path: ["others", index, "ageYears"] });
      }
    });
    value.assistanceRecords.forEach((record, index) => {
      if (!record.categoryId) {
        ctx.addIssue({ code: "custom", message: "Choose an assistance category.", path: ["assistanceRecords", index, "categoryId"] });
      }
      if (record.startDate && !isIsoDate(record.startDate)) {
        ctx.addIssue({ code: "custom", message: "Enter a valid start date.", path: ["assistanceRecords", index, "startDate"] });
      }
      if (record.endDate && !isIsoDate(record.endDate)) {
        ctx.addIssue({ code: "custom", message: "Enter a valid end date.", path: ["assistanceRecords", index, "endDate"] });
      }
      if (record.startDate && record.endDate && record.endDate < record.startDate) {
        ctx.addIssue({ code: "custom", message: "End date cannot be before the start date.", path: ["assistanceRecords", index, "endDate"] });
      }
    });
    if (value.currentAssistanceStatus === "receiving" && value.assistanceRecords.length === 0) {
      ctx.addIssue({ code: "custom", message: "Add at least one assistance record, or change the assistance status.", path: ["currentAssistanceStatus"] });
    }
    if (value.currentAssistanceStatus === "no_current_assistance" && value.assistanceRecords.length > 0) {
      ctx.addIssue({ code: "custom", message: "Remove assistance records or change the status from no current assistance.", path: ["currentAssistanceStatus"] });
    }
    if (value.additionalAssistanceStatus === "needs_identified" && value.needs.length === 0) {
      ctx.addIssue({ code: "custom", message: "Add at least one assistance need, or change the status.", path: ["additionalAssistanceStatus"] });
    }
    value.needs.forEach((need, index) => {
      if (!need.categoryId) {
        ctx.addIssue({ code: "custom", message: "Choose a need category.", path: ["needs", index, "categoryId"] });
      }
    });
    const urgent = value.needs.some((need) => need.urgency === "urgent");
    if ((urgent || value.followUp.enabled) && !value.followUp.description.trim()) {
      ctx.addIssue({ code: "custom", message: "Describe the follow-up. Urgent needs must be reviewed by a coordinator.", path: ["followUp", "description"] });
    }
    if (value.followUp.dueDate && !isIsoDate(value.followUp.dueDate)) {
      ctx.addIssue({ code: "custom", message: "Enter a valid target date.", path: ["followUp", "dueDate"] });
    }
    if (!value.noticeAcknowledgement) {
      ctx.addIssue({ code: "custom", message: "Record whether the data collection notice was acknowledged.", path: ["noticeAcknowledgement"] });
    }
    const texts = [
      value.contactName,
      value.contactNumber,
      value.remarks,
      value.adHocEventName,
      ...value.assistanceRecords.flatMap((record) => [record.description, record.remarks, record.provider]),
      ...value.needs.flatMap((need) => [need.description, need.remarks]),
      ...value.rendered.flatMap((record) => [record.description, record.remarks]),
      value.followUp.description,
    ];
    if (findProhibitedIdentifier(texts)) {
      ctx.addIssue({ code: "custom", message: PROHIBITED_IDENTIFIER_MESSAGE, path: ["remarks"] });
    }
    void CLASSIFICATION_TYPES;
  });

function refineSpouse(spouse: { ageStatus: string; ageYears: string }, key: "husband" | "wife", ctx: z.RefinementCtx) {
  if (spouse.ageStatus === "known" || spouse.ageStatus === "approximate") {
    parseOptionalAge(spouse.ageYears, ctx, [key, "ageYears"]);
    if (!spouse.ageYears.trim()) {
      ctx.addIssue({ code: "custom", message: "Enter the age, or choose Unknown.", path: [key, "ageYears"] });
    }
  }
}

function refineChild(child: { gender: string; ageYears: string; ageMonths: string; ageCertainty: string }, index: number, ctx: z.RefinementCtx) {
  if (!child.gender) {
    ctx.addIssue({ code: "custom", message: "Select a gender, Unknown, or Prefer not to disclose.", path: ["children", index, "gender"] });
  }
  const years = parseOptionalAge(child.ageYears, ctx, ["children", index, "ageYears"]);
  const monthsText = child.ageMonths.trim();
  let months: number | null = null;
  if (monthsText) {
    if (!/^\d{1,2}$/.test(monthsText) || Number(monthsText) > 11) {
      ctx.addIssue({ code: "custom", message: "Enter months from 0 to 11 for an infant under one year.", path: ["children", index, "ageMonths"] });
    } else {
      months = Number(monthsText);
    }
  }
  if (years != null && years >= 1 && months != null) {
    ctx.addIssue({ code: "custom", message: "Record months only for infants under one year.", path: ["children", index, "ageMonths"] });
  }
  if (child.ageCertainty === "unknown" && (years != null || months != null)) {
    ctx.addIssue({ code: "custom", message: "Clear the age or change the certainty.", path: ["children", index, "ageCertainty"] });
  }
  if (child.ageCertainty !== "unknown" && years == null && months == null) {
    ctx.addIssue({ code: "custom", message: "Enter an age or mark the age unknown.", path: ["children", index, "ageYears"] });
  }
}

export function parseQuickVisit(input: unknown): { ok: true; data: QuickVisitInput } | { ok: false; error: string } {
  const parsed = quickVisitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the visit form." };
  return { ok: true, data: parsed.data };
}

export function parseProfile(input: unknown): { ok: true; data: ProfileInput } | { ok: false; error: string } {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the household form." };
  return { ok: true, data: parsed.data as ProfileInput };
}
