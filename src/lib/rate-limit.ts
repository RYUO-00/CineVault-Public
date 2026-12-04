import "server-only";

const buckets = new Map<string, { expires: number; count: number }>();
const period = 60_000;
export function rateLimited(key: string, max: number) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (bucket && bucket.expires > now) {
    bucket.count++;
    return bucket.count > max;
  }
  if (buckets.size >= 2000) {
    for (const [id, entry] of buckets) if (entry.expires <= now) buckets.delete(id);
    if (buckets.size >= 2000) return true;
  }
  buckets.set(key, { expires: now + period, count: 1 });
  return false;
}
