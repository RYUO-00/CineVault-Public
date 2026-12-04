import { expect, test } from "@playwright/test";

test.skip(!process.env.CINEVAULT_PRODUCTION_CHECK, "Service workers are enabled for production builds.");

test("manifest and install icons load and offline navigation serves a public shell", async ({ page, context }) => {
  await page.goto("/");
  const manifest = await page.request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  const data = await manifest.json();
  expect(data.display).toBe("standalone");
  expect(data.icons.map((item: { sizes: string }) => item.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  for (const icon of data.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.goto("/discover");
  await expect(page.getByRole("heading", { name: "You’re offline" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Try again" })).toBeVisible();
  await context.setOffline(false);
});
