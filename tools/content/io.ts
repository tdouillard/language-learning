import fs from "node:fs";
import path from "node:path";
import { LineCounter, parseDocument } from "yaml";
import type { z } from "zod";

export type Level = "error" | "warning";
export interface Issue {
  level: Level;
  file: string;
  line?: number;
  path?: string;
  message: string;
}

export function formatIssue(i: Issue): string {
  const where = i.line ? `${i.file}:${i.line}` : i.file;
  return `${i.level === "error" ? "ERROR" : "warn "} ${where}${i.path ? ` [${i.path}]` : ""} ${i.message}`;
}

export function formatPath(p: readonly PropertyKey[]): string {
  return p.map((k, n) => (typeof k === "number" ? `[${k}]` : `${n ? "." : ""}${String(k)}`)).join("");
}

export interface YamlFile {
  file: string;
  data: unknown;
  /** 1-based line of the node at `p`, falling back to the closest existing ancestor. */
  lineAt(p: readonly PropertyKey[]): number | undefined;
}

export function readYaml(abs: string, displayRoot: string, issues: Issue[]): YamlFile | null {
  const file = path.relative(displayRoot, abs).split(path.sep).join("/");
  const text = fs.readFileSync(abs, "utf8");
  const lc = new LineCounter();
  const doc = parseDocument(text, { lineCounter: lc });
  if (doc.errors.length) {
    for (const e of doc.errors) issues.push({ level: "error", file, line: e.linePos?.[0].line, message: `YAML: ${e.message.split("\n")[0]}` });
    return null;
  }
  const lineAt = (p: readonly PropertyKey[]) => {
    for (let n = p.length; n >= 0; n--) {
      const node = doc.getIn(p.slice(0, n) as (string | number)[], true) as { range?: [number, number, number] } | undefined;
      if (node?.range) return lc.linePos(node.range[0]).line;
    }
    return undefined;
  };
  return { file, data: doc.toJS(), lineAt };
}

/** Parse with a zod schema; schema failures become one error issue each. */
export function parseWith<T>(yf: YamlFile, schema: z.ZodType<T>, issues: Issue[], whenEmpty?: unknown): T | null {
  const res = schema.safeParse(yf.data ?? whenEmpty);
  if (res.success) return res.data;
  for (const iss of res.error.issues) {
    issues.push({ level: "error", file: yf.file, line: yf.lineAt(iss.path), path: formatPath(iss.path), message: iss.message });
  }
  return null;
}

export function listFiles(dir: string, ext: RegExp): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && ext.test(e.name))
    .map((e) => path.join(dir, e.name))
    .sort();
}

export function listDirs(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}
