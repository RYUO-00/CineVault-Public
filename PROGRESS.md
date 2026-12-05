# Project status

## Ticket Stubs and Tonight

- Ticket Stubs and Tonight were reviewed on `feature/stubs-and-tonight`. Supabase recorded the production ticket migration as `20261205114135` before the app release. Existing diary and library row checksums matched before and after the migration.
- Ticket details save atomically with the viewing and optional library rating. The diary retains editing and removal, filters by type, mood and rewatch, and exports the three new fields. Ticket-image endpoints require the owner's session. The PNG omits companions and venue, and includes notes only when selected.
- The Tonight picker ranks watchlist and on-hold items first. It looks up subscription, free and ad-supported providers for the account's region and labels availability from TMDB and JustWatch. The signed-in Home's airing strip considers the 24 most recently added eligible series. Continue watching shows up to six tracked series and keeps its episode titles hidden when the spoiler setting is enabled.
- See the [before and after browser captures](docs/qa/stubs-tonight/README.md).
- Lint, TypeScript, 15 unit tests and an optimized build passed. All SQL migrations and both rollback-only SQL suites passed on an isolated PostgreSQL 18 database. The browser checks used that database through local PostgREST with disposable auth fixtures. They covered ticket printing, both PNG dimensions, the note opt-in, anonymous image protection, Continue Watching, spoiler reveal, Tonight ranking and rerolls, the offline shell, and the title Open Graph PNG.
- The public browser regressions and library rollback test passed. In the authenticated reruns, watchlist, diary, episodes, account isolation, classification and library search passed. The optimized run created a collection and added a title, then TMDB returned a matching failure at the legacy import step. A separate browser session confirmed that watchlist removal and the compact layout preference persisted after the legacy test timed out. The entire legacy suite remains unverified in a single run.
- The quiet mobile Lighthouse rerun used an optimized local build. Performance scored 67 on Home, 54 on the movie title and 69 on the series title. All three scored 100 for automated accessibility and recorded zero CLS. The 90 performance target remains open. A full manual WCAG audit was outside this verification.

### Applying the migration when ready

1. In the Supabase dashboard, open the intended project and confirm the project reference. Use a development project for the first application.
2. Open **SQL Editor → New query** and run the complete [ticket stub migration](supabase/migrations/20261205125500_ticket_stubs.sql) once. The migration adds nullable columns and the authenticated `log_ticket` function. Its existing table policies apply to the new columns.
3. Confirm the three columns in **Table Editor → watch_events** and confirm that RLS is enabled. On a disposable development database, run [the ticket SQL test](supabase/tests/ticket_stubs.sql) as the database administrator. It rolls back its fixtures. Verify a real sign-in on a development app, log a watch, and confirm that account can export its stub.
4. Production already has this migration under its Supabase-recorded version `20261205114135`. For future CLI pushes, reconcile the remote migration history with the repository filenames before pushing schema changes.

## Cozy Cinema release

- The redesign was reviewed locally before the production release. The home uses live TMDB shelves and a labelled starter catalog fallback, with a bundled lead image for the featured carousel.
- The shared theme uses warm aubergine, peach and lavender with Geist and Bricolage Grotesque. Mint marks completed items. The library keeps separate watchlist and viewing status controls and uses logged regular-season episodes for progress.
- The refreshed [browser captures](docs/qa/README.md) cover nine screens at 1440 and 390 pixels. Text and action contrast was sampled on the new surfaces, and the artwork scrims and both viewport sizes were visually reviewed.
- Lint, TypeScript, all 11 unit tests and the local optimized build passed. Playwright verified public discovery, live search, keyboard and touch workflows, install icons and the offline fallback. The guarded library test passed optimistic updates, persisted status and rollback. The signed-out home also showed its three labelled starter shelves when run without a TMDB token.
- The existing authentication suite requires two dedicated, empty QA accounts. This environment has one eligible account, which is used by the guarded library test. The personal account is excluded.
- Live TMDB connectivity was intermittent during the development-server browser run, including upstream connection resets and a local search response of 503. Live search passed on retry against the local optimized build. Production performance and a full accessibility audit were outside this local verification.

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


## CineVault 2.0 preview

### Audit and design

- Confirmed category overlap in the original discovery and library filters. Confirmed that the original watchlist and completion status shared one field. Confirmed that the original watched-movie total ignored undated imports and that the activity-year control only filtered some charts.
- Compared three design directions internally. A full-bleed screening room favored artwork, a compact card catalog favored scan speed, and a print-inspired editorial archive favored orientation and typography. Selected the editorial archive. It uses a warm paper feature, a two-level masthead and a focused mobile bottom bar.
- Rendered the live public home, catalog, title and authentication routes with Playwright. Checked protected-route redirects and looked for page errors and horizontal overflow. Mobbin access requires a plan upgrade. The Playwright and Chrome DevTools MCP connectors were unavailable, so browser work used the installed Playwright package and Chrome DevTools Protocol.

### Implemented

- First-class Movies, TV Series and Anime destinations, category links in personal views, original-title library search, URL filters, compact list and density controls, and saved layout preferences.
- A personal home with actual watching, diary, favorites, watchlist and collection data. Public home artwork is a single bundled responsive still.
- Independent watchlist and viewing status, quick favorites, bulk collection editing, release calendar, private search scopes, anime overrides and spoiler-conscious episode checklists.
- Statistics distinguish unique titles, dated log entries, tracked episodes, rewatches and known viewing time. All-time counts include completed imports, whose dates and episode progress remain unknown.
- Migration `archive_library` is additive to existing user data. Supabase recorded version `20261204160913`. All 258 pre-existing rows matched their original fingerprint afterwards. Across the imported library, 166 records have movie IDs, 92 have TV IDs, zero have duplicate keys, zero lack an artwork path and zero have dated watch events.
- The two Word documents contain 268 nonempty lines. Normalizing years and season notation produced 228 unique exact matches per line with no media-type discrepancies. A further 14 lines had a close textual match and 26 remain ambiguous by text alone. No matches were reassigned. Automatic classification of the stored metadata places 12 titles in Anime. The source also groups the Korean animated series Lookism with anime, and its library category can be corrected using the override.
- Rollback-only fixtures verified independent watchlist state, bulk collection writes, category overrides, unaired-episode exclusion and cross-account isolation.

### Verification and review gaps

- The local production build, TypeScript, lint and 11 unit tests passed. Four authenticated Playwright scenarios exercised the private flows. A post-test check found that the first supplied login belonged to the personal account. The approved fixture cleanup restored the original library fingerprint and the Poster grid preference. The suite now checks both accounts are distinct and empty before any fixture writes. The Vercel preview build and protected route smoke checks passed.
- The public browser audit and seven viewport checks are documented with the before-and-after screenshots in [CineVault 2.0 browser verification](docs/qa/v2/README.md). Chrome timing varied under host load, and this run did not establish the requested LCP target or measure field INP.
- Confirmed-account tests covered login and persistence. A new signup confirmation and password reset through the inbox were not verified.
- Regional release calendars remain dependent on available TMDB dates. Older saved rows can have unknown runtime. Upcoming episode lookup checks up to 16 tracked or saved series per view.
- Personal correction applies to classification. Exact TMDB replacements for ambiguous imported records still need manual review.


## December 5 cinema workspace

- Replaced the centered archive shell with a desktop sidebar, fluid content pane, and mobile navigation. Rebuilt the library toolbar and card interactions, integrated detail artwork into the page background, and made viewing status visible and optimistic.
- Reproduced the production status defect in a separate QA account. The closed dropdown was always controlled by the empty placeholder value. The new card persists status and restores the previous value when a save fails.
- The protected Vercel preview is ready for review. See the [browser verification and screenshots](docs/qa/cinema/README.md) and the [design direction](docs/design-direction.md).
