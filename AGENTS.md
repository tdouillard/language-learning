# Learnings — working rules

Pixel-art mini-games web app to learn languages. App id: `learnings`. Stack: React 18 + Vite + TypeScript, Pebble
(`shared-style-lib`), Hub kit (`hub/kit`) for sign-in, Supabase schema `learnings`, PixiJS for games, `ts-fsrs` for scheduling.

## Conventions
- *Example first*: before building a new system, show one concrete example (interface / data entry / flow) and wait for approval.
- *Mockups for anything visual*: one self-contained `mockups/<topic>/index.html`, under ~200 lines, no dependencies, tokens in
  `:root`. Get approval before the real implementation.
- Source files stay under 300 lines. No magic numbers: tuning lives in data/config.
- Check licences before adding any third-party asset. No copyrighted likenesses (no Mario, no Dave the Diver characters, art or
  music — inspiration is pacing and touch-friendly UX only).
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

## Commands
`npm run dev`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
