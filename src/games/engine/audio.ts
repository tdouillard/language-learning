export type AudioSource = "file" | "speech" | "none";

export interface PlayRequest { url?: string; text?: string; lang: string }

export interface AudioPlayer {
  play(req: PlayRequest): Promise<AudioSource>;
  stop(): void;
  setEnabled(on: boolean): void;
  setVolume(volume: number): void;
}

export interface VoiceLike { name: string; lang: string; localService: boolean }

/** Only on-device voices: never a voice that streams text to a network TTS. */
export function pickLocalVoice<T extends VoiceLike>(voices: readonly T[], lang: string): T | null {
  const want = lang.toLowerCase();
  const local = voices.filter((v) => v.localService);
  return (
    local.find((v) => v.lang.toLowerCase().replace("_", "-") === want) ??
    local.find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === want.split("-")[0]) ??
    null
  );
}

/** Generated urls are relative ("assets/audio/de/x.ogg"): anchor them to the app base, never to the current route. */
export function resolveAudioUrl(url: string, base: string = import.meta.env?.BASE_URL ?? "/"): string {
  if (/^([a-z][a-z0-9+.-]*:|\/)/i.test(url)) return url;
  const b = base.endsWith("/") ? base : `${base}/`;
  return b + url.replace(/^\.\//, "");
}

/**
 * Loads a clip as a blob (plain GET, so the service worker never sees a Range request) and rejects anything that
 * is not audio: a missing file is often answered with index.html and status 200.
 */
export async function fetchClip(url: string, fetchFn: typeof fetch = fetch): Promise<Blob> {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`audio ${res.status}`);
  const blob = await res.blob();
  const type = (res.headers.get("content-type") || blob.type || "").toLowerCase();
  if (!/^(audio|application\/ogg)/.test(type)) throw new Error("not audio");
  return blob;
}

export interface AudioEnv {
  base?: string;
  /** Resolves a (resolved) url to something an <audio> element can play; default: fetch -> blob -> object URL. */
  loadClip?: (url: string) => Promise<string>;
  createAudio?: (url: string) => HTMLAudioElement;
  synth?: SpeechSynthesis | null;
  createUtterance?: (text: string) => SpeechSynthesisUtterance;
}

export function createAudioPlayer(opts: { enabled?: boolean; volume?: number } = {}, env: AudioEnv = {}): AudioPlayer {
  let enabled = opts.enabled ?? true;
  let volume = opts.volume ?? 1;
  let current: HTMLAudioElement | null = null;
  const synth = env.synth !== undefined ? env.synth : typeof speechSynthesis !== "undefined" ? speechSynthesis : null;
  const createAudio = env.createAudio ?? ((u: string) => new Audio(u));
  const createUtterance = env.createUtterance ?? ((t: string) => new SpeechSynthesisUtterance(t));

  const clips = new Map<string, Promise<string>>();
  const loadClip = env.loadClip ?? ((u: string) => {
    let p = clips.get(u);
    if (!p) {
      p = fetchClip(u).then((b) => URL.createObjectURL(b));
      p.catch(() => clips.delete(u)); // retry later (offline, then online)
      clips.set(u, p);
    }
    return p;
  });
  let ticket = 0;

  const stop = () => {
    ticket++;
    current?.pause();
    current = null;
    synth?.cancel();
  };

  const speak = (text: string, lang: string): AudioSource => {
    if (!synth) return "none";
    const voice = pickLocalVoice(synth.getVoices(), lang);
    if (!voice) return "none";
    const u = createUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.volume = volume;
    synth.speak(u);
    return "speech";
  };

  return {
    async play({ url, text, lang }) {
      if (!enabled) return "none";
      stop();
      const mine = ticket;
      if (url) {
        try {
          const src = await loadClip(resolveAudioUrl(url, env.base));
          if (mine !== ticket) return "none"; // superseded or stopped while loading
          const el = createAudio(src);
          el.volume = volume;
          current = el;
          await el.play();
          return "file";
        } catch {
          if (mine !== ticket) return "none";
          current = null; // missing/blocked file: fall through to local speech
        }
      }
      return text ? speak(text, lang) : "none";
    },
    stop,
    setEnabled(on) { enabled = on; if (!on) stop(); },
    setVolume(v) { volume = Math.min(1, Math.max(0, v)); if (current) current.volume = volume; },
  };
}
