import type { FieldErrors } from "react-hook-form";

export const PROFILE_STEPS = ["Visit", "Address", "Household", "Members", "Assistance", "Needs", "Review"] as const;

const PROFILE_FIELD_STEPS: Record<string, number> = {
  mode: 0,
  visitDate: 0,
  visitTime: 0,
  doorStatus: 0,
  visitOutcome: 0,
  remarks: 0,
  eventId: 0,
  adHocEventName: 0,
  eventLocation: 0,
  idempotencyKey: 0,
  blockNumber: 1,
  streetName: 1,
  unitNumber: 1,
  postalCode: 1,
  housingType: 1,
  contactName: 2,
  contactNumber: 2,
  race: 2,
  preferredLanguage: 2,
  preferredContactMethod: 2,
  composition: 2,
  reportedHouseholdSize: 2,
  husband: 3,
  wife: 3,
  children: 3,
  others: 3,
  currentAssistanceStatus: 4,
  assistanceRecords: 4,
  additionalAssistanceStatus: 5,
  needs: 5,
  rendered: 5,
  followUp: 5,
  classifications: 6,
  noticeAcknowledgement: 6,
  fictitiousConfirmed: 6,
  householdId: 6,
};

const SKIPPED_ERROR_KEYS = new Set(["message", "type", "types", "ref"]);

export type LocatedFieldError = {
  path: string;
  message: string;
};

export type ProfileValidationBanner = {
  path: string;
  message: string;
  stepIndex: number;
  stepName: (typeof PROFILE_STEPS)[number];
  banner: string;
};

function readMessage(record: Record<string, unknown>): string | null {
  if (typeof record.message === "string" && record.message.trim()) return record.message;
  const types = record.types;
  if (!types || typeof types !== "object") return null;
  for (const value of Object.values(types as Record<string, unknown>)) {
    if (typeof value === "string" && value.trim()) return value;
    if (Array.isArray(value)) {
      const nested = value.find((item) => typeof item === "string" && item.trim());
      if (typeof nested === "string") return nested;
    }
  }
  return null;
}

export function firstFieldError(errors: FieldErrors | object | null | undefined): LocatedFieldError | null {
  const walk = (node: unknown, path: string): LocatedFieldError | null => {
    if (!node || typeof node !== "object") return null;
    if (Array.isArray(node)) {
      for (let index = 0; index < node.length; index += 1) {
        const found = walk(node[index], path ? `${path}.${index}` : String(index));
        if (found) return found;
      }
      return null;
    }
    const record = node as Record<string, unknown>;
    const message = readMessage(record);
    if (message && path) return { path, message };
    for (const key of Object.keys(record)) {
      if (SKIPPED_ERROR_KEYS.has(key)) continue;
      const found = walk(record[key], path ? `${path}.${key}` : key);
      if (found) return found;
    }
    if (!path && message) return { path: "", message };
    return null;
  };
  return walk(errors, "");
}

export function profileValidationBanner(errors: FieldErrors | object | null | undefined): ProfileValidationBanner | null {
  const found = firstFieldError(errors);
  if (!found) return null;
  const root = found.path.split(".").find((part) => part.length > 0) ?? "";
  const stepIndex = PROFILE_FIELD_STEPS[root] ?? PROFILE_STEPS.length - 1;
  const stepName = PROFILE_STEPS[stepIndex] ?? "Review";
  return {
    path: found.path,
    message: found.message,
    stepIndex,
    stepName,
    banner: `Step ${stepIndex + 1} (${stepName}): ${found.message}`,
  };
}
