# CineVault 2.0 browser verification

## Screenshots

| Viewport | Before | After |
| --- | --- | --- |
| 1440px desktop | [Production](before-1440.png) | [CineVault 2.0](after-1440.png) |
| 390px mobile | [Production](before-390.png) | [CineVault 2.0](after-390.png) |

Captured the signed-out homepage in Chrome using Playwright and the Chrome DevTools Protocol. Before is the live production deployment. After is the local production build with the final committed headline and sign-in CSS applied during capture. Direct Playwright access to the protected preview reached Vercel's login. The Vercel connector authenticated and verified the hosted preview separately.

## Measured timing

These are individual unthrottled Chrome navigation samples on a Windows host. Playwright tests were active during some samples. The after screenshots used local server responses and applied the final sizing CSS after navigation. The measurements include that test overhead and do not establish a network-equivalent speed improvement.

| Page | Viewport | TTFB | LCP | CLS |
| --- | ---: | ---: | ---: | ---: |
| Production home | 1440px | 4.115 s | 47.516 s | 0.032 |
| Production home | 390px | 0.820 s | 4.588 s | 0.022 |
| Local redesign home | 1440px | 0.229 s | 4.028 s | 0.051 |
| Local redesign home | 390px | 0.062 s | 17.148 s | 0.038 |

Other local redesign samples ranged from 0.500 s to 13.192 s LCP. CLS remained below 0.1 in all seven samples. The headline and document fit at 360, 390, 430, 768, 1024, 1440 and 1920px. Chrome reported no page exceptions in those samples. A comparable Lighthouse score and field INP were unavailable for the protected build. The recorded runs do not establish the requested LCP target.

## Coverage

- The production build, TypeScript and lint passed. All 11 unit tests passed, including import parser and title classification coverage.
- Four authenticated Playwright scenarios passed against the local production build. They covered sign-in and session persistence, independent watchlist and watched status, classification override, account-scoped search, episode progress, rating and diary, collection creation and adding titles, duplicate import detection, exports and preference persistence. A post-test check identified the first login as the personal account. The approved fixture cleanup preserved all 258 originals and unrelated activity. The tests now verify that both accounts are distinct and empty before writing fixtures.
- Supabase rollback-only fixtures additionally covered atomic bulk collection edits, releasing season zero episodes, excluding unaired episodes and preventing cross-account reads and writes.
- The protected hosted preview served the new homepage, the anime film catalog and live search. Anonymous library access redirected to sign-in. The production URL continued to show the original homepage.
- New mailbox-based signup verification and recovery were outside the confirmed-account browser run.
