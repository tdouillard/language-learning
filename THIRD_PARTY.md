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
| Piper voices | **Per voice, check each one** | Each voice has its own licence (e.g. `de_DE-thorsten-medium`). Verify the model card before generating, and record it in `public/assets/CREDITS.md`. Some voices restrict commercial use or require attribution. |

Generated audio is covered by the licence of the voice that produced it.

## Dev-only (not shipped)
| Package | Licence | Use |
|---|---|---|
| pngjs, @types/pngjs | MIT | PNG decode/encode in `tools/art` |
| @axe-core/playwright (axe-core) | MPL-2.0 | Accessibility checks in `tests/e2e`. Test-only, not bundled or shipped; unmodified, so the file-level copyleft has no effect on this repo. |
| Vite, Vitest, TypeScript, ESLint, Prettier, tsx, Playwright | MIT / Apache-2.0 | Build and test tooling |

OKLab conversion follows Bjorn Ottosson's public-domain reference. Palettes in `tools/art/palettes` are original.
Licence texts for npm packages are in `node_modules/<pkg>/LICENSE`.
