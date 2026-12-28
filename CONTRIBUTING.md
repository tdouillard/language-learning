# Contributing

## Workflow
1. Branch from `dev` (the default branch): `feat/<topic>`, `fix/<topic>`, `docs/<topic>` or `chore/<topic>`. Open the PR into `dev`.
2. Keep one topic per PR.
3. Before pushing, run:
   ```sh
   npm run typecheck
   npm run lint
   npm test                 # unit tests with coverage; coverage must not drop
   npm run content:validate # when content/ changed
   ```
   Run `npm run test:e2e` for changes to pages, navigation or games (CI runs it on every PR).
4. Commit with [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `chore:`, `ci:`,
   `test:`, `refactor:`.
5. Open a PR with a short description; add a screenshot for UI changes and refresh `screenshots/` if the README ones are
   out of date.

## Rules
- New dependencies or third-party assets need a reason in the PR and a licence check (`THIRD_PARTY.md`,
  `public/assets/CREDITS.md`). Free and open source only, no Google services.
- Visual changes start with a mockup (`mockups/<topic>/index.html`, not committed) and an approval.
- UI text goes in `src/i18n` (en, fr, de, nl).
- A change users can notice adds a version at the top of `CHANGELOG.md` (feature = minor, fix = patch) and sets it in `package.json` and `package-lock.json`. Docs, CI and internal changes need none. CI checks this. Each new entry is also translated into `CHANGELOG.fr.md`, `CHANGELOG.de.md` and `CHANGELOG.nl.md` in the same commit (the same version, date, sections and item count); CI checks the translations too.
- Languages are content: add them with `npm run content:new-language <code>`, never with engine code.
- Database changes go in `supabase/schema.sql`, additive and idempotent (see `supabase/README.md`).
- Never commit secrets. The env files hold public values only.

The full working rules for humans and coding agents are in [AGENTS.md](AGENTS.md).
