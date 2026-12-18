# Ops: registering and rolling out Learnings

Nothing here has been applied. Run the steps in order, from the platform repository (`infra/`) unless noted.
Source of truth: `infra/README.md` section 9.

## 1. Registry entry (`infra/apps.json`)

Add after the `library` entry. Modelled on it; `oauth.clientId`/`devClientId` are left out because `oauth:clients` creates them.

```json
{
  "id": "learnings",
  "name": "Learnings",
  "schema": "learnings",
  "defaultAccess": "allow",
  "defaultRole": "member",
  "protectLastAdmin": false,
  "adminsSeeProfiles": false,
  "repo": "tdouillard/learnings",
  "checkout": "Learnings",
  "hub": {
    "name": { "en": "Learnings", "fr": "Learnings", "de": "Learnings" },
    "description": {
      "en": "Learn languages with pixel-art mini-games",
      "fr": "Apprenez les langues avec des mini-jeux en pixel art",
      "de": "Sprachen lernen mit Pixel-Art-Minispielen"
    },
    "icon": "book",
    "kind": "app"
  },
  "ci": { "environment": "core-db" },
  "oauth": {
    "redirectUris": ["https://learnings.tdouillard.fr/auth/callback", "https://learnings.tdouillard.fr/auth/callback.html"],
    "devRedirectUris": ["http://localhost:5173/auth/callback", "http://localhost:5173/auth/callback.html"],
    "repoVariable": "LEARNINGS_OAUTH_CLIENT_ID"
  },
  "rlsProbe": { "schema": "learnings", "path": "/rest/v1/learnings_app_flags?select=key&limit=1" },
  "smoke": []
}
```

Check before use: the repo name (`tdouillard/learnings` is a guess), the icon (pick one from `hub/src/icons.js`; `book` is
the library's), and whether `core-db` is the right environment. Name and description are the plan's wording.

## 2. Prerequisites (once)
- Platform SQL applied (`ciam.sql`, `shared.sql`, `admin.sql`): `npm run db:setup` in `infra/` (needs `.env`).
- Wildcard CNAME, verified zone and GitHub verified domain exist (`infra/README.md` section 7): no DNS step per app.
- GitHub repository `tdouillard/learnings` created (public, as the other apps, so it has environments) with Pages source =
  GitHub Actions, and the `core-db` environment limited to the `main` branch.

## 3. Rollout

```bash
cd infra
npm run apps:check                                   # validates apps.json
npm run rollout -- app:add learnings --dry-run       # review the plan
npm run rollout -- app:add learnings                 # apps:sync, supabase:schemas, oauth:clients, domains:add, pages:domain, smoke
node scripts/apps.js hub-registry --hub ../hub       # writes the hub's apps list; keep real client ids
cd ../hub && npm test                                # then commit hub/apps.json
```

`app:add` may stop at `smoke` or `pages:domain` (HTTPS pending, or the schema not applied yet); re-run it, every step is idempotent.

## 4. Repository configuration (in the Learnings repository)
- Variables (Settings > Secrets and variables > Actions > Variables), all public values:
  `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `LEARNINGS_OAUTH_CLIENT_ID` (`oauth:clients` offers to set the last one).
- Environment `core-db` secrets: `SUPABASE_DB_HOST`, `SUPABASE_DB_USER`, `SUPABASE_DB_PASSWORD`.
- Repository secret `SHARED_DEPS_TOKEN`: fine-grained PAT owned by tdouillard, Contents + Pull requests (read/write) on this
  repository, the hub and shared-style-lib.
- Push `main`: `ci.yml`, then `db.yml` (applies `supabase/schema.sql`), `deploy-pages.yml`.

## 5. Order that works
1. Registry entry + `app:add` (creates the `ciam.apps` row and exposes the schema).
2. Push the repo; run `db` manually once (or push a change under `supabase/`). The schema must exist before `rlsProbe` can pass.
3. Re-run `npm run rollout -- app:add learnings` to pass `smoke`.
4. Sign in on `https://learnings.tdouillard.fr` and on localhost with a user who has the app and one who does not
   (expect `<hub-no-access>`). Give yourself the admin role in the platform Access section to see the Admin tab.

## Not verified
Commands and field names are taken from `infra/README.md` and the `library` entry; none was run.
