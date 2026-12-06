<p align="center">
  <img src="public/brand-mark.svg" alt="" width="78" height="78">
</p>

<h1 align="center">CineVault</h1>

<p align="center">A cozy place to keep track of movie nights, TV episodes, and the stories you want to watch next.</p>

<p align="center">
  <a href="https://cinevault-three-delta.vercel.app/">Open CineVault</a> ·
  <a href="https://github.com/RYUO-00/CineVault-Public/releases">Releases</a> ·
  <a href="docs/qa/stubs-tonight/README.md">Screenshot gallery</a>
</p>

<p align="center">
  <a href="docs/qa/home-desktop.png"><img src="docs/qa/home-desktop.png" alt="CineVault's desktop home with a featured film and trending movie posters" width="920"></a>
</p>

## What’s inside

- **Tonight** picks up to three titles based on your time, mood, company, and preferred format. It starts with your watchlist.
- **Up Next** shows your next unwatched episode and tracks new air dates for series in your library.
- **Ticket Stubs** turns your watch diary into a wall of collectible tickets. Share an image with notes included only when you choose.
- **Your library** keeps your watchlist, episode progress, ratings, favorites, and collections together.

## A look around

<p align="center">
  <a href="docs/qa/stubs-tonight/diary-after-desktop.png"><img src="docs/qa/stubs-tonight/diary-after-desktop.png" alt="Watch diary with a ticket stub on desktop" width="525"></a>
  <a href="docs/qa/stubs-tonight/printed-ticket-after-mobile.png"><img src="docs/qa/stubs-tonight/printed-ticket-after-mobile.png" alt="A newly printed ticket stub in the mobile log dialog" width="205"></a>
</p>

[Desktop diary](docs/qa/stubs-tonight/diary-after-desktop.png) · [Mobile ticket](docs/qa/stubs-tonight/printed-ticket-after-mobile.png) · [Tonight on mobile](docs/qa/stubs-tonight/tonight-after-mobile.png)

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
