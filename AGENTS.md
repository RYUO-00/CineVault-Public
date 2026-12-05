# CineVault conventions

- Build with the Next.js App Router, strict TypeScript and the committed npm lockfile.
- Keep TMDB credentials server-side. Scope every private database operation to the authenticated user and keep RLS enabled.
- Treat a film or series as a pair of TMDB ID and media type. Keep episode progress and watch events distinct.
- Keep shared color, typography and spacing tokens in the global stylesheet. Verify desktop, keyboard and touch workflows.
- Run lint, type checks, unit tests and relevant browser tests before committing. Record environment-dependent gaps in PROGRESS.md.
- Deploy requested CineVault changes to the production site at https://cinevault-three-delta.vercel.app/ by default after verification, unless the user requests a different release target.
