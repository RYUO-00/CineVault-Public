import { expect, test } from "@playwright/test";

for (const sample of [
  { path: "/discover?type=movie&mode=airing", section: "Movies", selected: "Popular", kind: "movie", airing: false },
  { path: "/browse/tv?mode=upcoming", section: "TV Series", selected: "Upcoming", kind: "tv", airing: true },
  { path: "/browse/tv?mode=airing", section: "TV Series", selected: "Airing now", kind: "tv", airing: true },
  { path: "/browse/anime?format=movie&mode=airing", section: "Anime", selected: "Popular", kind: "movie", airing: false },
  { path: "/browse/anime?format=tv&mode=airing", section: "Anime", selected: "Airing now", kind: "tv", airing: true },
]) {
  test("keeps the selected media type for " + sample.path, async ({ page }) => {
    await page.goto(sample.path, { waitUntil: "domcontentloaded" });
    const navigation = page.getByRole("navigation", { name: "Discovery categories" });
    await expect(navigation.getByRole("link", { name: sample.selected, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(navigation.getByRole("link", { name: "Airing now", exact: true })).toHaveCount(sample.airing ? 1 : 0);
    if (!sample.airing && sample.path.includes("mode=airing")) await expect(page).toHaveURL(/mode=popular/);
    const cards = page.locator(".poster-grid .poster-card");
    for (const href of await cards.evaluateAll(links => links.map(link => link.getAttribute("href")))) expect(href).toMatch(new RegExp("^/title/" + sample.kind + "/"));
    if (sample.path.startsWith("/browse")) await expect(page.getByRole("heading", { name: sample.section, level: 1 })).toBeVisible();
  });
}
