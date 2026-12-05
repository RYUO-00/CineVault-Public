import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";

export const connected = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
export async function database() {
  if (!connected()) return null;
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) { try { values.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch { /* Proxy refreshes read-only render requests. */ } },
    },
  });
}
export const identity = cache(async () => {
  if (!(await cookies()).getAll().some(cookie => cookie.name.startsWith("sb-"))) return { db: null, userId: null, email: null };
  const db = await database();
  if (!db) return { db: null, userId: null, email: null };
  const { data } = await db.auth.getClaims();
  return { db, userId: data?.claims.sub ?? null, email: data?.claims.email ?? null };
});

export const profile = cache(async () => {
  const { db, userId } = await identity();
  if (!db || !userId) return null;
  const { data } = await db.from("profiles").select("*").eq("user_id", userId).maybeSingle();
  return data;
});
