# AGENTS.md

Learnings: pixel-art mini-games web app to learn languages. App id: `learnings`. Live at https://learnings.tdouillard.fr/.

## Commands
- Install: `npm install` (git dependencies `hub` and `shared-style-lib`), then `npm run content:build` (generates the gitignored `public/content`)
- Run: `npm run dev` (port 5173); without sign-in open `/?demo=1` (dev only, seeded data, `&role=admin|member`)
- Test: `npm test` (Vitest with coverage; must pass before every commit), also `npm run typecheck`, `npm run lint` and `npm run content:validate`
- E2E: `npm run test:e2e` (Playwright; starts its own servers on ports 5173 and 4173)
- Lint / format: `npm run lint` (zero warnings) / `npm run format` (Prettier)
- Build: `npm run build` (content + typecheck + Vite build)

## Stack and layout
- React 18 + Vite + TypeScript, Pebble (`shared-style-lib`), Hub kit (`hub/kit`) for sign-in, Supabase schema `learnings`
  (`supabase/schema.sql`, rules in `supabase/README.md`), PixiJS for games, `ts-fsrs` for scheduling.
- `src/` app; `src/games/` engine, mechanics and `themes/<theme>/<game>/`; `src/content/` zod schemas and generators;
  `content/` YAML language content; `config/` tuning; `tools/` content, art and audio CLIs; `tests/unit` and `tests/e2e`.
- Config: `.env.local` from `.env.example` (public values only); see the README, *Configuration*.

## Conventions
- Default branch is `dev`: branch from `dev`, open PRs into `dev` (there is no `main`).
- Conventional Commits, one topic per PR.
- Every change users can notice adds a version at the top of `CHANGELOG.md` in the same commit or PR (feature = minor, fix = patch; docs, CI and internal changes need none) and sets it in `package.json` and `package-lock.json`.
- Each new entry is also translated into `CHANGELOG.fr.md`, `CHANGELOG.de.md` and `CHANGELOG.nl.md` in the same commit or PR: the same versions, dates, sections and item count (the CI check reads them).
- No new dependency without a reason in the PR.
- *Example first*: before building a new system, show one concrete example (interface / data entry / flow) and wait for approval.
- *Mockups for anything visual*: one self-contained `mockups/<topic>/index.html`, under ~200 lines, no dependencies, tokens in
  `:root`. Get approval before the real implementation.
- Source files stay under 300 lines. No magic numbers: tuning lives in data/config.
- Check licences before adding any third-party asset (record it in `THIRD_PARTY.md`). No copyrighted likenesses (no Mario,
  no Dave the Diver characters, art or music — inspiration is pacing and touch-friendly UX only).
- State plainly what is untested.

## Restrictions
- No Google services (no Google Fonts CDN, Firebase, Google TTS/Translate, Analytics). Only free and open-source libraries/APIs.
- Free hosting only (GitHub Pages + the existing free Supabase project).
- Intuitive UI: one primary action per screen, tap targets >= 44 px (`--pb-tap`), a visible "Play" call to action everywhere.
- Language content is data-driven and generic: adding a language means adding a content folder, never engine code.
- Responsive: phone, tablet, desktop. Pebble nav is a bottom tab bar on phones and a sidebar from 1024 px.
- Platform rule: only `infra/apps.json` names apps; never hard-code the app id in hub/platform code.
- UI strings live in `src/i18n` (en, fr, de, nl); no hard-coded text in components.
- Strict CSP: no inline scripts or styles in `index.html`.

## Don't
- Don't remove the Hub badge from the README: it lists the repo on the Hub.
- Don't commit secrets (`.env.local` is gitignored; only public values belong in the env files).
- Don't commit generated output: `public/content/`, `dist/`, `coverage/`.

## Verification
- Before finishing: `npm run typecheck`, `npm run lint`, `npm test`.
- After a UI change: refresh `screenshots/`.
