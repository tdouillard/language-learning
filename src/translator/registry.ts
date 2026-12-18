import { createContentLoader } from "../content/loader";
import type { Translator } from "../content/types";
import { TRANSLATOR_CONFIG } from "./config";
import { modelsOf, type Hop } from "./pivot";

/* The registry ships with the built content (translator.json); null when the course pack has none. */
export function loadRegistry(loader = createContentLoader()): Promise<Translator | null> {
  return loader.translator();
}

export function approxDownloadMb(hops: Hop[]): number {
  return modelsOf(hops).length * TRANSLATOR_CONFIG.approxModelMb;
}

export function hasConsent(storage: Pick<Storage, "getItem"> = localStorage): boolean {
  try {
    return storage.getItem(TRANSLATOR_CONFIG.consentStorageKey) === "1";
  } catch {
    return false;
  }
}

export function saveConsent(storage: Pick<Storage, "setItem"> = localStorage): void {
  try {
    storage.setItem(TRANSLATOR_CONFIG.consentStorageKey, "1");
  } catch {
    /* private mode: the user is simply asked again next time */
  }
}
