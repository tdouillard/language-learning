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

export interface AudioEnv {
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

  const stop = () => {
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
      if (url) {
        try {
          const el = createAudio(url);
          el.volume = volume;
          current = el;
          await el.play();
          return "file";
        } catch {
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
