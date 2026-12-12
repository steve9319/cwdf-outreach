import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("supabase/migrations/202612120002_guard_household_ref_seq.sql", "utf8");
const seed = readFileSync("supabase/seed.sql", "utf8");
const previous = readFileSync("supabase/migrations/202612120001_optional_fictitious_confirmation.sql", "utf8");

function functionBody(sql: string, name: string): string {
  const start = sql.indexOf(`create or replace function public.${name}`);
  const next = sql.indexOf("create or replace function", start + 1);
  return sql.slice(start, next === -1 ? undefined : next);
}

describe("household reference sequence guard", () => {
  it("advances the sequence with setval past existing numeric suffixes", () => {
    expect(migration).toMatch(/setval\(\s*'public\.household_ref_seq'/);
    expect(migration).toContain("greatest(already_issued, highest)");
    expect(migration).toMatch(/greatest\(already_issued, highest\),\s*true/);
    expect(migration).toContain("where household_reference ~ '[0-9]{1,18}$'");
  });

  it("skips a reference that is already stored and does not require fictitiousConfirmed", () => {
    const body = functionBody(migration, "submit_household_profile");
    expect(body).toContain("loop");
    expect(body).toContain("nextval('public.household_ref_seq')");
    expect(body).toContain("exit when not exists (");
    expect(body).toContain("select 1 from public.households where household_reference = reference");
    expect(body).not.toContain("fictitiousConfirmed");
    expect(body).toContain("raise exception 'forbidden'");
  });

  it("builds on the migration that made fictitious confirmation optional", () => {
    const body = functionBody(previous, "submit_household_profile");
    expect(body).not.toContain("fictitiousConfirmed");
    expect(body).toContain("nextval('public.household_ref_seq')");
    expect(previous).not.toContain("confirmation_required");
  });

  it("advances the sequence in seed.sql after the demo households are inserted", () => {
    const inserted = seed.indexOf("'DEMO-002'");
    const advanced = seed.indexOf("setval(");
    expect(inserted).toBeGreaterThan(-1);
    expect(advanced).toBeGreaterThan(inserted);
    expect(seed).toContain("greatest(already_issued, highest)");
    expect(seed).toMatch(/greatest\(already_issued, highest\),\s*true/);
    expect(seed.slice(advanced)).toContain("public.household_ref_seq");
  });
});
