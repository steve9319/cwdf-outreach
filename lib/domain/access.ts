import { addressKey, addressLooseKey } from "@/lib/domain/duplicates";
import type { AppState, Household, Session } from "@/lib/domain/types";

export function assignmentActive(validFrom: string, validUntil: string | null, status: string, today: string): boolean {
  if (status !== "active") return false;
  if (validFrom > today) return false;
  if (validUntil && validUntil < today) return false;
  return true;
}

export function canViewHousehold(state: AppState, session: Session, household: Household, today: string): boolean {
  if (session.accountStatus !== "active") return false;
  const user = state.users.find((item) => item.id === session.userId);
  if (!user || user.accountStatus !== "active" || user.role !== session.role) return false;
  if (user.role === "administrator") return true;
  const assigned = state.assignments.some(
    (assignment) =>
      assignment.householdId === household.id &&
      assignment.assignedUserId === user.id &&
      assignmentActive(assignment.validFrom, assignment.validUntil, assignment.assignmentStatus, today),
  );
  if (assigned) return true;
  if (user.role === "coordinator") {
    const unit = state.units.find((item) => item.id === household.residentialUnitId);
    if (!unit) return false;
    return state.blockScopes.some((scope) => scope.profileId === user.id && scope.blockId === unit.blockId);
  }
  return false;
}

export type AddressMatch = {
  household: Household;
  kind: "exact" | "possible";
};

export function findAddressMatches(
  state: AppState,
  address: { blockNumber: string; streetName: string; unitNumber: string },
  excludeHouseholdId?: string,
): AddressMatch[] {
  const exact = addressKey(address.blockNumber, address.streetName, address.unitNumber);
  const loose = addressLooseKey(address.blockNumber, address.streetName, address.unitNumber);
  const matches: AddressMatch[] = [];
  for (const household of state.households) {
    if (household.id === excludeHouseholdId) continue;
    if (household.householdStatus === "rejected") continue;
    const unit = state.units.find((item) => item.id === household.residentialUnitId);
    const block = unit ? state.blocks.find((item) => item.id === unit.blockId) : null;
    if (!unit || !block) continue;
    const key = addressKey(block.blockNumber, block.streetName, unit.unitNumber);
    const looseKey = addressLooseKey(block.blockNumber, block.streetName, unit.unitNumber);
    if (key === exact) matches.push({ household, kind: "exact" });
    else if (looseKey === loose) matches.push({ household, kind: "possible" });
  }
  return matches;
}
