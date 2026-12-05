"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { requireIdentity } from "@/lib/private";
import { today } from "@/lib/media";
import { stubDetails } from "@/lib/stubs";

export async function editEvent(form: FormData) {
  const { db, userId } = await requireIdentity("/diary");
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) redirect("/diary?notice=invalid");
  const type = form.get("operation");
  if (type === "delete") {
    const { error } = await db.from("watch_events").delete().eq("id", id.data).eq("user_id", userId);
    redirect("/diary?notice=" + (error ? "error" : "removed"));
  }
  const date = z.iso.date().safeParse(form.get("date"));
  const note = z.string().max(6000).safeParse(form.get("notes"));
  const fieldsProvided = ["companions", "venue", "mood"].some(key => form.has(key));
  const details = stubDetails.safeParse({ companions: form.get("companions") ?? "", venue: form.get("venue") ?? "", mood: form.get("mood") ?? "" });
  if (!date.success || date.data > today() || !note.success || !details.success) redirect("/diary?notice=invalid");
  const { data: existing, error: readError } = await db.from("watch_events").select("watched_at").eq("id", id.data).eq("user_id", userId).maybeSingle();
  if (!existing || readError) redirect("/diary?notice=error");
  const utc = new Date(existing.watched_at).toISOString();
  const watched_at = utc.startsWith(date.data) ? existing.watched_at : date.data + utc.slice(10);
  const { error } = await db.from("watch_events").update({ watched_at, notes: note.data, ...(fieldsProvided ? details.data : {}) }).eq("id", id.data).eq("user_id", userId);
  redirect("/diary?notice=" + (error ? "error" : "saved"));
}
