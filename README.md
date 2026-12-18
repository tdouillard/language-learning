# Learnings

Pixel-art mini-games to learn languages (app id `learnings`, https://learnings.tdouillard.fr/).
React 18 + Vite + TypeScript, Pebble styling, Hub sign-in, PixiJS games, `ts-fsrs` scheduling, Supabase schema `learnings`.
Working rules: `AGENTS.md`. Current state and gaps: `HANDOVER.md`. Ops: `docs/ops.md`. Licences: `THIRD_PARTY.md`.

## Setup
1. `cp .env.example .env.local` and fill it in.
2. `npm install` (`hub` and `shared-style-lib` are git dependencies; git must be able to read them).
3. `npm run dev`, open http://localhost:5173/. Dev-only: `/dev/games` (game playground), `/?demo=1` (no login; `&role=admin|member`).

| Variable | Meaning |
|---|---|
| `LEARNINGS_OAUTH_CLIENT_ID` | Public OAuth client id of the app on the Hub |
| `HUB_URL` | Hub address (default `https://hub.tdouillard.fr/`) |
| `SUPABASE_URL` | Shared Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable (anon) key |

## Commands
| Command | Does |
|---|---|
| `npm run dev` / `build` / `preview` | Vite dev server, production build, preview |
| `npm run typecheck` / `lint` / `test` | Checks (run all three before finishing) |
| `npm run test:e2e` / `format` | Playwright, Prettier |
| `npm run content:validate` | Validate all content (errors fail, warnings do not) |
| `npm run content:build` | Build content JSON into `public/content` |
| `npm run content:new-language <code>` | Scaffold `content/languages/<code>/` |
| `npm run content:import-csv <lang> <file> [--map col=field]` | Import lexemes from CSV |
| `npm run content:stats` | Content counts |
| `npm run content:audio <lang> [--dry-run]` | Generate missing/changed word audio with Piper |
| `npm run art:pixelate` / `art:pack` | Art pipeline (`tools/art/README.md`) |

## Structure
```
src/            app: pages, components, services, state, session, learning (FSRS), games, i18n
src/games/      engine, mechanics (pure logic), themes/<theme>/<game>/index.ts (auto-registered scenes)
src/content/    zod schemas + item generators (content -> game items)
content/        language content as YAML (the source of truth)
config/         games.json (tuning), learning.json
tools/          content (validate/build/scaffold), art, audio
public/assets/  art atlases, generated audio, CREDITS.md
supabase/       schema SQL (not yet applied)
tests/unit/     vitest
```

## Add a language
Content only; no engine code.
1. `npm run content:new-language es`
2. Edit `content/languages/es/language.yaml`: declare only the grammar features the language has, the article table if any,
   and `tts.piperVoice`.
3. Add lexemes in `lexicon/*.yaml` (link each to a concept in `content/concepts`; set `audio: auto` for generated audio),
   grammar points in `grammar/`, and `curriculum.yaml`.
4. `npm run content:validate`, then `npm run content:build`.
5. Add the language name to the UI locales if it should be selectable as an interface language (`src/i18n`).

## Audio (Piper)
`content:audio <lang>` reads `tts.piperVoice` from `language.yaml` and writes `public/assets/audio/<lang>/<concept>.ogg` for
lexemes with `audio: auto`. Only missing or changed clips (voice or lemma changed) are generated; a `manifest.json` per
language records what was synthesised. Piper and ffmpeg are not installed by this repo. Set:
- `PIPER_BIN`: path to the piper executable
- `PIPER_VOICES_DIR`: folder with `<voice>.onnx` and `<voice>.onnx.json`
- `FFMPEG_BIN`: optional, defaults to `ffmpeg` (WAV to Ogg Vorbis)

Use `--dry-run` to list the work without Piper. Check each voice's licence first (`THIRD_PARTY.md`).

## Status
All 20 declared games have scenes; content is A1 food vocabulary for de, nl, en. Not verified anywhere: real Supabase, real
hub sign-in, deployment, portrait layouts, audio generation, translator model download. See `HANDOVER.md`.
