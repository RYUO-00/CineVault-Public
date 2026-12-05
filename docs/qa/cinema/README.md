# CineVault redesign verification

The [protected preview](https://cinevault-git-codex-preview-kkkks-projects-342ca5a0.vercel.app/) serves commit `a94c245`. Vercel returned the redesigned home, a movie detail, upcoming TV, and the installable manifest. A signed-out library request returned the sign-in redirect. The Playwright MCP browser reached Vercel’s authentication gate, so the connector checked the hosted app and the local Playwright browser executed the interaction tests. The production alias still resolves to `7e8bdde`.

## Before and after

| Page | Desktop | Mobile |
| --- | --- | --- |
| Library | [Before](library-before-desktop.png) · [After](library-after-desktop.png) | [Before](library-before-mobile.png) · [After](library-after-mobile.png) |
| Title detail | [Before](detail-before-1440.png) · [After](detail-after-1440.png) | [Before](detail-before-390.png) · [After](detail-after-390.png) |
| Home | [Before](home-before-1440.png) · [After](home-after-1440.png) | [Before](home-before-390.png) · [After](home-after-390.png) |
| Discover | [Before](discover-before-1440.png) · [After](discover-after-1440.png) | [Before](discover-before-390.png) · [After](discover-after-390.png) |
| Account | [Before](account-before-1440.png) · [After](account-after-1440.png) | [Before](account-before-390.png) · [After](account-after-390.png) |

The library images use temporary fixtures in a guarded QA account. The mobile library capture predates moving the view selector into More filters. The desktop captures show the sidebar and full-width workspace.

## Status defect and regression

Production pinned the controlled dropdown to an empty string, so React selected “Change status” after a successful save. Playwright reproduced this against a temporary Severance entry, and Supabase confirmed that the database had stored On hold. The replacement initializes from the persisted status, updates immediately, allows one in-flight mutation per card, rolls back on failure, and refreshes the route after success.

The status browser regression covers the initial status, immediate feedback, protection against rapid duplicate submission, refresh, title detail, watchlist, filters, statistics, isolation from another title, simulated failure, retry, and mobile use. Five discovery cases exercise the incompatible Movies and Airing now combination, upcoming and airing TV, and both Anime formats.

The first configured login matched the personal account and was excluded before authentication. The second login was checked against that account and required an empty library, diary and collections before seeding. Fixtures were removed using their exact test note and owner. The Supabase transaction tests confirmed RLS and rolled back their temporary data. The personal account had 261 titles, including the 258 imported titles. The release has no database or authentication migrations.

## Design evaluation

| Weight | Evidence |
| --- | --- |
| Visual craftsmanship · 25% | The detail backdrop runs to the content edges. The mobile fade and the tint below the desktop hero were corrected after screenshot review. |
| Responsive layout · 20% | Playwright checked the requested ten viewport dimensions. The detail workspace measured 2,309 CSS pixels wide at a 2,560-pixel viewport. The compact library retains two poster columns at 360 pixels in comfortable mode. |
| Interaction · 20% | A card shows its current viewing status. Title actions open a keyboard-accessible dialog that becomes a bottom sheet on mobile. Selection indicators appear in Select mode. |
| Original identity · 15% | Slate surfaces, blue actions and a quiet rail carry through the catalog, library and detail pages. The chosen direction is documented in the [design notes](../../design-direction.md). |
| Reliability · 10% | Build, lint, TypeScript, 11 unit tests, targeted browser regressions and rollback-only data isolation checks covered the release paths. |
| Rendering and accessibility · 10% | Mobile Lighthouse Accessibility scored 100 on the local movie-detail page. DevTools observed zero CLS in both desktop detail traces. The sample sizes and environments limit what the comparison establishes. |

## Performance

| Unthrottled Chrome detail trace | LCP | CLS |
| --- | ---: | ---: |
| Public production, Oppenheimer | 0.93 s | 0.00 |
| Local production build, Oppenheimer | 2.07 s | 0.00 |

Both traces used a cache-bypassed reload, 1× CPU and no network throttling. Public production and localhost are different delivery environments. The local trace identified about 472 kB of potentially oversized artwork and 994 ms of LCP render delay.

Lighthouse 12.8.2 used its simulated mobile profile against the local production build. The title detail scored **33 performance** and **100 accessibility**, with **6.96 s LCP**, **0.00 CLS**, and **3.83 s total blocking time**. Style and layout were the largest reported main-thread category. The run fell short of the mobile performance and LCP targets. Field INP and a controlled frame-rate comparison remain unavailable.

The supplied references were available for visual review. Mobbin research remained unavailable under the connected plan. The preview preserves the existing authentication email configuration. Mailbox-based flows were outside this frontend regression.

One local rerun lost its Next.js server during navigation. A later cold Discover load timed out in the development harness. The protected staging smoke checks and the completed focused browser runs provide separate evidence for the release paths.
