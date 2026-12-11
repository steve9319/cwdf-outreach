import type { ChildInput } from "@/lib/domain/types";

export function childEntryHasData(child: ChildInput): boolean {
  return Boolean(child.gender || child.ageYears.trim() || child.ageMonths.trim());
}

export function blankChild(): ChildInput {
  return { gender: "", ageYears: "", ageMonths: "", ageCertainty: "exact" };
}

export function resolveChildCountChange(
  children: ChildInput[],
  requested: number,
  confirmRemoval: boolean,
):
  | { ok: true; children: ChildInput[] }
  | { ok: false; needsConfirmation: true; removeCount: number } {
  const nextCount = Math.max(0, Math.min(25, Math.floor(requested)));
  if (nextCount === children.length) return { ok: true, children };
  if (nextCount > children.length) {
    return {
      ok: true,
      children: [...children, ...Array.from({ length: nextCount - children.length }, () => blankChild())],
    };
  }
  const removed = children.slice(nextCount);
  const populated = removed.filter(childEntryHasData).length;
  if (populated > 0 && !confirmRemoval) {
    return { ok: false, needsConfirmation: true, removeCount: populated };
  }
  return { ok: true, children: children.slice(0, nextCount) };
}
