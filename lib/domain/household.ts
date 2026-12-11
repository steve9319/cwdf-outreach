import type { AgeStatus, Member } from "@/lib/domain/types";

export function spouseResides(status: AgeStatus): boolean {
  return status !== "not_applicable";
}

export function calculatedHouseholdSize(members: Pick<Member, "residesInHousehold" | "recordStatus">[]): number {
  return members.filter((member) => member.residesInHousehold && member.recordStatus === "current").length;
}

export function householdSizeWarning(reported: number | null, calculated: number): string | null {
  if (reported == null) return null;
  if (reported !== calculated) {
    return `Reported household size (${reported}) differs from recorded members (${calculated}). You can still submit.`;
  }
  return null;
}

export function coveragePercent(visitedUnits: number, eligibleUnits: number | null): number | null {
  if (eligibleUnits == null || eligibleUnits <= 0) return null;
  return Math.round((visitedUnits / eligibleUnits) * 100);
}
