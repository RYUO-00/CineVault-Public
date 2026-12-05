import { z } from "zod";
import { today } from "./media";

export const moods = ["cozy", "hyped", "teary", "laughing", "scared", "thoughtful", "bored", "inspired"] as const;
export type Mood = typeof moods[number];
export const moodIcons: Record<Mood, string> = { cozy: "☕", hyped: "⚡", teary: "◈", laughing: "☺", scared: "☾", thoughtful: "◌", bored: "…", inspired: "✦" };
export const stubDetails = z.object({
  companions: z.string().trim().max(120).transform(value => value || null),
  venue: z.string().trim().max(80).transform(value => value || null),
  mood: z.union([z.enum(moods), z.literal("")]).transform(value => value || null),
});
export const watchInput = stubDetails.extend({
  event: z.uuid(),
  date: z.iso.date().refine(date => date <= today(), "Pick today or an earlier date."),
  notes: z.string().trim().max(280).regex(/^[^\r\n]*$/, "Use a single line for the note."),
  rewatch: z.boolean(),
  rating: z.number().min(.5).max(10).multipleOf(.5).nullable(),
  episode: z.object({ season: z.number().int().min(0).max(10000), number: z.number().int().positive().max(10000) }).optional(),
});

export function stubSeat(id: string) {
  let hash = 2166136261;
  for (const letter of id) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  const value = hash >>> 0;
  return { row: "ABCDEFGH"[value % 8], seat: String(1 + (value >>> 3) % 24).padStart(2, "0"),
    number: String(value % 1000000).padStart(6, "0"), rotation: ((value >>> 8) % 7 - 3) * .38 };
}
