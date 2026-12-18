import { t } from "../../../i18n";
import type { AudioPlayer, AudioSource, PlayRequest } from "../../engine/audio";

/**
 * Text alternative for game audio. Cues that are only audible (a spoken word the player must choose from) get:
 *  - `silent`: true when playback produced no sound (audio off, no voice, no file) so the scene can show the text, and
 *  - an aria-live region announcing the same text and the correct/wrong outcome to assistive tech.
 * It never touches the audio player's settings: "audio off" simply makes `play()` resolve to "none".
 */
export class Captions {
  private region: HTMLElement | null = null;
  private _silent = false;

  constructor(doc: Document | null = typeof document === "undefined" ? null : document) {
    if (!doc?.body) return;
    const el = doc.createElement("div");
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.setAttribute("data-game-captions", "");
    // Visually hidden, still exposed to screen readers. CSSOM writes are allowed under the strict CSP.
    Object.assign(el.style, {
      position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap",
    });
    doc.body.appendChild(el);
    this.region = el;
  }

  /** True when the last `speak` made no sound: show the caption text on screen. */
  get silent(): boolean { return this._silent; }

  /** Forget the last cue (call when a new item appears). */
  reset(): void { this._silent = false; }

  /** Play through `audio`; if nothing is audible, flag `silent` and announce `caption` (default: the spoken text). */
  async speak(audio: AudioPlayer, req: PlayRequest, caption: string | undefined = req.text): Promise<AudioSource> {
    const source = await audio.play(req);
    this._silent = source === "none";
    if (this._silent && caption) this.say(t("games.caption.heard", { text: caption }));
    return source;
  }

  /** Announce the outcome of an answer (the on-screen check/cross icons are the visual equivalent). */
  outcome(correct: boolean, answer?: string): void {
    if (correct) this.say(t("games.caption.correct"));
    else this.say(answer ? t("games.caption.wrong", { answer }) : t("games.caption.wrongNoAnswer"));
  }

  say(text: string): void {
    if (this.region) this.region.textContent = text;
  }

  destroy(): void {
    this.region?.remove();
    this.region = null;
  }
}
