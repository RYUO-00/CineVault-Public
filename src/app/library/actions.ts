"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireIdentity } from "@/lib/private";
import { localPath } from "@/lib/paths";

export async function bulkLibrary(form: FormData) {
  const next = localPath(form.get("next"));
  const { db } = await requireIdentity(next);
  const selection = z.array(z.string().regex(/^(tv|movie):\d{1,10}$/)).min(1).max(48).safeParse(form.getAll("selection"));
  const status = z.enum(["watchlist","watching","on_hold","dropped","clear"]).safeParse(form.get("status"));
  const url = new URL(next, "https://cinevault.local");
  if (!selection.success || !status.success) {
    url.searchParams.set("notice", "select");
    redirect(url.pathname + url.search);
  }
  const { error } = await db.rpc("bulk_library_status", { p_keys: selection.data, p_status: status.data === "clear" ? null : status.data });
  if (!error) {
    revalidatePath("/library");
    revalidatePath("/watchlist");
  }
  url.searchParams.set("notice", error ? "error" : "updated");
  redirect(url.pathname + url.search);
}
