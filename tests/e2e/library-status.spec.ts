import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { curated } from "../../src/lib/curated";

const email = process.env.CINEVAULT_QA_EMAIL_2;
const password = process.env.CINEVAULT_QA_PASSWORD_2;
const personalHash = process.env.CINEVAULT_STATUS_PERSONAL_HASH;
const capture = process.env.CINEVAULT_CAPTURE_CINEMA === "1";
const captureCozy = process.env.CINEVAULT_CAPTURE_COZY === "1";
const fixtureIds = [95396, 693134, 872585, 100088, 157336, 106379, 129, 414906];
const fixtureNote = "CineVault browser test fixture " + Date.now();

test.skip(!email || !password || !personalHash, "An empty second QA account and the production owner guard are required.");

async function signIn(page: Page, origin: string) {
  await page.goto(origin + "/account?next=/library");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(url => url.pathname === "/library", { timeout: 30_000 });
}

async function screenshot(page: Page, name: string) {
  if (!capture) return;
  await mkdir("docs/qa/cinema", { recursive: true });
  await page.getByRole("heading", { name: "My library", level: 1 }).waitFor();
  await page.locator(".poster-grid img").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".poster-grid img:visible").evaluateAll(images => Promise.race([
    Promise.all(images.filter(image => image.getBoundingClientRect().top < innerHeight).map(image => (image as HTMLImageElement).decode().catch(() => {}))),
    new Promise(resolve => setTimeout(resolve, 2500)),
  ]));
  await page.screenshot({ path: "docs/qa/cinema/" + name + ".png", animations: "disabled" });
}

async function captureLibrary(page: Page, origin: string) {
  for (const [suffix, width, height] of [["desktop", 1440, 1000], ["mobile", 390, 844]] as const) {
    await page.setViewportSize({ width, height });
    for (const [name, path, selector] of [
      ["library", "/library?view=grid", ".poster-grid"],
      ["library-list", "/library?view=list", ".library-list"],
      ["watchlist", "/watchlist", ".library-list"],
      ["empty-state", "/library?q=CineVault-QA-no-match", ".empty-state"],
    ]) {
      await page.goto(origin + path);
      await page.locator(selector).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.locator(selector + " img").evaluateAll(images => Promise.race([
        Promise.all(images.filter(image => image.getBoundingClientRect().top < innerHeight).map(image => (image as HTMLImageElement).decode().catch(() => {}))),
        new Promise(resolve => setTimeout(resolve, 3500)),
      ]));
      await page.screenshot({ path: "docs/qa/" + name + "-" + suffix + ".png", animations: "disabled" });
    }
  }
  await page.goto(origin + "/library");
}

test("library status updates immediately, persists and rolls back on failure", async ({ browser, baseURL }) => {
  test.setTimeout(captureCozy ? 420_000 : 240_000);
  const emailHash = createHash("md5").update(email!.trim().toLowerCase()).digest("hex");
  if (!/^[a-f0-9]{32}$/.test(personalHash!) || emailHash === personalHash) throw new Error("A separate QA account is required.");
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: email!, password: password! });
  if (error || !data.user || createHash("md5").update(data.user.email!.toLowerCase()).digest("hex") === personalHash) throw new Error("QA login did not pass the ownership guard.");
  const userId = data.user.id;
  for (const table of ["library", "watch_events", "collections"]) {
    const rows = await db.from(table).select("user_id", { count: "exact", head: true }).eq("user_id", userId);
    if (rows.error || rows.count !== 0) throw new Error("The QA account must be empty before seeding.");
  }
  const fixture = fixtureIds.map((id, index) => {
    const media = curated.find(title => title.id === id);
    if (!media) throw new Error("The curated QA fixture is missing.");
    return { user_id: userId, media_type: media.type, tmdb_id: media.id, status: index === 0 ? "completed" : null,
      watchlisted: index === 0 || (captureCozy && index < 4), notes: fixtureNote, media };
  });
  const seeded = await db.from("library").insert(fixture);
  if (seeded.error) throw new Error("QA fixtures could not be saved.");
  try {
    if (process.env.CINEVAULT_RECORD_BASELINE === "1") {
      const baseline = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      try {
        const page = await baseline.newPage();
        await signIn(page, "https://cinevault-three-delta.vercel.app");
        await screenshot(page, "library-before-desktop");
        const old = page.getByLabel("Quick status for Severance");
        await expect(old).toHaveValue("");
        await old.selectOption("on_hold");
        await expect.poll(async () => (await db.from("library").select("status").eq("user_id", userId).eq("tmdb_id", 95396).single()).data?.status).toBe("on_hold");
        await expect(old).toHaveValue("");
        const reset = await db.from("library").update({ status: "completed" }).eq("user_id", userId).eq("tmdb_id", 95396).eq("notes", fixtureNote);
        expect(reset.error).toBeNull();
        await page.setViewportSize({ width: 390, height: 844 });
        await page.reload();
        await screenshot(page, "library-before-mobile");
      } finally { await baseline.close(); }
    }
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const page = await context.newPage();
      await signIn(page, baseURL!);
      if (captureCozy) await captureLibrary(page, baseURL!);
      const grid = page.locator(".poster-grid").filter({ has: page.locator(".library-tile") });
      await expect(grid).toBeVisible();
      const grids = new Map<number, number>();
      for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440], [360, 800], [390, 844], [430, 932], [768, 1024], [1024, 768]]) {
        await page.setViewportSize({ width, height });
        const layout = await grid.evaluate(grid => ({
          overflow: document.documentElement.scrollWidth > innerWidth,
          columns: getComputedStyle(grid).gridTemplateColumns.split(" ").length,
        }));
        expect(layout.overflow, "library overflow at " + width).toBe(false);
        grids.set(width, layout.columns);
      }
      expect(grids.get(2560)!).toBeGreaterThan(grids.get(1280)!);
      expect(grids.get(360)).toBe(2);
      await page.setViewportSize({ width: 390, height: 844 });
      await screenshot(page, "library-after-mobile");
      await page.setViewportSize({ width: 1440, height: 900 });
      await screenshot(page, "library-after-desktop");
      const status = (value: string) => page.getByRole("button", { name: "Severance status: " + value, exact: true });
      const card = page.locator("article").filter({ has: page.getByRole("link", { name: /Severance/ }) });
      const other = page.getByRole("button", { name: "Dune: Part Two status: Set status", exact: true });
      await expect(status("Completed")).toBeVisible();
      await expect(other).toBeVisible();
      let writes = 0;
      let release!: () => void;
      const gate = new Promise<void>(resolve => { release = resolve; });
      const delayed = async (route: import("@playwright/test").Route) => {
        if (route.request().method() === "POST" && route.request().headers()["next-action"]) { writes++; await gate; }
        await route.continue();
      };
      await page.route("**/library*", delayed);
      await status("Completed").click();
      await page.getByRole("button", { name: "On hold", exact: true }).click();
      await expect(status("On hold")).toBeVisible();
      await expect(status("On hold")).toBeDisabled();
      await status("On hold").dispatchEvent("click");
      release();
      await expect(card.getByRole("status")).toHaveText("On hold saved.");
      expect(writes).toBe(1);
      await page.unroute("**/library*", delayed);
      await page.reload();
      await expect(status("On hold")).toBeVisible();
      await page.goto(baseURL + "/library?status=on_hold");
      await expect(status("On hold")).toBeVisible();
      await expect(other).toHaveCount(0);
      await page.goto(baseURL + "/watchlist");
      await expect(status("On hold")).toBeVisible();
      await page.goto(baseURL + "/title/tv/95396");
      await expect(page.getByLabel("Library status")).toHaveValue("on_hold");
      await page.goto(baseURL + "/stats");
      await expect(page.getByText(/0 series marked complete/)).toBeVisible();
      await page.goto(baseURL + "/library");
      await expect(other).toBeVisible();
      await expect(page.getByRole("checkbox", { name: "Select Severance" })).toHaveCount(0);
      await page.getByRole("button", { name: "Select titles" }).click();
      await page.getByRole("checkbox", { name: "Select Severance" }).check();
      await expect(page.getByRole("status").filter({ hasText: "1 selected" })).toBeVisible();
      await page.getByRole("button", { name: "Cancel", exact: true }).click();

      await page.setViewportSize({ width: 390, height: 844 });
      await page.route("**/library*", async route => {
        if (route.request().method() === "POST" && route.request().headers()["next-action"]) return route.abort();
        return route.continue();
      });
      await status("On hold").click();
      await page.getByRole("dialog", { name: "Status for Severance" }).getByRole("button", { name: "Watching", exact: true }).click();
      await expect(card.getByRole("alert")).toBeVisible();
      await expect(status("On hold")).toBeVisible();
      await page.unroute("**/library*");
      await status("On hold").click();
      await page.getByRole("button", { name: "Watching", exact: true }).click();
      await expect(card.getByRole("status")).toHaveText("Watching saved.");
      await page.reload();
      await expect(status("Watching")).toBeVisible();
    } finally { await context.close(); }
  } finally {
    const cleanup = await db.from("library").delete().eq("user_id", userId).eq("notes", fixtureNote).in("tmdb_id", fixtureIds);
    expect(cleanup.error).toBeNull();
  }
});
