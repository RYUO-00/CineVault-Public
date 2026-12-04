# Project status

## Implemented

- Responsive Next.js interface for home, search, discovery, movie and series details, library, watchlist, diary, collections, import and export, statistics, profile, and account screens.
- Dedicated Supabase project with versioned migrations, private owner policies, transactional viewing operations, statistics and account deletion.
- Live TMDB credentials configured locally and in Vercel. Real metadata returned from TMDB during integration checks.
- PWA manifest, original install icons and an offline fallback that serves no private data.

## Verified so far

- Dedicated Git repository initialized in the CineVault folder.
- Supabase migrations applied. The SQL test passed cross-account reads and writes, another account's collection membership, and exclusion of unaired episodes.
- Local production builds passed. Live search returned TMDB movie and series records. The bundled feature backdrop decoded at both desktop and mobile widths.
- The application recorded a movie viewing, rating and individual and bulk episode progress for a dedicated test account. The database reported ten released episodes tracked after the tested bulk action.
- Production dependency audit reported zero vulnerabilities.
- The private GitHub repository is `RYUO-00/CineVault`. The GitHub-backed Vercel staging build returned 200 for home, search, a movie detail and the PWA manifest.
- Signup and recovery emails reached disposable inboxes through the configured SMTP sender. Both used the production callback URL. The app exchanged their codes, accepted a password reset and verified the replacement password through a new sign-in.
- Account deletion was exercised through Settings using a disposable account. Sign-in failed after deletion.
- The production website passed public home, featured artwork, series details, sign-in, private library, sign-out and anonymous route protection checks.
- Chromium verified touch search, series navigation, install assets and offline fallback on production. The layout had no horizontal overflow at the seven requested widths.
- Password fields have a visibility toggle. Chromium verified keyboard reveal and touch conceal on sign-in, signup and password reset without changing the entered value.

## Release

- [Public production site](https://cinevault-three-delta.vercel.app)
- [Protected staging site](https://cinevault-git-codex-preview-kkkks-projects-342ca5a0.vercel.app)
- [Browser screenshots](docs/qa/README.md) and [performance measurements](docs/qa/performance.md)
- The deployed home page scored 47 for mobile performance and 100 for accessibility in Lighthouse. LCP was 5.52 seconds and CLS was 0. The performance and LCP goals remain open.

## Environment-dependent work

- The preview's signup email redirected to the Supabase site origin. Production signup and recovery use the verified production callback. The preview requires a matching redirect allowlist entry to test email signup there.
- Vercel initially assigned the first source upload to production before verification. The project was paused and all deployment URLs were protected during the subsequent checks.
- After the production callback and build checks passed, production was opened to visitors. Staging still uses Vercel Authentication.
- Mobbin returned a paid-plan requirement. No screenshots were available through the connector.
- Google OAuth requires supplied Google credentials. Email and password authentication are implemented.
- Supabase's security advisor flagged leaked-password protection as disabled. The post-migration performance advisor reported unused indexes on the small QA dataset.
- The full Playwright runner was interrupted after some local runs stalled. Focused Chromium, database, and deployed browser checks supplied the verification recorded above.
