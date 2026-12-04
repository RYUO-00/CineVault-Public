"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { requireIdentity } from "@/lib/private";

const profile = z.object({
  display_name: z.string().trim().max(60), avatar_url: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(500)]),
  language: z.string().regex(/^[a-z]{2}$/), region: z.string().regex(/^[A-Z]{2}$/),
  appearance: z.enum(["dark","dim"]), library_view: z.enum(["grid","list"]),
  library_sort: z.enum(["added","title","rating","released","watched","community","runtime","status"]),
  library_density: z.enum(["comfortable","dense"]).optional(),
});
export async function saveProfile(form: FormData) {
  const { db, userId } = await requireIdentity("/settings");
  const data = profile.safeParse(Object.fromEntries(form.entries()));
  if (!data.success) redirect("/settings?error=invalid");
  const { error } = await db.from("profiles").upsert({ user_id: userId, ...data.data }, { onConflict: "user_id" });
  redirect(error ? "/settings?error=save" : "/settings?saved=1");
}
export async function deleteAccount(form: FormData) {
  const { db, email } = await requireIdentity("/settings");
  const password = z.string().min(8).max(128).safeParse(form.get("password"));
  if (form.get("confirmation") !== "DELETE" || !password.success || !email) redirect("/settings?error=delete");
  const { error: authError } = await db.auth.signInWithPassword({ email, password: password.data });
  if (authError) redirect("/settings?error=delete");
  const { error } = await db.rpc("delete_my_account");
  if (error) redirect("/settings?error=delete");
  await db.auth.signOut({ scope: "local" });
  redirect("/");
}
