/* The UI language: chosen in Settings (kept in localStorage), else the Hub's language, else English. */
import { useSyncExternalStore } from "react";
import { FALLBACK_LANG, isUiLang, resolveLang } from "./messages";
import type { UiLang } from "./dictionary";

export const UI_LANG_KEY = "learnings.uiLang";

type Fallback = () => unknown;
let hubFallback: Fallback = () => undefined;
const listeners = new Set<() => void>();

/* The app registers how to read the Hub's language preference (kept out of here so the loader stays pure). */
export function setHubLangFallback(fn: Fallback): void {
  hubFallback = fn;
}

function stored(): string | null {
  try {
    return globalThis.localStorage?.getItem(UI_LANG_KEY) ?? null;
  } catch {
    return null; /* storage blocked */
  }
}

export function getUiLang(): UiLang {
  const own = stored();
  if (isUiLang(own)) return own;
  let hub: unknown;
  try {
    hub = hubFallback();
  } catch {
    hub = undefined;
  }
  return isUiLang(hub) ? hub : FALLBACK_LANG;
}

export function setUiLang(lang: string): UiLang {
  const next = resolveLang(lang);
  try {
    globalThis.localStorage?.setItem(UI_LANG_KEY, next);
  } catch {
    /* storage blocked: the change still applies for this page */
  }
  for (const l of [...listeners]) l();
  return next;
}

/* Calls back after setUiLang, a change in another tab, or a Hub preference change reported via notifyUiLang. */
export function subscribeUiLang(callback: () => void): () => void {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === UI_LANG_KEY) callback();
  };
  globalThis.addEventListener?.("storage", onStorage);
  return () => {
    listeners.delete(callback);
    globalThis.removeEventListener?.("storage", onStorage);
  };
}

/* For the Hub's own language change (profile menu): tells subscribers to re-read. */
export function notifyUiLang(): void {
  for (const l of [...listeners]) l();
}

export function useUiLang(): UiLang {
  return useSyncExternalStore(subscribeUiLang, getUiLang, () => FALLBACK_LANG);
}
