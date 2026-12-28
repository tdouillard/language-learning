/* Texts of <hub-changelog>, the "What's new" panel of the settings page. The Hub kit has them in en, fr and de (it uses those
   when no labels are given). Dutch is not in the kit: it is given here, with every key the element uses. */
import type { UiLang } from "./dictionary";

const DUTCH = {
  version: "Versie {version}",
  whatsNew: "Wat is er nieuw",
  new: "Nieuw",
  fixed: "Opgelost",
  showOlder: "Oudere versies tonen",
  close: "Sluiten",
  loading: "Laden…",
  failed: "De lijst kon niet worden geladen.",
  retry: "Opnieuw proberen",
  dot: "nieuwe versie",
};

export type ChangelogLabels = Partial<typeof DUTCH>;

/* The labels to pass the element for a language: none for en, fr and de (the kit's own texts), Dutch for nl. */
export function changelogLabels(lang: UiLang): ChangelogLabels {
  return lang === "nl" ? DUTCH : {};
}
