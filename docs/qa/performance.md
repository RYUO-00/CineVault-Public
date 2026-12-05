# Performance measurements

Lighthouse 13.0.1 ran on Chromium against the production build on Windows. The lab used mobile simulation with 150 ms RTT, about 1.6 Mbps downstream throughput and 4× CPU slowdown. Browser QA was also active on the machine during the local runs.

| Page | Performance | Accessibility | LCP | CLS | Total blocking time |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home, local production build | 43 | 100 | 6.16 s | 0.000 | 3.66 s |
| Movie detail, local production build | 33 | 100 | 7.43 s | 0.001 | 2.95 s |
| Home, public Vercel deployment | 47 | 100 | 5.52 s | 0.000 | 1.49 s |

The runs fell short of the requested performance and LCP targets. The measured layout shift and automated accessibility scores met their targets. Field INP remains unmeasured.

The home page streams catalog shelves after rendering the feature, serves pre-sized desktop and mobile artwork, and loads search and motion code on demand. The movie detail route still waits for live TMDB metadata when that record needs revalidation. JavaScript execution and rendering under CPU throttling also contributed to blocking time.

## Ticket Stubs and Tonight local build

Mobile Lighthouse measurements from the quiet rerun on December 5, 2026. The production site was outside this run.

| Page | Performance | Accessibility | LCP | CLS | Total blocking time |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home | 67 | 100 | 7.3 s | 0 | 270 ms |
| Interstellar | 54 | 100 | 7.4 s | 0 | 880 ms |
| Severance | 69 | 100 | 7.7 s | 0 | 250 ms |

The feature image now starts from a responsive preload. Title pages stream series episodes separately from the hero. The mobile lab scores remain below 90.
