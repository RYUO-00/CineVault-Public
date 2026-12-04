# Deployment

1. Create or select a dedicated Supabase project. Apply the migrations in `supabase/migrations` and run the isolation test in an approved development environment.
2. Link the source to a Next.js Vercel project. Use Node.js 22 or a compatible newer version. Use `npm ci` and the committed lockfile.
3. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Store `TMDB_API_READ_ACCESS_TOKEN` as a sensitive variable. Choose development, preview and production scopes deliberately.
4. Set `NEXT_PUBLIC_SITE_URL` to the environment's canonical origin. In Supabase Authentication → URL Configuration, set the site URL and add its exact `/auth/confirm` callback and the local callback. Add a specific preview callback while testing. Keep the allowlist scoped to intended deployments.
5. Add custom SMTP at Supabase Authentication and verify signup, confirmation and recovery using controlled test addresses. The default sender is restricted to authorized team addresses.
6. Deploy a protected preview. Check the build log, home, live search, movie and episode tracking, account redirects and the manifest.
7. Publish production once preview verification and public account configuration pass. Verify the production URL and repeat a public and signed-in smoke test.

The PWA requires HTTPS outside localhost. Navigate offline after loading online once to verify the fallback. PWA icons and service-worker scripts are shipped with the source. Account features use Supabase Auth and keep email verification intact.

## CineVault project origins

Use the stable preview alias when testing email links so the browser keeps the auth cookie from the request. The callback uses a `next` query parameter. Restrict any wildcard needed to accept that query to the exact origin and callback prefix.

| Environment | Canonical origin |
| --- | --- |
| Local | `http://localhost:3000` |
| Preview | `https://cinevault-git-codex-preview-kkkks-projects-342ca5a0.vercel.app` |
| Production | `https://cinevault-three-delta.vercel.app` |
