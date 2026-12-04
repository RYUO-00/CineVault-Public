"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { requireIdentity } from "@/lib/private";
import { getDetail } from "@/lib/tmdb";

const dataSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500),
  cover_url: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(500)]),
  sort_order: z.enum(["added", "title", "released"]),
});

export async function saveCollection(form: FormData) {
  const { db, userId } = await requireIdentity("/collections");
  const id = z.uuid().safeParse(form.get("id"));
  const path = id.success ? "/collections/" + id.data : "/collections";
  const data = dataSchema.safeParse({ name: form.get("name"), description: form.get("description"), cover_url: form.get("cover_url"), sort_order: form.get("sort_order") });
  if (!data.success) redirect(path + "?notice=invalid");
  const result = id.success ?
    await db.from("collections").update(data.data).eq("id", id.data).eq("user_id", userId).select("id").single() :
    await db.from("collections").insert({ user_id: userId, ...data.data }).select("id").single();
  if (result.error) redirect(path + "?notice=" + (result.error.code === "23505" ? "duplicate" : "error"));
  redirect("/collections/" + result.data.id + "?notice=saved");
}

export async function changeCollection(form: FormData) {
  const { db, userId } = await requireIdentity("/collections");
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) redirect("/collections?notice=invalid");
  const path = "/collections/" + id.data;
  if (form.get("operation") === "delete") {
    if (form.get("confirm") !== "on") redirect(path + "?notice=invalid");
    const { error } = await db.from("collections").delete().eq("id", id.data).eq("user_id", userId);
    redirect(error ? path + "?notice=error" : "/collections?notice=deleted");
  }
  const item = z.string().regex(/^(movie|tv):\d{1,10}$/).safeParse(form.get("media"));
  if (!item.success) redirect(path + "?notice=invalid");
  const [media_type, rawId] = item.data.split(":") as ["movie" | "tv", string];
  const tmdb_id = Number(rawId);
  const key = { user_id: userId, collection_id: id.data, media_type, tmdb_id };
  if (form.get("operation") === "remove") {
    const { error } = await db.from("collection_items").delete().match(key);
    redirect(path + "?notice=" + (error ? "error" : "removed"));
  }
  const { data } = await db.from("library").select("media").eq("user_id", userId).eq("media_type", media_type).eq("tmdb_id", tmdb_id).maybeSingle();
  const title = data?.media || await getDetail(media_type, tmdb_id).catch(() => null);
  if (!title) redirect(path + "?notice=invalid");
  const { error } = await db.from("collection_items").upsert({ ...key, media: title }, { onConflict: "user_id,collection_id,media_type,tmdb_id", ignoreDuplicates: true });
  redirect(path + "?notice=" + (error ? "error" : "added"));
}
