import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/* Shells out to the Piper binary (MIT) and ffmpeg (WAV -> Ogg Opus). Neither is bundled or installed by this repo. */

export const ENV_PIPER = "PIPER_BIN";
export const ENV_VOICES = "PIPER_VOICES_DIR";
export const ENV_FFMPEG = "FFMPEG_BIN";

export interface PiperConfig {
  piper: string;
  voicesDir: string;
  ffmpeg: string;
}

/** Mono, 24 kHz, 24 kbit/s Opus in Ogg: a single word is ~3-6 KB. */
export const OPUS_BITRATE = "24k";
export const OPUS_RATE = "24000";
export function FFMPEG_ARGS(wav: string, out: string): string[] {
  return ["-y", "-loglevel", "error", "-i", wav, "-ac", "1", "-ar", OPUS_RATE, "-c:a", "libopus", "-b:a", OPUS_BITRATE, "-application", "voip", out];
}

/** Returns the config, or the list of problems (so the CLI can print one clear message). */
export function readConfig(env: NodeJS.ProcessEnv): { config?: PiperConfig; problems: string[] } {
  const problems: string[] = [];
  const piper = env[ENV_PIPER];
  const voicesDir = env[ENV_VOICES];
  if (!piper) problems.push(`${ENV_PIPER} is not set (path to the piper executable, https://github.com/rhasspy/piper)`);
  else if (!fs.existsSync(piper)) problems.push(`${ENV_PIPER} points to a missing file: ${piper}`);
  if (!voicesDir) problems.push(`${ENV_VOICES} is not set (folder holding <voice>.onnx and <voice>.onnx.json)`);
  else if (!fs.existsSync(voicesDir)) problems.push(`${ENV_VOICES} points to a missing folder: ${voicesDir}`);
  if (problems.length) return { problems };
  return { config: { piper: piper!, voicesDir: voicesDir!, ffmpeg: env[ENV_FFMPEG] || "ffmpeg" }, problems };
}

export function voiceModel(cfg: PiperConfig, voice: string): string {
  return path.join(cfg.voicesDir, `${voice}.onnx`);
}

/** Synthesises one clip to `outOgg`. Throws with the tool's stderr on failure. */
export function synthesise(cfg: PiperConfig, voice: string, text: string, outOgg: string): void {
  const model = voiceModel(cfg, voice);
  if (!fs.existsSync(model)) throw new Error(`voice model not found: ${model}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "learnings-piper-"));
  const wav = path.join(tmp, "clip.wav");
  try {
    const p = spawnSync(cfg.piper, ["--model", model, "--output_file", wav], { input: text, encoding: "utf8" });
    if (p.error) throw p.error;
    if (p.status !== 0) throw new Error(`piper failed: ${p.stderr}`);
    fs.mkdirSync(path.dirname(outOgg), { recursive: true });
    const f = spawnSync(cfg.ffmpeg, FFMPEG_ARGS(wav, outOgg), { encoding: "utf8" });
    if (f.error) throw f.error;
    if (f.status !== 0) throw new Error(`ffmpeg failed: ${f.stderr}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
