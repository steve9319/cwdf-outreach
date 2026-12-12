import { zodResolver } from "@hookform/resolvers/zod";
import { describe, expect, it } from "vitest";
import { firstFieldError, profileValidationBanner } from "@/lib/domain/form-errors";
import type { ProfileInput } from "@/lib/domain/types";
import { profileSchema } from "@/lib/domain/validation";

const resolver = zodResolver(profileSchema);

function profile(over: Partial<ProfileInput> = {}): ProfileInput {
  return {
    mode: "door_to_door",
    blockNumber: "999",
    streetName: "Playwright Lane",
    unitNumber: "03-03",
    postalCode: "",
    visitDate: "2026-12-11",
    visitTime: "16:10",
    doorStatus: "open",
    visitOutcome: "resident_contacted",
    remarks: "",
    idempotencyKey: "profile-1",
    fictitiousConfirmed: true,
    eventId: "",
    adHocEventName: "",
    eventLocation: "",
    housingType: "hdb_rental",
    contactName: "Mdm Form Example",
    contactNumber: "61112222",
    race: "unknown",
    preferredLanguage: "english",
    preferredContactMethod: "telephone",
    composition: "elderly_alone",
    reportedHouseholdSize: "1",
    husband: { ageStatus: "not_applicable", ageYears: "" },
    wife: { ageStatus: "known", ageYears: "81" },
    children: [],
    others: [],
    currentAssistanceStatus: "no_current_assistance",
    assistanceRecords: [],
    additionalAssistanceStatus: "none_required",
    needs: [],
    rendered: [],
    classifications: { TT: "unknown", HH: "unknown", MMB: "unknown" },
    followUp: { enabled: false, description: "", priority: "routine", dueDate: "", categoryId: "" },
    noticeAcknowledgement: "",
    householdId: null,
    ...over,
  };
}

async function bannerFor(input: ProfileInput) {
  const result = await resolver(input, undefined, { fields: {}, shouldUseNativeValidation: false });
  return profileValidationBanner(result.errors);
}

describe("profile submit validation banner", () => {
  it("accepts a complete household profile without a notice acknowledgement", async () => {
    const result = await resolver(profile({ noticeAcknowledgement: "" }), undefined, { fields: {}, shouldUseNativeValidation: false });
    expect(result.errors).toEqual({});
    expect(profileValidationBanner(result.errors)).toBeNull();
  });

  it("accepts blank TT, HH, and MMB classifications", async () => {
    const result = await resolver(profile({ classifications: { TT: "", HH: "", MMB: "" } }), undefined, { fields: {}, shouldUseNativeValidation: false });
    expect(result.errors).toEqual({});
    expect(profileValidationBanner(result.errors)).toBeNull();
  });

  it("names the Assistance step when receiving status has no record", async () => {
    const banner = await bannerFor(profile({ currentAssistanceStatus: "receiving", assistanceRecords: [] }));
    expect(banner).toMatchObject({
      stepIndex: 3,
      stepName: "Assistance",
      message: "Add at least one assistance record, or change the assistance status.",
      banner: "Step 4 (Assistance): Add at least one assistance record, or change the assistance status.",
    });
  });

  it("maps earlier-step fields onto the step the wizard already shows", async () => {
    const cases: Array<{ input: Partial<ProfileInput>; stepIndex: number; stepName: string; message: string }> = [
      { input: { visitDate: "" }, stepIndex: 0, stepName: "Visit & Address", message: "Enter a valid date." },
      { input: { visitTime: "25:99" }, stepIndex: 0, stepName: "Visit & Address", message: "Enter a valid time." },
      {
        input: { mode: "event", doorStatus: "not_applicable", eventId: "", adHocEventName: "" },
        stepIndex: 0,
        stepName: "Visit & Address",
        message: "Choose an event or enter an event name.",
      },
      { input: { blockNumber: "" }, stepIndex: 0, stepName: "Visit & Address", message: "Enter the block number." },
      { input: { contactNumber: "call-me" }, stepIndex: 1, stepName: "Household", message: "Enter a contact number using digits, spaces, or + only." },
      { input: { reportedHouseholdSize: "99" }, stepIndex: 1, stepName: "Household", message: "Enter household size as a number from 0 to 40, or leave it blank." },
      {
        input: { husband: { ageStatus: "known", ageYears: "" } },
        stepIndex: 2,
        stepName: "Members",
        message: "Enter the age, or choose Unknown.",
      },
      {
        input: { wife: { ageStatus: "approximate", ageYears: "nope" } },
        stepIndex: 2,
        stepName: "Members",
        message: "Enter age as a whole number.",
      },
      {
        input: { children: [{ gender: "", ageYears: "4", ageMonths: "", ageCertainty: "exact" }] },
        stepIndex: 2,
        stepName: "Members",
        message: "Select a gender, Unknown, or Prefer not to disclose.",
      },
      {
        input: {
          others: [{ relationship: "father", gender: "", ageYears: "", ageCertainty: "exact", resides: true }],
        },
        stepIndex: 2,
        stepName: "Members",
        message: "Enter an age or mark it unknown.",
      },
      {
        input: {
          currentAssistanceStatus: "receiving",
          assistanceRecords: [
            { categoryId: "", description: "", provider: "", frequency: "monthly", startDate: "", endDate: "", status: "receiving", remarks: "" },
          ],
        },
        stepIndex: 3,
        stepName: "Assistance",
        message: "Choose an assistance category.",
      },
      {
        input: { additionalAssistanceStatus: "needs_identified", needs: [] },
        stepIndex: 4,
        stepName: "Needs",
        message: "Add at least one assistance need, or change the status.",
      },
      {
        input: { followUp: { enabled: true, description: "", priority: "routine", dueDate: "", categoryId: "" } },
        stepIndex: 4,
        stepName: "Needs",
        message: "Describe the follow-up. Urgent needs must be reviewed by a coordinator.",
      },
      {
        input: { followUp: { enabled: false, description: "", priority: "routine", dueDate: "soon", categoryId: "" } },
        stepIndex: 4,
        stepName: "Needs",
        message: "Enter a valid target date.",
      },
    ];

    for (const item of cases) {
      const banner = await bannerFor(profile(item.input));
      expect(banner, item.message).toMatchObject({
        stepIndex: item.stepIndex,
        stepName: item.stepName,
        message: item.message,
        banner: `Step ${item.stepIndex + 1} (${item.stepName}): ${item.message}`,
      });
    }
  });
});

describe("firstFieldError", () => {
  it("reads the first nested message and skips refs", () => {
    const found = firstFieldError({
      root: { message: "Form level" },
      husband: {
        ageYears: { type: "custom", message: "Enter the age, or choose Unknown.", ref: { nested: true } },
      },
    });
    expect(found).toEqual({ path: "root", message: "Form level" });
  });

  it("walks array slots and a null-prototype error map", () => {
    const errors = Object.create(null) as Record<string, unknown>;
    errors.children = [{}, { gender: { type: "custom", message: "Select a gender, Unknown, or Prefer not to disclose." } }];
    expect(firstFieldError(errors)).toEqual({
      path: "children.1.gender",
      message: "Select a gender, Unknown, or Prefer not to disclose.",
    });
  });

  it("falls back to criteria messages when message is absent", () => {
    expect(firstFieldError({ contactNumber: { type: "custom", types: { custom: "Enter a contact number using digits, spaces, or + only." } } })).toEqual({
      path: "contactNumber",
      message: "Enter a contact number using digits, spaces, or + only.",
    });
  });
});
