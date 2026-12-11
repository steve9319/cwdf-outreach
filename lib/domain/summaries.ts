import { formatDisplayDate } from "@/lib/domain/dates";
import { agePhrase, doorStatusLabel, genderShort, outreachLabel, visitOutcomeLabel } from "@/lib/domain/labels";
import type { DoorStatus, Gender, OutreachType, VisitOutcome } from "@/lib/domain/types";

export type SummaryChild = {
  gender: Gender;
  ageYears: number | null;
  ageMonths: number | null;
  ageCertainty: string;
};

export type SummaryInput = {
  householdReference: string;
  outreachType: OutreachType;
  visitDate: string;
  doorStatus: DoorStatus;
  visitOutcome: VisitOutcome;
  contactName: string | null;
  contactNumber: string | null;
  blockNumber: string;
  streetName: string;
  unitNumber: string;
  postalCode: string | null;
  race: string | null;
  husbandAge: string | null;
  wifeAge: string | null;
  children: SummaryChild[];
  householdSize: number | null;
  assistanceLines: string[];
  needLines: string[];
  followUpLine: string | null;
  remarks: string | null;
  appUrl: string;
};

function lines(title: string, body: string[]): string[] {
  return [title, ...body, ""];
}

export function buildWhatsAppSummary(input: SummaryInput): string {
  const assistance =
    input.assistanceLines.length > 0
      ? input.assistanceLines.map((line) => `- ${categoryOnly(line)}`)
      : ["- Not stated in this summary"];
  const needs = input.needLines.length > 0 ? input.needLines.map((line) => `- ${categoryOnly(line)}`) : ["- None stated in this summary"];
  const parts = [
    "CDWF Household Outreach",
    "",
    `Household Ref: ${input.householdReference}`,
    `Outreach: ${outreachLabel[input.outreachType]}`,
    `Visit Date: ${formatDisplayDate(input.visitDate)}`,
    `Door Status: ${doorStatusLabel[input.doorStatus]}`,
    `Visit Outcome: ${visitOutcomeLabel[input.visitOutcome]}`,
    "",
    "Household Profile:",
    `Children staying together: ${input.children.length}`,
    `Total household size: ${input.householdSize ?? "Not stated"}`,
    "",
    "Current assistance:",
    ...assistance,
    "",
    "Additional assistance required:",
    ...needs,
    "",
    "Follow-up:",
    input.followUpLine ? `- ${input.followUpLine}` : "- None stated",
    "",
    "Sign in to CDWF Outreach to view authorised details.",
    input.appUrl ? input.appUrl : "Open the secure CDWF Outreach application.",
  ];
  return parts.join("\n");
}

export function buildInternalSummary(input: SummaryInput): string {
  const childLines =
    input.children.length === 0
      ? ["None recorded"]
      : input.children.map((child, index) => {
          return `${index + 1}. ${genderShort[child.gender]}, ${agePhrase(child.ageYears, child.ageMonths, child.ageCertainty)}`;
        });
  return [
    ...lines("CDWF Household Outreach", [
      `Household Ref: ${input.householdReference}`,
      `Outreach: ${outreachLabel[input.outreachType]}`,
      `Visit Date: ${formatDisplayDate(input.visitDate)}`,
      `Door Status: ${doorStatusLabel[input.doorStatus]}`,
      `Visit Outcome: ${visitOutcomeLabel[input.visitOutcome]}`,
    ]),
    "Address:",
    `Block ${input.blockNumber} ${input.streetName} #${input.unitNumber}`,
    input.postalCode ? `Postal code: ${input.postalCode}` : "Postal code: Not stated",
    input.contactName ? `Primary contact: ${input.contactName}` : "Primary contact: Not stated",
    input.contactNumber ? `Contact number: ${input.contactNumber}` : "Contact number: Not stated",
    "",
    "Household Profile:",
    `Husband: ${input.husbandAge ?? "Not recorded"}`,
    `Wife: ${input.wifeAge ?? "Not recorded"}`,
    `Children Staying Together: ${input.children.length}`,
    ...childLines,
    `Total Household Size: ${input.householdSize ?? "Not stated"}`,
    "",
    "Current Assistance:",
    ...(input.assistanceLines.length ? input.assistanceLines.map((line) => `- ${line}`) : ["- None recorded"]),
    "",
    "Additional Assistance Required:",
    ...(input.needLines.length ? input.needLines.map((line) => `- ${line}`) : ["- None recorded"]),
    "",
    "Follow-up:",
    input.followUpLine ? `- ${input.followUpLine}` : "- None recorded",
    "",
    "Authorised use only. Do not paste this summary into WhatsApp or other external chats.",
  ].join("\n");
}

function categoryOnly(line: string): string {
  return line.split("—")[0]?.trim() || line;
}

const IDENTIFYING_PATTERNS = [
  /primary contact/i,
  /contact number/i,
  /block\s+\d+/i,
  /\brace\b/i,
  /remarks/i,
];

export function whatsAppSummaryLeaksIdentifiers(summary: string, input: SummaryInput): string[] {
  const leaks: string[] = [];
  const sensitive = [input.contactName, input.contactNumber, input.unitNumber, input.blockNumber, input.streetName, input.postalCode, input.race, input.remarks]
    .filter((value): value is string => Boolean(value && value.trim().length > 2));
  for (const value of sensitive) {
    if (summary.toLowerCase().includes(value.toLowerCase())) leaks.push(value);
  }
  for (const child of input.children) {
    if (child.ageYears != null && summary.includes(String(child.ageYears)) && child.ageYears > 1) {
      const nearby = new RegExp(`\\b${child.ageYears}\\b`).test(summary);
      if (nearby && summary.includes(genderShort[child.gender])) leaks.push(`child ${child.ageYears}`);
    }
  }
  for (const pattern of IDENTIFYING_PATTERNS) {
    if (pattern.test(summary)) leaks.push(pattern.source);
  }
  return leaks;
}
