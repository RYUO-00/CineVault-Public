import { test, expect, devices } from "@playwright/test";
import { mkdir } from "node:fs/promises";

test("shows and hides a password without changing or submitting it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/account");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("fixture-password");
  await expect(password).toHaveAttribute("type", "password");
  const toggle = page.getByRole("button", { name: "Show password" });
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toHaveValue("fixture-password");
  await expect(page).toHaveURL(/\/account$/);
});

test("desktop archive, live movie and TV search, discovery pagination and missing pages", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dune: Part Two", level: 1 })).toBeVisible();
  const destinations = page.getByRole("navigation", { name: "Media destinations" });
  await expect(destinations.getByRole("link", { name: "Movies", exact: true })).toBeVisible();
  await expect(destinations.getByRole("link", { name: "TV Series", exact: true })).toBeVisible();
  await expect(destinations.getByRole("link", { name: "Anime", exact: true })).toBeVisible();
  await page.keyboard.press("Control+k");
  const query = page.getByRole("searchbox", { name: "Search by title" });
  await expect(query).toBeFocused();
  await query.fill("Interstellar");
  await expect(page.getByRole("link", { name: /Interstellar.*Movie/ }).first()).toBeVisible();
  await query.press("Enter");
  await expect(page).toHaveURL(/\/title\/movie\/157336/);
  await expect(page.getByRole("heading", { name: "Cast" })).toBeVisible();
  await page.keyboard.press("Control+k");
  await query.fill("Severance");
  await page.locator('.search-result[href="/title/tv/95396"]').click();
  await expect(page).toHaveURL(/\/title\/tv\/95396/);
  await expect(page.getByRole("heading", { name: "Episodes", exact: true })).toBeVisible();
  await page.goto("/discover");
  const anime = page.getByRole("navigation", { name: "Filter by media" }).getByRole("link", { name: "Anime", exact: true });
  await anime.click();
  await expect(anime).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "Next", exact: true }).click();
  await expect(page.getByText(/Page 2 of/)).toBeVisible();
  await page.goto("/title/movie/2147483647");
  await expect(page.getByRole("heading", { name: "Title or page unavailable" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("all requested widths fit and touch navigation opens search", async ({ browser }) => {
  const mobile = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await mobile.newPage();
  await page.goto("/");
  for (const width of [360, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth,
      headlineFits: [...document.querySelectorAll<HTMLElement>(".hero h1")].every(heading => heading.scrollWidth <= heading.clientWidth + 1),
    }));
    expect(dimensions.document, "overflow at " + width).toBeLessThanOrEqual(dimensions.viewport);
    expect(dimensions.headlineFits, "clipped headline at " + width).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Search movies and TV" }).tap();
  await expect(page.getByRole("dialog", { name: "Search titles" })).toBeVisible();
  await page.getByRole("button", { name: "Close search" }).tap();
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("button", { name: "More", exact: true }).tap();
  await expect(page.getByRole("navigation", { name: "Personal navigation" })).toBeVisible();
  await page.getByRole("button", { name: "Close menu" }).tap();
  await expect(page.getByRole("navigation", { name: "Personal navigation" })).toBeHidden();
  await mobile.close();
});

test("search failure and no results are recoverable", async ({ page }) => {
  await page.goto("/");
  await page.route("**/api/search?q=unavailable&*", route => route.fulfill({ status: 503, json: { error: "Search is temporarily unavailable. Try again shortly." } }));
  await page.route("**/api/search?q=zzzzzxzzyxyzzxx&*", route => route.fulfill({ json: { items: [] } }));
  await page.getByRole("button", { name: "Search movies and TV" }).click();
  const query = page.getByRole("searchbox", { name: "Search by title" });
  await query.fill("unavailable");
  await expect(page.getByText(/Search is temporarily unavailable/)).toBeVisible();
  await query.fill("zzzzzxzzyxyzzxx");
  await expect(page.getByText(/No titles match/)).toBeVisible();
  await query.fill("Dune");
  await expect(page.getByRole("link", { name: /Dune.*Movie/ }).first()).toBeVisible();
});

test("captures representative desktop and mobile screens", async ({ page }) => {
  test.setTimeout(300_000);
  test.skip(!process.env.CINEVAULT_CAPTURE, "Opt in to writing deliverable screenshots.");
  await mkdir("docs/qa", { recursive: true });
  for (const [suffix, width, height] of [["desktop", 1440, 1000], ["mobile", 390, 844]] as const) {
    await page.setViewportSize({ width, height });
    for (const [name, path] of [["home", "/"], ["discover", "/discover"], ["movie", "/title/movie/693134"], ["series", "/title/tv/95396"]]) {
      await page.goto(path);
      await page.locator("main h1").first().waitFor();
      if (name === "home") await page.getByRole("heading", { name: "Trending movies" }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.locator("main img").evaluateAll(async images => {
        const visible = images.filter(img => {
          const rect = img.getBoundingClientRect();
          return rect.top < innerHeight && rect.left < innerWidth && rect.right > 0;
        }) as HTMLImageElement[];
        await Promise.race([
          Promise.all(visible.map(img => img.decode().catch(() => {}))),
          new Promise(resolve => setTimeout(resolve, 7000)),
        ]);
      });
      await page.screenshot({ path: "docs/qa/" + name + "-" + suffix + ".png", animations: "disabled", timeout: 25_000 });
    }
    await page.getByRole("button", { name: "Search movies and TV" }).click();
    await page.getByRole("searchbox", { name: "Search by title" }).fill("Dune");
    await page.locator(".search-result").first().waitFor();
    await page.locator(".search-result img").evaluateAll(images => Promise.race([
      Promise.all(images.filter(image => image.getBoundingClientRect().top < innerHeight).map(image => (image as HTMLImageElement).decode().catch(() => {}))),
      new Promise(resolve => setTimeout(resolve, 4000)),
    ]));
    await page.screenshot({ path: "docs/qa/search-" + suffix + ".png", animations: "disabled" });
    await page.getByRole("button", { name: "Close search" }).click();
  }
});
