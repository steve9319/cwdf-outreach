export function normalizeStreet(value: string): string {
  return value.trim().toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
}

export function normalizeBlock(value: string): string {
  return value.trim().toLowerCase().replace(/^blk\s*/i, "").replace(/\s+/g, "");
}

export function normalizeUnit(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "").replace(/^#/, "");
}

export function unitLoose(value: string): string {
  return normalizeUnit(value)
    .split("-")
    .map((part) => part.replace(/^0+/, "") || "0")
    .join("-");
}

export function addressKey(block: string, street: string, unit: string): string {
  return `${normalizeBlock(block)}|${normalizeStreet(street)}|${normalizeUnit(unit)}`;
}

export function addressLooseKey(block: string, street: string, unit: string): string {
  return `${normalizeBlock(block)}|${normalizeStreet(street)}|${unitLoose(unit)}`;
}
