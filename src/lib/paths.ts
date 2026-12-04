export function localPath(value: unknown, fallback = "/library") {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\r\n\t]/.test(value)) return fallback;
  const parsed = new URL(value, "https://cinevault.local");
  return parsed.origin === "https://cinevault.local" ? parsed.pathname + parsed.search + parsed.hash : fallback;
}
