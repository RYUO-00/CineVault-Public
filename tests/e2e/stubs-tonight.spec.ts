import { expect, test, type Page } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const url = process.env.CINEVAULT_TEST_URL;
const email = process.env.CINEVAULT_STUB_QA_EMAIL;
const password = process.env.CINEVAULT_STUB_QA_PASSWORD;
const capture = process.env.CINEVAULT_CAPTURE_STUBS === "1";
const folder = "docs/qa/stubs-tonight";
const allowed = url && ["localhost","127.0.0.1"].includes(new URL(url).hostname);
test.skip(!allowed || !email || !password, "Use a migrated local database and a disposable account.");

async function signIn(page: Page, next: string) {
  await page.goto("/account?next=" + encodeURIComponent(next), { waitUntil: "domcontentloaded" });
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(candidate => candidate.pathname === next, { timeout: 45000, waitUntil: "domcontentloaded" });
}

async function sizes(page: Page, name: string) {
  if (!capture) return;
  await mkdir(folder, { recursive: true });
  for (const [suffix, width, height] of [["desktop",1440,1000],["mobile",390,844]] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await page.locator("main img, dialog img").evaluateAll(images => Promise.race([
      Promise.all(images.filter(image => image.getBoundingClientRect().top < innerHeight).map(image => (image as HTMLImageElement).decode().catch(() => {}))),
      new Promise(resolve => setTimeout(resolve, 2500)),
    ]));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: folder + "/" + name + "-after-" + suffix + ".png", animations: "disabled" });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
}

test("logs a ticket, persists it in the diary, and exports both private image sizes", async ({ page, request }) => {
  test.setTimeout(180000);
  await signIn(page, "/diary");
  await expect(page.getByRole("heading", { name: "No viewings recorded" })).toBeVisible();
  await sizes(page, "empty-diary");
  await page.goto("/title/movie/157336");
  await page.getByRole("button", { name: "Log a watch", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Log a watch" });
  await dialog.getByLabel("Who with").fill("Movie club");
  await dialog.getByLabel("Where").fill("The balcony");
  await dialog.getByLabel("Mood").selectOption("cozy");
  await dialog.getByLabel("One-line note").fill("A private note for the diary.");
  await dialog.getByLabel("Rating").selectOption("8.5");
  await sizes(page, "log-dialog");
  await dialog.getByRole("button", { name: "Save and print ticket" }).click();
  await expect(dialog.getByText("Your ticket is printed")).toBeVisible({ timeout: 30000 });
  await sizes(page, "printed-ticket");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("heading", { name: "Your watches" })).toBeVisible();
  await page.goto("/diary");
  await expect(page.getByRole("heading", { name: "Interstellar" })).toBeVisible();
  await expect(page.getByText("With Movie club · At The balcony")).toBeVisible();
  await expect(page.locator(".ticket-stub").getByText("A private note for the diary.")).toBeVisible();
  await sizes(page, "diary");
  const share = page.getByText("Share stub", { exact: true });
  const call = page.waitForResponse(response => response.url().includes("/api/stubs/"), { timeout: 60000 });
  await share.click();
  const note = page.getByLabel("Include note");
  await expect(note).not.toBeChecked();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Share or download PNG" }).click({ timeout: 60000 });
  const image = await call;
  expect(image.ok()).toBe(true);
  expect(image.url()).not.toContain("note=");
  expect(image.headers()["cache-control"]).toBe("private, no-store");
  const output = await download;
  const png = await readFile((await output.path())!);
  expect([png.readUInt32BE(16),png.readUInt32BE(20)]).toEqual([800,1000]);
  const story = new URL(image.url());
  story.searchParams.set("size", "9x16");
  const inaccessible = await request.get(story.href);
  expect(inaccessible.status()).toBe(401);
  const withoutNote = await page.request.get(story.href);
  story.searchParams.set("note", "1");
  const withNote = await page.request.get(story.href);
  expect(withNote.ok()).toBe(true);
  const tall = await withNote.body();
  expect([tall.readUInt32BE(16), tall.readUInt32BE(20)]).toEqual([810,1440]);
  expect(tall.equals(await withoutNote.body())).toBe(false);
  if (capture) {
    await writeFile(folder + "/shared-stub-after-4x5.png", png);
    await writeFile(folder + "/shared-stub-after-9x16.png", tall);
  }
});

test("shows the first unwatched episode and uses the existing spoiler flag", async ({ page }) => {
  test.setTimeout(140000);
  await signIn(page, "/diary");
  await page.goto("/title/tv/95396?season=1");
  await page.getByLabel("Library status").selectOption("watching");
  await expect(page.getByText("Watching saved.", { exact: true })).toBeVisible();
  await page.getByText("Personal notes", { exact: true }).click();
  await page.getByLabel("Contains spoilers").check();
  await page.getByRole("button", { name: "Save notes" }).click();
  await expect(page.getByRole("button", { name: "Reveal episode 1 spoilers" })).toBeVisible();
  await page.getByRole("button", { name: "Reveal episode 1 spoilers" }).press("Enter");
  await expect(page.getByRole("button", { name: "Reveal episode 1 spoilers" })).toHaveCount(0);
  await page.goto("/", { waitUntil: "commit" });
  const row = page.getByRole("heading", { name: "Continue watching" }).locator("../..");
  await expect(row.getByRole("link", { name: /Severance.*S1 E1/ })).toBeVisible({ timeout: 45000 });
  await expect(row.getByRole("progressbar")).toHaveAttribute("value", "0");
  await sizes(page, "home");
});

test("picks a saved film, starts watching, and rerolls", async ({ page }) => {
  test.setTimeout(180000);
  await signIn(page, "/tonight");
  await page.goto("/title/movie/414906");
  const add = page.getByRole("button", { name: "Add to watchlist", exact: true });
  if (await add.count()) {
    await add.click();
    await expect(page.getByText("Watchlist saved.", { exact: true })).toBeVisible();
  }
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { name: "Tonight", exact: true })).toBeVisible();
  await sizes(page, "home");
  await page.getByRole("link", { name: "Pick something", exact: true }).click();
  await page.getByText("thoughtful", { exact: true }).click();
  await page.getByRole("button", { name: "Pick something to watch" }).click();
  const batman = page.locator(".tonight-pick").filter({ has: page.getByRole("heading", { name: "The Batman", exact: true }) });
  await expect(batman).toBeVisible({ timeout: 45000 });
  await expect(batman.getByText(/From your watchlist/)).toBeVisible();
  await sizes(page, "tonight");
  await batman.getByRole("button", { name: "Start watching" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Started watching The Batman." })).toBeAttached();
  await page.getByRole("button", { name: "Not tonight" }).click();
  await expect(batman).toHaveCount(0, { timeout: 45000 });
  await page.goto("/library?status=watching");
  await expect(page.getByRole("link", { name: /The Batman/ })).toBeVisible();
});
