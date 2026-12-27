# Learnings

[![Hub](https://img.shields.io/badge/listed%20on-Hub-5b6cff)](https://tdouillard.github.io/hub/)
[![tests](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Ftdouillard%2Flanguage-learning%2Fbadges%2Ftests.json)](https://github.com/tdouillard/language-learning/actions/workflows/ci.yml)
[![coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Ftdouillard%2Flanguage-learning%2Fbadges%2Fcoverage.json)](https://github.com/tdouillard/language-learning/actions/workflows/ci.yml)
[![CI](https://github.com/tdouillard/language-learning/actions/workflows/ci.yml/badge.svg)](https://github.com/tdouillard/language-learning/actions/workflows/ci.yml)

Pixel-art mini-games to learn languages, in the browser, on phone, tablet and desktop. Members of the Hub sign in with
their Hub account (app id `learnings`).

**Live:** https://learnings.tdouillard.fr/

## Screenshots

| Play (desktop) | Play (phone) |
|---|---|
| ![Play page on desktop](screenshots/play.png) | <img src="screenshots/play-phone.png" alt="Play page on a phone" width="240"> |
| **Pixel Blaster** | **Panel Shuffle** |
| ![Pixel Blaster](screenshots/game-pixel-blaster.png) | ![Panel Shuffle](screenshots/game-panel-shuffle.png) |
| **Evidence Board** | **Spice Rack** |
| ![Evidence Board](screenshots/game-evidence-board.png) | ![Spice Rack](screenshots/game-spice-rack.png) |

## Features

- **20 games** in four themes (video games, comics, thriller, kitchen), each a small pixel-art scene on top of a shared
  mechanic (shooter, runner, typer, doors, chain, cloze, shuffle, catcher, memory, sort, listen and pick, dials, connect,
  timed choice, error spotting, builder).
- **A learning core**: `ts-fsrs` spaced repetition, a path of lessons that unlock with mastery, a placement test, a
  progress page, a test mode and an offline translator.
- **Data-driven languages**: the content is YAML. Adding a language is adding a folder, never engine code. Today: German,
  Dutch and English, with generated audio (Piper).
- **Hub sign-in**: accounts, language and theme come from the Hub kit, like the other apps of the platform.
- **Responsive PWA**: tab bar on phones, side menu from 1024 px, web manifest and service worker.

Stack: React 18, Vite, TypeScript · Pebble (`shared-style-lib`) · Hub kit (`hub/kit`) · PixiJS · `ts-fsrs` · Supabase
(schema `learnings`) · Vitest and Playwright. Hosting: GitHub Pages and the shared free Supabase project.

## Getting started

### Prerequisites

- Node 22+
- git able to read `github:tdouillard/hub` and `github:tdouillard/shared-style-lib` (git dependencies)

### Setup

```sh
git clone https://github.com/tdouillard/language-learning.git
cd language-learning
npm install
cp .env.example .env.local   # then fill it in (see Configuration)
npm run content:build        # generates public/content (not committed)
```

### Run

```sh
npm run dev        # http://localhost:5173
```

Without a Hub sign-in, use the dev-only demo mode: <http://localhost:5173/?demo=1> (seeded in-memory data; add
`&role=admin` or `&role=member`). `/dev/games` is a game playground (dev only).

```sh
npm run build      # content + typecheck + production build into dist/
npm run preview    # serves dist/ on http://localhost:4173
```

### Test

```sh
npm test               # unit tests (Vitest) with coverage (coverage/lcov.info)
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint, zero warnings
npm run content:validate
npm run test:e2e       # Playwright (phone, desktop, pwa); needs `npx playwright install chromium`
```

`test:e2e` starts its own servers on ports 5173 (dev, demo mode) and 4173 (production preview).

### Configuration

Copy `.env.example` to `.env.local`. All app values are public (they end up in the browser).

| Variable | Required | Description |
|---|---|---|
| `LEARNINGS_OAUTH_CLIENT_ID` | For sign-in | Public OAuth client id of the app on the Hub |
| `HUB_URL` | No | Hub address (default `https://hub.tdouillard.fr/`) |
| `SUPABASE_URL` | For sign-in | Shared Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | For sign-in | Publishable (anon) key |
| `PIPER_BIN` | For `content:audio` | Path to the Piper executable |
| `PIPER_VOICES_DIR` | For `content:audio` | Folder with `<voice>.onnx` and `<voice>.onnx.json` |
| `FFMPEG_BIN` | No | ffmpeg executable for WAV to Ogg Vorbis (default `ffmpeg`) |

The demo mode, unit tests and the build work with the app variables empty.

### Content and art commands

| Command | Does |
|---|---|
| `npm run content:validate` / `content:build` / `content:stats` | Validate, build to `public/content`, count content |
| `npm run content:new-language <code>` | Scaffold `content/languages/<code>/` |
| `npm run content:import-csv <lang> <file> [--map col=field]` | Import lexemes from CSV |
| `npm run content:audio <lang> [--dry-run]` | Generate missing or changed word audio with Piper |
| `npm run art:pixelate` / `art:pack` | Art pipeline ([tools/art/README.md](tools/art/README.md)) |
| `npm run format` | Prettier |

### Add a language

Content only; no engine code.

1. `npm run content:new-language es`
2. Edit `content/languages/es/language.yaml`: declare only the grammar features the language has, the article table if
   any, and `tts.piperVoice`.
3. Add lexemes in `lexicon/*.yaml` (link each to a concept in `content/concepts`; set `audio: auto` for generated audio),
   grammar points in `grammar/`, and `curriculum.yaml`.
4. `npm run content:validate`, then `npm run content:build`.
5. Add the language name to the UI locales if it should be selectable as an interface language (`src/i18n`).

### Audio (Piper)

`npm run content:audio <lang>` reads `tts.piperVoice` from `language.yaml` and writes
`public/assets/audio/<lang>/<concept>.ogg` for lexemes with `audio: auto`. Only missing or changed clips are generated; a
`manifest.json` per language records what was synthesised. Piper and ffmpeg are not installed by this repo (see
Configuration). `--dry-run` lists the work without Piper. Check each voice's licence first
([THIRD_PARTY.md](THIRD_PARTY.md)).

## Project structure

```
src/            app: pages, components, services, state, session, learning (FSRS), games, i18n
src/games/      engine, mechanics (pure logic), themes/<theme>/<game>/ (auto-registered scenes)
src/content/    zod schemas and item generators (content to game items)
content/        language content as YAML (the source of truth)
config/         games.json (tuning), learning.json
tools/          content (validate, build, scaffold), art, audio
public/assets/  art atlases, generated audio, CREDITS.md
supabase/       schema SQL (see supabase/README.md)
tests/          unit (Vitest) and e2e (Playwright)
docs/           ops.md (rollout)
screenshots/    README screenshots
```

One frame (`AppFrame`: top bar with the Hub account menu) wraps every state: signed out, no access, loading, first-run
onboarding and the full app.

More: changes and versions in [CHANGELOG.md](CHANGELOG.md) · rollout and ops in [docs/ops.md](docs/ops.md) · database in [supabase/README.md](supabase/README.md) · licences in
[THIRD_PARTY.md](THIRD_PARTY.md) · art credits in [public/assets/CREDITS.md](public/assets/CREDITS.md).

## Contributing

1. Branch from `dev` (the default branch): `feat/<topic>` or `fix/<topic>`. Open the PR into `dev`.
2. `npm test` passes and coverage does not drop.
3. Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).
4. Open a PR with a short description, and a screenshot for UI changes.

Details in [CONTRIBUTING.md](CONTRIBUTING.md). Coding agents: see [AGENTS.md](AGENTS.md).

## License

This repo has no license file. Third-party components and their licences are listed in
[THIRD_PARTY.md](THIRD_PARTY.md).
