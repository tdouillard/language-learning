import fs from "node:fs";
import path from "node:path";
import { loadContent } from "../content/load";
import { planAudio, type Manifest } from "./plan";
import { readConfig, synthesise } from "./piper";

/* `npm run content:audio <lang> [--dry-run]`: generate only missing/changed clips. */

const ROOT = process.cwd();
const AUDIO_DIR = path.join(ROOT, "public", "assets", "audio");
const MANIFEST = "manifest.json";

function main(argv: string[]): number {
  const dry = argv.includes("--dry-run");
  const code = argv.find((a) => !a.startsWith("--"));
  if (!code) throw new Error("usage: content:audio <lang> [--dry-run]");
  const lang = loadContent(path.join(ROOT, "content")).languages[code];
  if (!lang?.language) throw new Error(`unknown language '${code}' (no content/languages/${code}/language.yaml)`);
  const voice = lang.language.tts.piperVoice;
  if (!voice) throw new Error(`content/languages/${code}/language.yaml has no tts.piperVoice`);

  const dir = path.join(AUDIO_DIR, code);
  const manifestPath = path.join(dir, MANIFEST);
  const manifest: Manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};
  const plan = planAudio(
    lang.lexicon.map((s) => s.value),
    voice,
    manifest,
    (concept) => fs.existsSync(path.join(dir, `${concept}.ogg`)),
  );
  console.log(`${code} (${voice}): ${plan.jobs.length} to generate, ${plan.upToDate} up to date`);
  if (dry) {
    plan.jobs.forEach((j) => console.log(`  ${j.reason}: ${j.concept} "${j.text}"`));
    return 0;
  }
  if (!plan.jobs.length) return 0;

  const { config, problems } = readConfig(process.env);
  if (!config) {
    problems.forEach((p) => console.error(`ERROR ${p}`));
    console.error("Install Piper and ffmpeg, set the variables above, or use --dry-run to only list the work.");
    return 1;
  }
  let failed = 0;
  for (const job of plan.jobs) {
    try {
      synthesise(config, voice, job.text, path.join(dir, `${job.concept}.ogg`));
      manifest[job.concept] = job.fingerprint;
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
      console.log(`  ok ${job.concept}`);
    } catch (e) {
      failed++;
      console.error(`  FAIL ${job.concept}: ${(e as Error).message}`);
    }
  }
  return failed ? 1 : 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error(`ERROR ${(e as Error).message}`);
  process.exitCode = 1;
}
