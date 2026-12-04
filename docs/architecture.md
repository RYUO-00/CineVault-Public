# Architecture and database

CineVault uses the Next.js App Router for public routes and server-rendered personal pages. Client components handle the search dialog, animated hero, optimistic tracking, charts and import review. Server actions, route handlers and Supabase RPCs handle data changes. TMDB credentials stay in `src/lib/tmdb.ts`, a server-only module.

## Data model

| Relation | Responsibility |
| --- | --- |
| `profiles` | Owner profile, appearance, locale and library preferences. |
| `library` | One row per account and TMDB type/ID, with status, priority, favorite, nullable rating and private notes. |
| `watch_events` | Dated movie, episode and rewatch records. Runtimes can be unknown. Library removal preserves diary entries. |
| `episode_progress` | Current watched markers linked to their original viewing events. Only released episodes with known air dates are accepted by bulk tracking. |
| `collections` and `collection_items` | Owner-specific collections and unique memberships. A composite foreign key prevents cross-owner membership. |

Title snapshots retain enough real metadata to render private records without TMDB lookups per card. IDs are always qualified by movie or TV type. The TMDB client fetches credit and episode metadata on demand. Public catalogs use revalidation, while authenticated routes use session cookies and uncached queries. The service worker caches build assets and an offline shell only.

All exposed tables have owner policies for select, insert, update and delete. Viewing mutations run transactionally and serialize per account and title. Event UUIDs and unique progress keys make ordinary retries idempotent. The authenticated account deletion wrapper checks for recent password authentication before deleting the caller. The privileged helper is in a private schema.

Library pages use database sorting, filtering and pagination. The import parser reads CSV, JSON, TXT and DOCX with file and expansion limits. The review requires explicit confirmation, and composite keys make repeats safe. A date is recorded only when the source includes it. JSON export includes library and diary entries. Reimport processes titles and supported library metadata, and does not restore complete diary history or episode progress.

Search and import have per-instance request limits. Database operations rely on Supabase session validation and RLS. Add a shared limiter if deployment traffic requires a global quota.
