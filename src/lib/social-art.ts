import "server-only";
import { imageOf } from "./media";

export async function socialArt(path: string | null, size: "w342" | "w780" | "w1280") {
  if (!path || !/^\/[\w-]+\.(jpg|png|webp)$/i.test(path)) return null;
  try {
    const response = await fetch(imageOf(path, size)!, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(2500) });
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !/^image\/(jpeg|png|webp)$/.test(type)) return null;
    return "data:" + type + ";base64," + Buffer.from(await response.arrayBuffer()).toString("base64");
  } catch { return null; }
}
