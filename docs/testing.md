# Tests and QA

- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` run the static suite, unit suite and production compilation.
- `npx playwright install chromium` installs the browser for `npm run test:e2e`. For installed Chrome, provide `CINEVAULT_CHROME_CHANNEL=chrome`. To test an existing server, set `CINEVAULT_TEST_URL` to its origin. A working TMDB token is required for live catalog tests.
- For private flows, supply two dedicated confirmed test users through `CINEVAULT_QA_EMAIL_1`, `CINEVAULT_QA_PASSWORD_1`, `CINEVAULT_QA_EMAIL_2` and `CINEVAULT_QA_PASSWORD_2`. Use an empty first account for deterministic statistics and imports. The test suite creates watch events and collections.
- For screenshot capture, set `CINEVAULT_CAPTURE=1`. The public screenshot test writes the home, discovery, movie, series and account pages at desktop and mobile widths to `docs/qa`.
- Run `supabase/tests/rls.sql` in a dedicated development project. The transaction rolls back its rows. SQL assertions cover visibility, cross-user changes and collection membership, release-date filtering, and derived statistics.

Production verification, performance measurements and environment limitations are recorded in PROGRESS.md.
