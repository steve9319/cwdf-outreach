export function fixedId(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

export const IDS = {
  admin: fixedId(1),
  coordinator: fixedId(2),
  vera: fixedId(3),
  victor: fixedId(4),
  revoked: fixedId(5),
  block101: fixedId(10),
  block102: fixedId(11),
  block215: fixedId(12),
  block88: fixedId(13),
  block410: fixedId(14),
  eventParty: fixedId(30),
  eventHealth: fixedId(31),
  eventSeniors: fixedId(32),
  hh1: fixedId(101),
  hh2: fixedId(102),
} as const;

export function householdId(demoNumber: number): string {
  return fixedId(100 + demoNumber);
}
