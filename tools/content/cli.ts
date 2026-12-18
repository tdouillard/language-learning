import path from "node:path";
import { buildContent } from "./build";
import { importCsv } from "./importCsv";
import { importKaikki } from "./importKaikki";
import { scaffoldLanguage } from "./scaffold";
import { computeStats, formatStats } from "./stats";
import { printReport, validateContent, type ValidateOptions } from "./validate";
import { loadContent } from "./load";

const ROOT = process.cwd();
const opts: ValidateOptions & { outDir: string } = {
  contentDir: path.join(ROOT, "content"),
  audioDir: path.join(ROOT, "public", "assets", "audio"),
  uiDir: path.join(ROOT, "src", "i18n", "locales"),
  outDir: path.join(ROOT, "public", "content"),
};

function parseMap(args: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  args.forEach((a, i) => {
    if (a !== "--map") return;
    const [from, to] = (args[i + 1] ?? "").split("=");
    if (!from || !to) throw new Error("--map expects col=field");
    map[from] = to;
  });
  return map;
}

function main(argv: string[]): number {
  const [cmd, ...args] = argv;
  switch (cmd) {
    case "validate": {
      const r = validateContent(opts);
      printReport(r);
      return r.errors.length ? 1 : 0;
    }
    case "build": {
      const r = buildContent(opts);
      printReport(r.report);
      if (!r.index) return 1;
      console.log(`built ${r.files.length} files into ${path.relative(ROOT, opts.outDir)} (hash ${r.index.hash})`);
      return 0;
    }
    case "new-language": {
      if (!args[0]) throw new Error("usage: content:new-language <code>");
      console.log(`created ${path.relative(ROOT, scaffoldLanguage(opts.contentDir, args[0]))}`);
      return 0;
    }
    case "import-csv": {
      if (!args[0] || !args[1]) throw new Error("usage: content:import-csv <lang> <file> [--map col=field]");
      const res = importCsv(opts.contentDir, args[0], args[1], parseMap(args));
      console.log(`wrote ${res.count} lexemes to ${path.relative(ROOT, res.file)}`);
      const r = validateContent(opts);
      printReport(r);
      return r.errors.length ? 1 : 0;
    }
    case "import-kaikki": {
      const flag = (n: string) => args[args.indexOf(n) + 1];
      if (!args[0] || !args[1] || args.indexOf("--freq") < 0) throw new Error("usage: content:import-kaikki <lang> <jsonl> --freq <list> --top N");
      const res = importKaikki(opts.contentDir, args[0], args[1], flag("--freq")!, Number(flag("--top") ?? 1000));
      console.log(`wrote ${res.lexemes.length} lexemes, ${res.concepts.length} new concepts (${res.skipped} frequency words skipped)`);
      const r = validateContent(opts);
      printReport(r);
      return r.errors.length ? 1 : 0;
    }
    case "stats": {
      const c = loadContent(opts.contentDir);
      console.log(formatStats(computeStats(c), c.concepts.length));
      return 0;
    }
    default:
      console.error("usage: cli.ts validate | build | new-language <code> | import-csv <lang> <file> | stats");
      return 2;
  }
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error(`ERROR ${(e as Error).message}`);
  process.exitCode = 1;
}
