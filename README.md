# CineVault

CineVault is a responsive personal movie and TV tracker. Browse TMDB, build a watchlist, track episodes, and keep a private diary, ratings and collections.

[Open CineVault](https://cinevault-three-delta.vercel.app)

## Run locally

1. Install Node.js 22 or newer and run `npm ci`.
2. Copy `.env.example` to `.env.local`. Set the Supabase URL, publishable key and TMDB v4 read access token. Set the site URL to the origin used for Auth redirects.
3. Apply the SQL migrations in order to a dedicated Supabase project. If you use the Supabase CLI, run `supabase link --project-ref <ref>` and `supabase db push`.
4. Run `npm run dev` and open [localhost:3000](http://localhost:3000).

Without TMDB credentials, home and search show a small, labeled starter catalog of real titles. Full metadata, live rankings, episode tracking and match imports require TMDB. Signed-in features require Supabase.

## Verification

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. For browser checks, install Chromium with `npx playwright install chromium`, then run `npm run test:e2e`. Use two dedicated, confirmed Supabase test accounts for private flows. See [testing](docs/testing.md) for fixture variables, browser coverage and the database isolation check.

## Deploy

Deploy as a Next.js application on Vercel with the checked-in lockfile. Configure the public Supabase URL and publishable key plus the sensitive TMDB token separately in each environment. Set the production site URL in Vercel and add the intended callback URLs under Supabase Auth URL Configuration. Configure a custom SMTP sender before enabling public email signup or password recovery. See [deployment](docs/deployment.md) for details.

[Architecture and database](docs/architecture.md) · [Design direction](docs/design-direction.md) · [Screenshots](docs/qa/README.md) · [Performance measurements](docs/qa/performance.md) · [Project status](PROGRESS.md)
