import { expect, test, type Page } from "@playwright/test";

const accounts = [1, 2].map(number => ({ email: process.env["CINEVAULT_QA_EMAIL_" + number], password: process.env["CINEVAULT_QA_PASSWORD_" + number] }));
test.skip(accounts.some(account => !account.email || !account.password), "Two dedicated confirmed Supabase QA users are required.");

async function signIn(page: Page, number = 0) {
  await page.goto("/account?next=/library");
  await page.getByLabel("Email").fill(accounts[number].email!);
  await page.getByLabel("Password", { exact: true }).fill(accounts[number].password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(url => url.pathname === "/library", { timeout: 35_000 });
  await expect(page.getByRole("heading", { name: "My library", level: 1 })).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  if (accounts[0].email!.trim().toLowerCase() === accounts[1].email!.trim().toLowerCase()) {
    throw new Error("Supply two distinct accounts for authenticated tests.");
  }
  for (const number of accounts.keys()) {
    const context = await browser.newContext({ baseURL: process.env.CINEVAULT_TEST_URL || "http://127.0.0.1:3000" });
    try {
      const page = await context.newPage();
      await signIn(page, number);
      const exportResponse = await page.request.get("/api/export?format=json");
      if (!exportResponse.ok()) throw new Error("Could not verify that the QA account is empty.");
      const backup = await exportResponse.json();
      if (!Array.isArray(backup.library) || !Array.isArray(backup.diary) || backup.library.length || backup.diary.length) {
        throw new Error("Authenticated tests require dedicated QA accounts with an empty library and diary.");
      }
      await page.goto("/collections");
      await expect(page.getByRole("heading", { name: "No collections yet" }), "Authenticated tests require QA accounts with no collections.").toBeVisible();
    } finally {
      await context.close();
    }
  }
});

test("persists watchlist, rating, diary, and episodes; exports data; isolates a second account", async ({ page, browser }) => {
  test.setTimeout(180_000);
  await signIn(page);
  await page.goto("/title/movie/157336");
  await page.getByRole("button", { name: "Add to watchlist", exact: true }).click();
  await expect(page.getByRole("button", { name: "On watchlist" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status").filter({ hasText: "Watchlist saved." })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "On watchlist" })).toBeVisible();
  await page.getByRole("button", { name: "Mark watched", exact: true }).click();
  await expect(page.getByText("Viewing recorded.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "On watchlist" })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Your rating").selectOption("8.5");
  await expect(page.getByText("Rating saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Your rating")).toHaveValue("8.5");
  await page.getByLabel("Your rating").selectOption("9");
  await expect(page.getByText("Rating saved.", { exact: true })).toBeVisible();
  await page.goto("/diary");
  await expect(page.getByRole("heading", { name: "Interstellar" })).toBeVisible();
  await expect(page.getByText("9/10 personal rating")).toBeVisible();
  await page.goto("/title/tv/105248?season=1");
  await expect(page.getByRole("heading", { name: "Cyberpunk: Edgerunners", level: 1 })).toBeVisible();
  const episode = page.locator(".episode").first();
  await expect(episode.getByText("Show episode synopsis")).toBeVisible();
  await episode.getByRole("button", { name: "Mark watched", exact: true }).click();
  await expect(page.getByText("Episode progress saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(episode.getByRole("button", { name: "Unmark watched" })).toBeVisible();
  const releasedEpisodes = await page.locator(".episode").getByRole("button", { name: /^(Mark watched|Unmark watched)$/ }).count();
  expect(releasedEpisodes).toBeGreaterThan(1);
  await page.getByRole("button", { name: "Mark released season watched" }).click();
  await expect(page.getByText("All released episodes in this season are watched.")).toBeVisible();
  await expect(page.getByText("Episode progress saved.", { exact: true })).toBeVisible();
  await page.goto("/stats");
  await expect(page.getByRole("heading", { name: "Viewing statistics" })).toBeVisible();
  await expect(page.getByText("Movies watched", { exact: true }).locator("..").locator("strong")).toHaveText("1");
  await expect(page.getByText("Episodes tracked", { exact: true }).locator("..").locator("strong")).toHaveText(String(releasedEpisodes));
  const exportResponse = await page.request.get("/api/export?format=json");
  expect(exportResponse.ok()).toBe(true);
  const exported = await exportResponse.json();
  expect(exported.library).toEqual(expect.arrayContaining([expect.objectContaining({ tmdb_id: 157336, rating: 9 })]));
  expect(exported.diary.some((entry: { episode_number: number | null }) => entry.episode_number === 1)).toBe(true);
  const csv = await page.request.get("/api/export?format=csv&data=library");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toContain("Interstellar");

  const secondContext = await browser.newContext();
  const second = await secondContext.newPage();
  await signIn(second, 1);
  await expect(second.getByText("Nothing here yet")).toBeVisible();
  const other = await second.request.get("/api/export?format=json");
  expect((await other.json()).library).toEqual([]);
  await secondContext.close();
});

test("keeps classification and library search scoped to the account", async ({ page }) => {
  await signIn(page);
  await page.goto("/title/tv/105248");
  await page.getByRole("button", { name: /^(Add to watchlist|On watchlist)$/ }).waitFor();
  if (await page.getByRole("button", { name: "Add to watchlist" }).count()) {
    await page.getByRole("button", { name: "Add to watchlist" }).click();
    await expect(page.getByText("Watchlist saved.", { exact: true })).toBeVisible();
  }
  await page.getByText("Archive category", { exact: true }).click();
  await page.getByLabel("Classify in my library").selectOption("false");
  await expect(page.getByText("Archive category saved.", { exact: true })).toBeVisible();
  const tv = await page.request.get("/api/search?q=Cyberpunk&scope=library&category=tv");
  expect((await tv.json()).items).toEqual(expect.arrayContaining([expect.objectContaining({ id: 105248, type: "tv" })]));
  const anime = await page.request.get("/api/search?q=Cyberpunk&scope=library&category=anime");
  expect((await anime.json()).items).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: 105248 })]));
  await page.getByLabel("Classify in my library").selectOption("automatic");
  await expect(page.getByText("Archive category saved.", { exact: true })).toBeVisible();
});

test("creates a collection, adds a title, reviews imports and detects existing titles", async ({ page }) => {
  test.setTimeout(150_000);
  await signIn(page);
  const name = "QA films " + Date.now();
  await page.goto("/collections");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Description").fill("A browser verification collection.");
  await page.getByRole("button", { name: "Create collection" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  const collection = new URL(page.url()).pathname;
  await page.goto("/title/movie/693134");
  await page.locator("#tracking").getByText("Collections", { exact: true }).click();
  await page.getByRole("combobox", { name: "Collection", exact: true }).selectOption({ label: name });
  await page.getByRole("button", { name: "Add to collection" }).click();
  await expect(page.getByText("Collection updated.", { exact: true })).toBeVisible();
  await page.goto(collection);
  await expect(page.getByRole("link", { name: /Dune: Part Two/ })).toBeVisible();
  await page.goto("/import");
  const list = Buffer.from("title,type,year,status\nParasite,movie,2019,completed\nInterstellar,movie,2014,completed");
  await page.locator('input[type="file"]').setInputFiles({ name: "library.csv", mimeType: "text/csv", buffer: list });
  await page.getByRole("button", { name: "Read and match titles" }).click();
  await expect(page.getByText(/Duplicate selection/)).toBeVisible();
  await page.getByRole("button", { name: "Import confirmed titles" }).click();
  await expect(page.getByText(/1 added/)).toBeVisible();
  const matching = await page.request.get("/api/export?format=json");
  const backup = await matching.json();
  expect(backup.library.filter((entry: { tmdb_id: number }) => entry.tmdb_id === 496243)).toHaveLength(1);
  expect(backup.diary.some((entry: { tmdb_id: number }) => entry.tmdb_id === 496243)).toBe(false);
});

test("watchlist removal and preference persistence", async ({ page }) => {
  await signIn(page);
  await page.goto("/title/movie/872585");
  await page.getByRole("button", { name: "Add to watchlist" }).click();
  await expect(page.getByText("Watchlist saved.", { exact: true })).toBeVisible();
  await page.goto("/watchlist");
  await page.getByRole("button", { name: "Actions for Oppenheimer" }).click();
  const remove = page.getByRole("button", { name: "Remove Oppenheimer from watchlist" });
  await expect(remove).toBeVisible();
  await remove.click();
  await expect(page.getByRole("button", { name: "Actions for Oppenheimer" })).toHaveCount(0);
  await page.goto("/settings");
  await page.getByLabel("Default library view").selectOption("list");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Preferences saved.")).toBeVisible();
  await page.goto("/library");
  await page.getByText("More filters", { exact: true }).click();
  await expect(page.getByRole("combobox", { name: "View", exact: true })).toHaveValue("list");
});
