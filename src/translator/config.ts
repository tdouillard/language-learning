/* Tuning for the translator; model ids and pairs live in content/translator.yaml. */
export const TRANSLATOR_CONFIG = {
  /** Approximate download per quantized Opus-MT model, shown before the user consents. */
  approxModelMb: 80,
  maxInputChars: 5000,
  attributionUrl: "https://huggingface.co/Helsinki-NLP",
  licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
  consentStorageKey: "learnings.translator.consent",
} as const;
