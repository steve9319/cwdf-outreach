import type { Role } from "@/lib/domain/types";

export type Capability =
  | "submit"
  | "viewAssigned"
  | "searchHouseholds"
  | "reviewSubmissions"
  | "manageFollowUps"
  | "viewDashboard"
  | "viewReports"
  | "export"
  | "manageUsers"
  | "manageConfig"
  | "viewAudit"
  | "merge"
  | "resetTestData"
  | "assignHouseholds";

const MATRIX: Record<Capability, Role[]> = {
  submit: ["volunteer", "coordinator", "administrator"],
  viewAssigned: ["volunteer", "coordinator", "administrator"],
  searchHouseholds: ["coordinator", "administrator"],
  reviewSubmissions: ["coordinator", "administrator"],
  manageFollowUps: ["coordinator", "administrator"],
  viewDashboard: ["coordinator", "administrator"],
  viewReports: ["coordinator", "administrator"],
  export: ["administrator"],
  manageUsers: ["administrator"],
  manageConfig: ["administrator"],
  viewAudit: ["administrator"],
  merge: ["administrator"],
  resetTestData: ["administrator"],
  assignHouseholds: ["coordinator", "administrator"],
};

export function can(role: Role, capability: Capability): boolean {
  return MATRIX[capability].includes(role);
}

export function reviewUrgency(urgency: "routine" | "priority" | "urgent"): {
  requiresHumanReview: boolean;
  automaticEntitlement: false;
} {
  return {
    requiresHumanReview: urgency === "urgent",
    automaticEntitlement: false,
  };
}
