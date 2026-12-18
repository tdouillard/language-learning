import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/schema.sql", "utf8");
const repo = readFileSync("src/services/supabaseRepo.ts", "utf8");
// Comments out, so that the guarantee header does not trip the checks.
const code = sql.replace(/--.*$/gm, "");

describe("supabase/schema.sql is additive and prefixed", () => {
  it("has no destructive statement outside our own objects", () => {
    expect(code).not.toMatch(/\bdrop\s+(table|schema|function|index|type|view|trigger)\b/i);
    expect(code).not.toMatch(/\btruncate\b/i);
    expect(code).not.toMatch(/\balter\s+(schema|function|type|view)\b/i);
  });

  it("only drops policies that sit on learnings.learnings_ tables", () => {
    const drops = [...code.matchAll(/drop\s+policy\s+if\s+exists\s+"[^"]+"\s+on\s+([\w.]+)/gi)];
    expect(drops.length).toBeGreaterThan(0);
    for (const d of drops) expect(d[1]).toMatch(/^learnings\.learnings_\w+$/);
  });

  it("touches only learnings.learnings_* tables and functions", () => {
    const refs = [...code.matchAll(/\b(?:table(?:\s+if\s+(?:not\s+)?exists)?|from|into|update|on|references|join)\s+(learnings\.\w+)/gi)];
    expect(refs.length).toBeGreaterThan(20);
    for (const r of refs) expect(r[1]).toMatch(/^learnings\.learnings_\w+$/);
    const fns = [...code.matchAll(/function\s+(learnings\.\w+)/gi)];
    expect(fns.length).toBeGreaterThanOrEqual(3);
    /* delete_account_data is the platform's hook contract (`<schema>.delete_account_data(uuid)`), so it keeps that name. */
    for (const f of fns) expect(f[1]).toMatch(/^learnings\.(learnings_\w+|delete_account_data)$/);
    const bad = /\b(?:alter\s+table(?:\s+if\s+exists)?|create\s+table(?:\s+if\s+not\s+exists)?)\s+(?!if\s+not\s+exists\b)(?!learnings\.learnings_)/i;
    expect(code).not.toMatch(bad);
    const badIdx = /\bcreate\s+(?:unique\s+)?index\s+(?:if\s+not\s+exists\s+)?(?!if\s+not\s+exists\b)(?!learnings_)/i;
    expect(code).not.toMatch(badIdx);
  });

  it("deletes only inside delete_account_data, on our own tables", () => {
    const fn = code.match(/function learnings\.delete_account_data[\s\S]*?end \$\$;/i)?.[0] ?? "";
    expect(fn).not.toBe("");
    expect(code.replace(fn, "")).not.toMatch(/\bdelete\s+from\b/i);
    for (const m of fn.matchAll(/delete\s+from\s+(\S+)/gi)) expect(m[1]).toMatch(/^learnings\.learnings_/);
  });

  it("has a table for every REST path used by supabaseRepo.ts", () => {
    const tables = new Set([...code.matchAll(/create table if not exists learnings\.(\w+)/gi)].map((m) => m[1]));
    const paths = new Set([...repo.matchAll(/["`]\/(learnings_\w+)[?"`]/g)].map((m) => m[1]));
    expect(paths.size).toBeGreaterThanOrEqual(11);
    for (const p of paths) expect(tables, p).toContain(p);
    expect(repo).not.toMatch(/["`]\/(?!learnings_|rpc\/)[a-z_]+[?"`]/);
    const rpc = repo.match(/\/rpc\/(\w+)/)?.[1] ?? "";
    expect(code).toContain(`function learnings.${rpc}(`);
  });
});
