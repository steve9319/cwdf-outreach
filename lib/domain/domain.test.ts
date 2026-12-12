import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluateOtpRequest } from "@/lib/domain/auth-rules";
import { resolveChildCountChange } from "@/lib/domain/children";
import { formatDisplayDate, nowInSingapore } from "@/lib/domain/dates";
import { addressKey, normalizeUnit, unitLoose } from "@/lib/domain/duplicates";
import { calculatedHouseholdSize, coveragePercent, householdSizeWarning } from "@/lib/domain/household";
import {
  archiveHousehold,
  buildExport,
  getHousehold,
  mergeHouseholds,
  resetFictitiousData,
  reviewSubmission,
  searchHouseholds,
  setUserRole,
  submitProfile,
  submitQuickVisit,
  updateFollowUp,
} from "@/lib/domain/mutate";
import { can, reviewUrgency } from "@/lib/domain/permissions";
import { containsProhibitedIdentifier } from "@/lib/domain/prohibited";
import { projectView } from "@/lib/domain/project";
import { rateLimit, resetRateLimits } from "@/lib/domain/rate-limit";
import { buildCoverage, buildDemographicReport, explicitNoAssistance, isReceiving, suppressCount, visibleHouseholdIds } from "@/lib/domain/reports";
import { buildInternalSummary, buildWhatsAppSummary, whatsAppSummaryLeaksIdentifiers, type SummaryInput } from "@/lib/domain/summaries";
import { contentSecurityPolicy } from "@/lib/security/headers";
import { isSupabaseConfigured, showTestBanner } from "@/lib/config";
import { sanitizeExportCell, sheetToCsv, workbookXml, zipStore } from "@/lib/export/spreadsheet";
import { createSeedState } from "@/lib/demo/seed";
import { fixedId, householdId, IDS } from "@/lib/demo/ids";
import { findAddressMatches } from "@/lib/domain/access";
import type { AppState, MutationDeps, ProfileInput, QuickVisitInput, Session } from "@/lib/domain/types";

const TODAY = "2026-12-11";

function deps(seed = 1): MutationDeps {
  return {
    ids: Array.from({ length: 80 }, (_, index) => fixedId(9000 + seed * 100 + index)),
    nowIso: "2026-12-11T02:30:00.000Z",
    today: TODAY,
  };
}

function sessionFor(state: AppState, userId: string): Session {
  const user = state.users.find((item) => item.id === userId)!;
  return { userId: user.id, role: user.role, displayName: user.displayName, email: user.email, accountStatus: user.accountStatus };
}

function quickInput(over: Partial<QuickVisitInput> = {}): QuickVisitInput {
  return {
    blockNumber: "101",
    streetName: "Fictitious Crescent",
    unitNumber: "12-08",
    postalCode: "999101",
    visitDate: TODAY,
    visitTime: "16:05",
    doorStatus: "closed",
    visitOutcome: "no_response",
    remarks: "Nobody answered.",
    idempotencyKey: "quick-1",
    fictitiousConfirmed: true,
    ...over,
  };
}

function profileInput(over: Partial<ProfileInput> = {}): ProfileInput {
  return {
    mode: "door_to_door",
    blockNumber: "999",
    streetName: "Playwright Lane",
    unitNumber: "03-03",
    postalCode: "",
    visitDate: TODAY,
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
    currentAssistanceStatus: "receiving",
    assistanceRecords: [
      { categoryId: "00000000-0000-4000-8000-000000000502", description: "Monthly food assistance", provider: "Social Service Office", frequency: "monthly", startDate: "", endDate: "", status: "receiving", remarks: "" },
      { categoryId: "00000000-0000-4000-8000-000000000507", description: "Walking frame", provider: "Community welfare organisation", frequency: "one_off", startDate: "", endDate: "", status: "receiving", remarks: "" },
    ],
    additionalAssistanceStatus: "needs_identified",
    needs: [
      { categoryId: "00000000-0000-4000-8000-000000000507", description: "Mobility assistance", residentRequested: "yes", urgency: "urgent", followUpRequired: true, suggestedProvider: "", remarks: "" },
    ],
    rendered: [],
    classifications: { TT: "unknown", HH: "unknown", MMB: "unknown" },
    followUp: { enabled: true, description: "Coordinator review required", priority: "urgent", dueDate: "2026-12-20", categoryId: "" },
    noticeAcknowledgement: "acknowledged",
    householdId: null,
    ...over,
  };
}

describe("seed and configuration", () => {
  const state = createSeedState();

  it("loads at least 30 fictitious households across several blocks", () => {
    expect(state.households.length).toBeGreaterThanOrEqual(30);
    expect(new Set(state.blocks.map((block) => block.streetName)).size).toBeGreaterThanOrEqual(4);
    expect(state.households.some((item) => item.householdComposition === "elderly_alone")).toBe(true);
    expect(state.households.some((item) => item.householdComposition === "elderly_couple")).toBe(true);
    expect(state.households.some((item) => item.householdComposition === "multigenerational")).toBe(true);
    expect(state.households.some((item) => item.householdComposition === "single_parent_with_children")).toBe(true);
    expect(state.households.filter((item) => item.residentialUnitId === state.households.find((household) => household.householdReference === "DEMO-020")?.residentialUnitId)).toHaveLength(2);
    expect(state.visits.filter((visit) => visit.householdId === householdId(13))).toHaveLength(3);
    expect(state.settings.environment).toBe("test");
    expect(state.settings.allowPasscodeSignIn).toBe(true);
    expect(state.settings.classificationDefinitions.TT.description).toMatch(/confirmed by CDWF/i);
  });

  it("does not treat Supabase placeholders as a live connection", () => {
    expect(isSupabaseConfigured({ NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "" })).toBe(false);
    expect(isSupabaseConfigured({ NEXT_PUBLIC_SUPABASE_URL: "https://your-project.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "x".repeat(40) })).toBe(false);
    expect(isSupabaseConfigured({ NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "a".repeat(40) })).toBe(true);
    expect(showTestBanner({ mode: "demo", envEnvironment: "production", databaseEnvironment: "production" })).toBe(true);
    expect(showTestBanner({ mode: "supabase", envEnvironment: "production", databaseEnvironment: "test" })).toBe(true);
    expect(showTestBanner({ mode: "supabase", envEnvironment: "production", databaseEnvironment: "production" })).toBe(false);
  });
});

describe("permissions and confidentiality", () => {
  const state = createSeedState();
  const vera = sessionFor(state, IDS.vera);
  const calvin = sessionFor(state, IDS.coordinator);
  const alicia = sessionFor(state, IDS.admin);
  const rita = sessionFor(state, IDS.revoked);

  it("hides unassigned households and blocks privilege escalation", () => {
    const hidden = getHousehold(state, vera, householdId(2), TODAY);
    expect(hidden.ok).toBe(false);
    if (!hidden.ok) {
      expect(hidden.error).toBe("This household is not available to your account.");
      expect(hidden.error).not.toContain("Lim");
    }
    const missing = getHousehold(state, vera, fixedId(9999), TODAY);
    expect(missing.ok).toBe(false);
    if (!missing.ok && !hidden.ok) expect(missing.error).toBe(hidden.error);
    expect(getHousehold(state, alicia, householdId(2), TODAY).ok).toBe(true);
    expect(searchHouseholds(state, vera, { name: "Lim" }, TODAY).ok).toBe(false);
    const scoped = searchHouseholds(state, calvin, { name: "Lim" }, TODAY);
    expect(scoped.ok).toBe(true);
    if (scoped.ok) expect(scoped.data.items).toHaveLength(0);
    const view = projectView(state, vera, TODAY);
    expect(view.households.some((item) => item.household.primaryContactName === "Mr Sample Lim")).toBe(false);
    expect(view.households.some((item) => item.household.householdReference === "DEMO-001")).toBe(true);
    expect(view.users).toBeNull();
    expect(view.audit).toBeNull();
    expect(view.metrics).toBeNull();
    const escalated = setUserRole(state, vera, { userId: IDS.vera, role: "administrator" }, deps(2));
    expect(escalated.ok).toBe(false);
    if (!escalated.ok) expect(escalated.state.users.find((user) => user.id === IDS.vera)?.role).toBe("volunteer");
    expect(buildExport(state, vera, deps(3)).ok).toBe(false);
    expect(can("volunteer", "export")).toBe(false);
    expect(can("coordinator", "export")).toBe(false);
    expect(can("administrator", "export")).toBe(true);
    expect(submitQuickVisit(state, rita, quickInput(), deps(4)).ok).toBe(false);
    expect(projectView(state, rita, TODAY).revoked).toBe(true);
  });

  it("keeps the last administrator", () => {
    const result = setUserRole(state, sessionFor(state, IDS.admin), { userId: IDS.admin, role: "volunteer" }, deps(5));
    expect(result.ok).toBe(false);
  });

  it("requires an invitation for unknown emails and blocks revoked accounts", () => {
    expect(evaluateOtpRequest("stranger@example.com", state, "2026-12-11T00:00:00.000Z").ok).toBe(false);
    expect(evaluateOtpRequest("demo-volunteer@example.test", state, "2026-12-11T00:00:00.000Z").ok).toBe(true);
    const revoked = evaluateOtpRequest("demo-revoked@example.test", state, "2026-12-11T00:00:00.000Z");
    expect(revoked.ok).toBe(false);
    if (!revoked.ok) expect(revoked.code).toBe("revoked");
    expect(evaluateOtpRequest("new.volunteer@example.test", state, "2026-12-11T00:00:00.000Z").ok).toBe(true);
  });
});

describe("outreach workflows", () => {
  const state = createSeedState();
  const vera = sessionFor(state, IDS.vera);

  it("stores a quick visit without inferring a lock or erasing a profile", () => {
    const beforeMembers = state.members.filter((member) => member.householdId === householdId(1)).map((member) => member.reportedAgeYears);
    const result = submitQuickVisit(state, vera, quickInput({ blockNumber: "101", streetName: "Fictitious Crescent", unitNumber: "02-15", doorStatus: "closed", visitOutcome: "no_response", idempotencyKey: "quick-existing" }), deps(6));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.doorStatus).toBe("closed");
    expect(result.data.message).toMatch(/Record saved/);
    expect(result.data.householdId).toBe(householdId(1));
    const saved = result.state.visits.find((visit) => visit.id === result.data.visitId);
    expect(saved?.doorStatus).toBe("closed");
    expect(saved?.doorStatus).not.toBe("locked_confirmed");
    expect(result.state.members.filter((member) => member.householdId === householdId(1) && member.recordStatus === "current").map((member) => member.reportedAgeYears)).toEqual(beforeMembers);
    const again = submitQuickVisit(result.state, vera, quickInput({ blockNumber: "101", streetName: "Fictitious Crescent", unitNumber: "02-15", idempotencyKey: "quick-existing" }), deps(7));
    expect(again.ok).toBe(true);
    if (again.ok) {
      expect(again.data.duplicate).toBe(true);
      expect(again.data.visitId).toBe(result.data.visitId);
      expect(again.state.visits).toHaveLength(result.state.visits.length);
    }
  });

  it("queues a volunteer profile without overwriting historical visits", () => {
    const originalVisits = state.visits.filter((visit) => visit.householdId === householdId(13));
    const originalRemarks = originalVisits[0]?.remarks;
    const result = submitProfile(
      state,
      sessionFor(state, IDS.victor),
      profileInput({
        blockNumber: "101",
        streetName: "Fictitious Crescent",
        unitNumber: "09-01",
        contactName: "Changed Name Should Not Replace Master",
        householdId: householdId(13),
        idempotencyKey: "profile-history",
        children: [
          { gender: "male", ageYears: "35", ageMonths: "", ageCertainty: "exact" },
          { gender: "female", ageYears: "32", ageMonths: "", ageCertainty: "exact" },
        ],
        reportedHouseholdSize: "4",
        composition: "multigenerational",
        wife: { ageStatus: "known", ageYears: "71" },
        husband: { ageStatus: "known", ageYears: "74" },
      }),
      deps(8),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.queued).toBe(true);
    const master = result.state.households.find((item) => item.id === householdId(13));
    expect(master?.primaryContactName).toBe("Mr History Goh");
    expect(result.state.visits.filter((visit) => visit.householdId === householdId(13)).length).toBe(originalVisits.length + 1);
    expect(result.state.visits.find((visit) => visit.remarks === originalRemarks)?.remarks).toBe(originalRemarks);
    expect(result.state.audit.at(-1)?.changedFieldNames.join(" ")).not.toContain("Changed Name");
  });

  it("saves a profile when TT, HH, and MMB are left blank", () => {
    const blank = {
      classifications: { TT: "" as const, HH: "" as const, MMB: "" as const },
      noticeAcknowledgement: "" as const,
      fictitiousConfirmed: false,
      currentAssistanceStatus: "no_current_assistance" as const,
      assistanceRecords: [],
      additionalAssistanceStatus: "none_required" as const,
      needs: [],
      followUp: { enabled: false, description: "", priority: "routine" as const, dueDate: "", categoryId: "" },
    };
    const admin = submitProfile(state, sessionFor(state, IDS.admin), profileInput({ idempotencyKey: "blank-class-admin", ...blank }), deps(21));
    expect(admin.ok).toBe(true);
    if (!admin.ok) return;
    expect(admin.data.queued).toBe(false);
    expect(admin.state.classifications.filter((item) => item.householdId === admin.data.householdId)).toHaveLength(0);

    const volunteer = submitProfile(
      state,
      sessionFor(state, IDS.vera),
      profileInput({ idempotencyKey: "blank-class-volunteer", blockNumber: "404", streetName: "Blank Classification Road", unitNumber: "01-01", ...blank }),
      deps(22),
    );
    expect(volunteer.ok).toBe(true);
    if (!volunteer.ok) return;
    expect(volunteer.data.queued).toBe(true);
    expect(volunteer.state.submissions.find((item) => item.id === volunteer.data.submissionId)?.submittedProfile.classifications).toEqual({ TT: "", HH: "", MMB: "" });
    const reviewed = reviewSubmission(volunteer.state, sessionFor(state, IDS.admin), { submissionId: volunteer.data.submissionId, decision: "verified" }, deps(23));
    expect(reviewed.ok).toBe(true);
    if (!reviewed.ok) return;
    const submission = reviewed.state.submissions.find((item) => item.id === volunteer.data.submissionId);
    expect(reviewed.state.classifications.filter((item) => item.householdId === submission?.householdId)).toHaveLength(0);
  });

  it("saves a profile when no data-collection notice was recorded", () => {
    const before = state.notices.length;
    const submitted = submitProfile(state, sessionFor(state, IDS.vera), profileInput({ idempotencyKey: "no-notice", noticeAcknowledgement: "", fictitiousConfirmed: false }), deps(18));
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;
    expect(submitted.data.queued).toBe(true);
    expect(submitted.state.notices).toHaveLength(before);
    const reviewed = reviewSubmission(submitted.state, sessionFor(state, IDS.admin), { submissionId: submitted.data.submissionId, decision: "verified" }, deps(19));
    expect(reviewed.ok).toBe(true);
    if (!reviewed.ok) return;
    expect(reviewed.state.notices).toHaveLength(before);
  });

  it("lets an administrator retrieve a submitted profile and keep prior rendered assistance", () => {
    const submitted = submitProfile(state, vera, profileInput({ idempotencyKey: "new-profile" }), deps(9));
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;
    expect(submitted.data.queued).toBe(true);
    const review = reviewSubmission(submitted.state, sessionFor(state, IDS.admin), { submissionId: submitted.data.submissionId, decision: "verified" }, deps(10));
    expect(review.ok).toBe(true);
    if (!review.ok) return;
    const household = review.state.households.find((item) => item.householdReference === submitted.data.householdReference);
    expect(household?.householdStatus).toBe("active");
    expect(review.state.currentAssistance.filter((item) => item.householdId === household?.id && item.active)).toHaveLength(2);
    const renderedBefore = state.rendered.filter((item) => item.householdId === householdId(28)).length;
    expect(review.state.rendered.filter((item) => item.householdId === householdId(28))).toHaveLength(renderedBefore);
  });

  it("rejects NRIC numbers and accepts a visit without a fictitious confirmation", () => {
    expect(containsProhibitedIdentifier("S1234567A")).toBe(true);
    const nric = submitQuickVisit(state, vera, quickInput({ remarks: "Resident S1234567A", idempotencyKey: "nric" }), deps(11));
    expect(nric.ok).toBe(false);
    const unconfirmed = submitQuickVisit(state, vera, quickInput({ fictitiousConfirmed: false, idempotencyKey: "confirm-1" }), deps(12));
    expect(unconfirmed.ok).toBe(true);
  });

  it("merges duplicate households without dropping visits and can reset fictitious data", () => {
    const admin = sessionFor(state, IDS.admin);
    const sourceVisits = state.visits.filter((visit) => visit.householdId === householdId(21)).length;
    const merged = mergeHouseholds(state, admin, { targetId: householdId(4), sourceId: householdId(21) }, deps(13));
    expect(merged.ok).toBe(true);
    if (!merged.ok) return;
    expect(merged.state.visits.filter((visit) => visit.householdId === householdId(4)).length).toBeGreaterThanOrEqual(sourceVisits);
    expect(merged.state.households.find((item) => item.id === householdId(21))?.householdStatus).toBe("archived");
    expect(mergeHouseholds(state, vera, { targetId: householdId(4), sourceId: householdId(21) }, deps(14)).ok).toBe(false);
    const reset = resetFictitiousData(merged.state, admin, "RESET FICTITIOUS DATA", deps(15));
    expect(reset.ok).toBe(true);
    if (reset.ok) expect(reset.state.households).toHaveLength(state.households.length);
  });

  it("updates follow-up status for coordinators only and preserves history", () => {
    const followUp = state.followUps.find((item) => item.householdId === householdId(1) && item.status === "in_progress");
    expect(followUp).toBeTruthy();
    const denied = updateFollowUp(state, vera, { id: followUp!.id, status: "completed", outcome: "Done", remarks: "", assignedTo: IDS.vera, dueDate: followUp!.dueDate }, deps(16));
    expect(denied.ok).toBe(false);
    const updated = updateFollowUp(state, sessionFor(state, IDS.coordinator), { id: followUp!.id, status: "completed", outcome: "Reviewed", remarks: "Coordinator reviewed the urgent request.", assignedTo: IDS.coordinator, dueDate: followUp!.dueDate }, deps(17));
    expect(updated.ok).toBe(true);
    if (updated.ok) expect(updated.state.followUpHistory.some((item) => item.followUpId === followUp!.id && item.newStatus === "completed")).toBe(true);
  });
});

describe("household rules, summaries, and reports", () => {
  const state = createSeedState();

  it("calculates household size, preserves unit zeros, and flags possible duplicates", () => {
    const mismatch = state.households.find((item) => item.householdReference === "DEMO-031")!;
    const members = state.members.filter((member) => member.householdId === mismatch.id && member.recordStatus === "current");
    expect(calculatedHouseholdSize(members)).toBe(4);
    expect(householdSizeWarning(mismatch.reportedHouseholdSize, 4)).toMatch(/differs/);
    expect(normalizeUnit("#02-08")).toBe("02-08");
    expect(unitLoose("02-08")).toBe("2-8");
    expect(addressKey("blk 101", "Fictitious   Crescent", "#02-15")).toBe(addressKey("101", "fictitious crescent", "02-15"));
    const matches = findAddressMatches(state, { blockNumber: "101", streetName: "Fictitious Crescent", unitNumber: "02-15" });
    expect(matches.some((match) => match.kind === "exact" && match.household.householdReference === "DEMO-001")).toBe(true);
    expect(matches.some((match) => match.kind === "possible" && match.household.householdReference === "DEMO-022")).toBe(true);
    const removed = resolveChildCountChange(
      [
        { gender: "male", ageYears: "7", ageMonths: "", ageCertainty: "exact" },
        { gender: "female", ageYears: "6", ageMonths: "", ageCertainty: "exact" },
      ],
      1,
      false,
    );
    expect(removed.ok).toBe(false);
    const added = resolveChildCountChange([{ gender: "male", ageYears: "7", ageMonths: "", ageCertainty: "exact" }], 4, false);
    expect(added.ok).toBe(true);
    if (added.ok) expect(added.children).toHaveLength(4);
  });

  it("builds a WhatsApp-safe summary and a fuller internal summary", () => {
    const input: SummaryInput = {
      householdReference: "DEMO-001",
      outreachType: "door_to_door",
      visitDate: "2026-12-12",
      doorStatus: "open",
      visitOutcome: "resident_contacted",
      contactName: "Mdm Demo Tan",
      contactNumber: "61110001",
      blockNumber: "101",
      streetName: "Fictitious Crescent",
      unitNumber: "02-15",
      postalCode: "999101",
      race: "chinese",
      husbandAge: null,
      wifeAge: "82",
      children: [
        { gender: "male", ageYears: 35, ageMonths: null, ageCertainty: "exact" },
        { gender: "female", ageYears: 32, ageMonths: null, ageCertainty: "exact" },
      ],
      householdSize: 1,
      assistanceLines: ["Food rations — Monthly food assistance"],
      needLines: ["Mobility assistance — Walking frame"],
      followUpLine: "Coordinator review required",
      remarks: "Confidential remark about the flat",
      appUrl: "https://cdwf-outreach.example.test",
    };
    const safe = buildWhatsAppSummary(input);
    expect(safe).toContain("DEMO-001");
    expect(safe).toContain("12 Dec 2026");
    expect(whatsAppSummaryLeaksIdentifiers(safe, input)).toEqual([]);
    expect(safe).not.toContain("02-15");
    expect(safe).not.toContain("M, 35");
    const internal = buildInternalSummary(input);
    expect(internal).toContain("Mdm Demo Tan");
    expect(internal).toContain("02-15");
    expect(internal).toContain("Do not paste this summary into WhatsApp");
    expect(reviewUrgency("urgent")).toEqual({ requiresHumanReview: true, automaticEntitlement: false });
  });

  it("suppresses small demographic cells and does not count unknown assistance as none", () => {
    expect(suppressCount(4, 5)).toEqual({ display: "<5", suppressed: true, value: null });
    expect(suppressCount(5, 5).display).toBe("5");
    expect(suppressCount(0, 5).display).toBe("0");
    const unknown = state.households.find((item) => item.householdReference === "DEMO-017")!;
    const none = state.households.find((item) => item.householdReference === "DEMO-016")!;
    expect(explicitNoAssistance(unknown)).toBe(false);
    expect(isReceiving(state, unknown)).toBe(false);
    expect(explicitNoAssistance(none)).toBe(true);
    const report = buildDemographicReport(state, visibleHouseholdIds(state, sessionFor(state, IDS.admin), TODAY));
    expect(report.race).toBeNull();
    expect(report.note).toMatch(/not used to prioritise/i);
    const coverage = buildCoverage(state, null, TODAY);
    expect(coverage.find((block) => block.blockNumber === "88")?.percent).toBeNull();
    expect(coveragePercent(3, null)).toBeNull();
    const closed = coverage.find((block) => block.blockNumber === "101")?.cells.find((cell) => cell.unitNumber === "08-02");
    expect(closed?.label.toLowerCase()).toContain("closed");
    expect(closed?.label.toLowerCase()).not.toContain("locked");
    const locked = coverage.find((block) => block.blockNumber === "101")?.cells.find((cell) => cell.unitNumber === "08-03");
    expect(locked?.label.toLowerCase()).toContain("locked");
  });

  it("formats Singapore dates and protects spreadsheet cells", () => {
    expect(formatDisplayDate("2026-12-12")).toBe("12 Dec 2026");
    expect(formatDisplayDate(new Date("2026-12-11T16:30:00.000Z"))).toBe("12 Dec 2026");
    expect(nowInSingapore(new Date("2026-12-11T16:30:00.000Z"))).toEqual({ date: "2026-12-12", time: "00:30" });
    expect(sanitizeExportCell("=cmd|'/c calc'!A1")).toBe("'=cmd|'/c calc'!A1");
    expect(sanitizeExportCell("02-15")).toBe("02-15");
    const xml = workbookXml([{ name: "Household Master", headers: ["unit_number"], rows: [["=2+2"], ["02-08"]] }]);
    expect(xml).toContain("Household Master");
    expect(xml).toContain("'=2+2");
    expect(xml).toContain("02-08");
    expect(xml).toContain('ss:Type="String"');
    const csv = sheetToCsv({ name: "Household Master", headers: ["unit_number"], rows: [["02-08"]] });
    expect(csv).toContain("02-08");
    const zip = zipStore([{ name: "household-master.csv", data: new TextEncoder().encode(csv) }]);
    expect(Buffer.from(zip).includes(Buffer.from("household-master.csv"))).toBe(true);
    expect(Buffer.from(zip).subarray(-22, -18).readUInt32LE(0)).toBe(0x06054b50);
  });

  it("rate limits repeated attempts", () => {
    resetRateLimits();
    for (let attempt = 0; attempt < 5; attempt += 1) expect(rateLimit("otp:test", 5, 60_000, 1_000).ok).toBe(true);
    expect(rateLimit("otp:test", 5, 60_000, 1_000).ok).toBe(false);
  });
});

describe("security artefacts", () => {
  it("ships a production content security policy without analytics or eval", () => {
    const policy = contentSecurityPolicy("production");
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).not.toMatch(/google-analytics|doubleclick|googletagmanager/i);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("https://*.supabase.co");
  });

  it("does not cache confidential routes in the service worker", () => {
    const source = readFileSync("public/sw.js", "utf8");
    expect(source).toContain("/api/");
    expect(source).toContain("/households");
    expect(source).not.toMatch(/localStorage|indexedDB/);
  });

  it("enables row level security for every application table", () => {
    const sql = readFileSync("supabase/migrations/202612110001_init.sql", "utf8");
    const tables = [...sql.matchAll(/create table(?: if not exists)? public\.([a-z_]+)/g)].map((match) => match[1]);
    expect(tables.length).toBeGreaterThan(15);
    for (const table of tables) {
      expect(sql).toContain(`alter table public.${table} enable row level security`);
    }
    expect(sql).toContain("submit_quick_visit");
    expect(sql).not.toMatch(/password|service_role_key/i);
  });

  it("does not persist resident information in browser storage", () => {
    const provider = readFileSync("components/providers/outreach-provider.tsx", "utf8");
    expect(provider).not.toMatch(/localStorage|indexedDB|sessionStorage/);
  });
});

describe("archive", () => {
  it("archives a household without deleting visits", () => {
    const state = createSeedState();
    const before = state.visits.length;
    const result = archiveHousehold(state, sessionFor(state, IDS.admin), householdId(16), deps(18));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.visits).toHaveLength(before);
    expect(result.state.households.find((item) => item.id === householdId(16))?.householdStatus).toBe("archived");
  });
});
