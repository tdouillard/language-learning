# Learnings

Pixel-art mini-games to learn languages, in the browser, on phone, tablet and desktop.
Live at <https://learnings.tdouillard.fr/> (app id `learnings`).

![Play page on desktop](docs/screenshots/play.png)

| Phone | Signed out |
|---|---|
| <img src="docs/screenshots/play-phone.png" alt="Play page on a phone" width="240"> | <img src="docs/screenshots/signed-out.png" alt="Sign-in screen" width="520"> |

## What it is
- **20 games** in four themes (video games, comics, thriller, kitchen), each a small pixel-art scene on top of a shared
  mechanic (shooter, runner, typer, doors, chain, cloze, shuffle, catcher, memory, sort, listen and pick, dials, connect,
  timed choice, error spotting, builder).
- **A learning core**: `ts-fsrs` spaced repetition, a path of lessons that unlock with mastery, a placement test, a progress
  page, a test mode and an offline translator.
- **Data-driven languages**: the content is YAML. Adding a language is adding a folder, never engine code.
  Today: German, Dutch and English, with generated audio (Piper).
- **Hub sign-in**: accounts, language and theme come from the Hub kit, like the other apps of the platform.

| Pixel Blaster | Panel Shuffle |
|---|---|
| ![Pixel Blaster](docs/screenshots/game-pixel-blaster.png) | ![Panel Shuffle](docs/screenshots/game-panel-shuffle.png) |
| **Evidence Board** | **Spice Rack** |
| ![Evidence Board](docs/screenshots/game-evidence-board.png) | ![Spice Rack](docs/screenshots/game-spice-rack.png) |

## Stack
React 18, Vite, TypeScript · Pebble (`shared-style-lib`) · Hub kit (`hub/kit`) · PixiJS · `ts-fsrs` · Supabase (schema
`learnings`) · Vitest and Playwright. Hosting: GitHub Pages and the existing free Supabase project.

## Quick start
1. `cp .env.example .env.local` and fill it in.
2. `npm install` (`hub` and `shared-style-lib` are git dependencies; git must be able to read them).
3. `npm run content:build`, then `npm run dev` and open <http://localhost:5173/>.

Dev only: `/dev/games` (game playground) and `/?demo=1` (no login, seeded data; add `&role=admin` or `&role=member`).

| Variable | Meaning |
|---|---|
| `LEARNINGS_OAUTH_CLIENT_ID` | Public OAuth client id of the app on the Hub |
| `HUB_URL` | Hub address (default `https://hub.tdouillard.fr/`) |
| `SUPABASE_URL` | Shared Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable (anon) key |

`npm run build` builds the content first (`public/content` is generated and not committed).

## Commands
| Command | Does |
|---|---|
| `npm run dev` / `build` / `preview` | Dev server, production build (content included), preview |
| `npm run typecheck` / `lint` / `test` | Checks (run all three before finishing) |
| `npm run test:e2e` / `format` | Playwright, Prettier |
| `npm run content:validate` / `build` / `stats` | Validate, build to `public/content`, count content |
| `npm run content:new-language <code>` | Scaffold `content/languages/<code>/` |
| `npm run content:import-csv <lang> <file> [--map col=field]` | Import lexemes from CSV |
| `npm run content:audio <lang> [--dry-run]` | Generate missing or changed word audio with Piper |
| `npm run art:pixelate` / `art:pack` | Art pipeline (`tools/art/README.md`) |

## Project layout
```
src/            app: pages, components, services, state, session, learning (FSRS), games, i18n
src/games/      engine, mechanics (pure logic), themes/<theme>/<game>/ (auto-registered scenes)
src/content/    zod schemas and item generators (content to game items)
content/        language content as YAML (the source of truth)
config/         games.json (tuning), learning.json
tools/          content (validate, build, scaffold), art, audio
public/assets/  art atlases, generated audio, CREDITS.md
supabase/       schema SQL
tests/          unit (Vitest) and e2e (Playwright)
docs/           ops.md (rollout), screenshots
```

App structure: one frame (`AppFrame`: top bar with the Hub account menu) wraps every state, signed out, no access, loading,
first-run onboarding and the full app (tab bar on phones, side menu from 1024 px).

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
lexemes with `audio: auto`. Only missing or changed clips are generated; a `manifest.json` per language records what was
synthesised. Piper and ffmpeg are not installed by this repo. Set:
- `PIPER_BIN`: path to the piper executable
- `PIPER_VOICES_DIR`: folder with `<voice>.onnx` and `<voice>.onnx.json`
- `FFMPEG_BIN`: optional, defaults to `ffmpeg` (WAV to Ogg Vorbis)

`--dry-run` lists the work without Piper. Check each voice's licence first (`THIRD_PARTY.md`).

## More
Working rules: `AGENTS.md` · Rollout and ops: `docs/ops.md` · Licences: `THIRD_PARTY.md` · Art credits: `public/assets/CREDITS.md`.
