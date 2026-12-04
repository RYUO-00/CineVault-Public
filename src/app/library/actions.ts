"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireIdentity } from "@/lib/private";
import { localPath } from "@/lib/paths";

function libraryReturn(form: FormData) {
  const url = new URL(localPath(form.get("next")), "https://cinevault.local");
  return url.pathname === "/library" ? url : new URL("/library", url);
}

function returnWith(url: URL, notice: string): never {
  url.searchParams.set("notice", notice);
  redirect(url.pathname + url.search);
}

export async function bulkLibrary(form: FormData) {
  const url = libraryReturn(form);
  const { db } = await requireIdentity(url.pathname + url.search);
  const selection = z.array(z.string().regex(/^(tv|movie):[1-9]\d{0,8}$/)).min(1).max(48).safeParse(form.getAll("selection"));
  const status = z.enum(["", "watching", "on_hold", "dropped", "clear"]).safeParse(form.get("status") || "");
  const collection = z.union([z.literal(""), z.uuid()]).safeParse(form.get("collection") || "");
  if (!selection.success || !status.success || !collection.success || (!status.data && !collection.data)) returnWith(url, "select");
  const { error } = await db.rpc("edit_archive_selection", { p_keys: selection.data, p_status: status.data || null, p_collection: collection.data || null });
  if (!error) {
    revalidatePath("/library");
    revalidatePath("/collections");
  }
  returnWith(url, error ? "error" : "updated");
}

export async function saveLibraryLayout(form: FormData) {
  const url = libraryReturn(form);
  const { db, userId } = await requireIdentity(url.pathname + url.search);
  const preferences = z.object({
    library_view: z.enum(["grid", "list"]), library_density: z.enum(["comfortable", "dense"]),
    library_sort: z.enum(["added", "title", "rating", "released", "watched", "community", "runtime", "status"]),
  }).safeParse({ library_view: form.get("view"), library_density: form.get("density"), library_sort: form.get("sort") });
  if (!preferences.success) returnWith(url, "error");
  const { error } = await db.from("profiles").upsert({ user_id: userId, ...preferences.data }, { onConflict: "user_id" });
  returnWith(url, error ? "error" : "saved");
}
