# Third-party notices

Free and open-source only. Check a licence before adding anything here. No Google services.

## Shipped in the app
| Component | Licence | Use |
|---|---|---|
| React / React DOM | MIT | UI |
| PixiJS | MIT | Game rendering |
| ts-fsrs | MIT | Spaced-repetition scheduling (FSRS) |
| zod | MIT | Content and data schemas |
| yaml | ISC | Content parsing (build time) |
| @huggingface/transformers (transformers.js) | Apache-2.0 | In-browser translator runtime |
| Opus-MT models (Helsinki-NLP) | CC-BY-4.0 | Translator models; attribution required, shown in the app |
| @tanstack/react-query, react-router | MIT | Data fetching, routing |
| shared-style-lib (Pebble), hub | Project-internal | Styling, sign-in |

## Content and audio sources
| Source | Licence | Use |
|---|---|---|
| kaikki.org / Wiktionary extracts | CC-BY-SA 4.0 | Optional word data. Share-alike applies to content derived from it; credit Wiktionary contributors. |
| Piper TTS (rhasspy/piper) | MIT | Dev-time tool that generates `public/assets/audio`. Not shipped. |
| Piper voices | **Per voice, check each one** | Model cards read on 2026-12-18 (rhasspy/piper-voices). Record every new voice in `public/assets/CREDITS.md`. |
| `de_DE-mls-medium`, `nl_NL-mls-medium` | CC-BY 4.0 (Multilingual LibriSpeech, openslr.org/94; trained from scratch) | German and Dutch clips. Redistribution allowed; **attribution required** (see CREDITS). |
| `en_US-ljspeech-medium` | Public domain (LJ Speech, keithito.com; trained from scratch) | English clips. |

Rejected voices: `en_US-lessac-medium` (dataset under the Blizzard 2013 *research* licence, per-organisation, no redistribution grant);
libritts_r, thorsten low/high and kathleen are fine-tuned from lessac/ryan (research / NC-SA lineage). `de_DE-thorsten-medium` is CC0 but
needs Piper >= 1.5 (GPL); the MIT 2023.11.14-2 binary cannot run it. `en_US-ryan`, `hfc_female`, `en_GB-alan`: non-commercial.

Generated audio is covered by the licence of the voice that produced it. Piper binary used: 2023.11.14-2 (MIT). Clips: mono Ogg Opus 24 kbit/s.

## Dev-only (not shipped)
| Package | Licence | Use |
|---|---|---|
| pngjs, @types/pngjs | MIT | PNG decode/encode in `tools/art` |
| @axe-core/playwright (axe-core) | MPL-2.0 | Accessibility checks in `tests/e2e`. Test-only, not bundled or shipped; unmodified, so the file-level copyleft has no effect on this repo. |
| Vite, Vitest, TypeScript, ESLint, Prettier, tsx, Playwright | MIT / Apache-2.0 | Build and test tooling |

OKLab conversion follows Bjorn Ottosson's public-domain reference. Palettes in `tools/art/palettes` are original.
Licence texts for npm packages are in `node_modules/<pkg>/LICENSE`.
