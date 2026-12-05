import { describe, expect, it } from "vitest";
import { stubSeat, watchInput } from "../../src/lib/stubs";
import { rankTonight, tonightInput, type TonightCandidate } from "../../src/lib/tonight";

const key = "47ed037a-3130-406c-9944-8aa2ad9b580f";
const viewing = { event: key, date: "2024-10-01", companions: " Friends ", venue: "", mood: "cozy", notes: "Good night.", rewatch: false, rating: 8.5 };
const choice = tonightInput.parse({ time: "short", mood: "cozy", company: "family", format: "movie" });
function title(id: number, source: TonightCandidate["source"], minutes: number | null, genres: number[] = [], priority = 0): TonightCandidate {
  return { media: { id, type: "movie", title: "Movie " + id, originalTitle: "", date: "", overview: "", poster: null, backdrop: null, score: null, genres, language: "en" }, source, minutes, priority };
}

describe("ticket stubs", () => {
  it("creates stable, bounded seat details from the event", () => {
    expect(stubSeat(key)).toEqual(stubSeat(key.toLowerCase()));
    expect(stubSeat(key).row).toMatch(/^[A-H]$/);
    expect(Number(stubSeat(key).seat)).toBeLessThanOrEqual(24);
    expect(stubSeat(key).number).toMatch(/^\d{6}$/);
    expect(stubSeat(key)).not.toEqual(stubSeat("47ed037a-3130-406c-9944-8aa2ad9b580e"));
  });
  it("normalizes blank fields and rejects invalid ticket details", () => {
    expect(watchInput.parse(viewing)).toMatchObject({ companions: "Friends", venue: null, mood: "cozy", rating: 8.5 });
    for (const fields of [{ companions:"a".repeat(121) }, { venue:"v".repeat(81) }, { mood:"unknown" }, { notes:"one\ntwo" }, { rating:8.2 }, { date:"2999-01-01" }, { episode:{season:1,number:0} }]) {
      expect(watchInput.safeParse({ ...viewing, ...fields }).success).toBe(false);
    }
  });
});

describe("Tonight ranker", () => {
  it("honors the time limit, prefers owned entries and fills with catalog choices", () => {
    const ranked = rankTonight([title(1,"watchlist",90), title(2,"on hold",87), title(3,"catalog",70,[10751]), title(4,"watchlist",82,[16],2), title(5,"catalog",85)], choice);
    expect(ranked.map(item => item.media.id)).toEqual([4,2,3]);
    expect(ranked[0].reason).toContain("fits your cozy mood");
  });
  it("uses media type with ID for deduplication and reroll exclusions", () => {
    const film = title(1,"watchlist",null);
    const series = { ...film, media: { ...film.media, type: "tv" as const } };
    expect(rankTonight([film, film, series], { ...choice, skip: ["movie:1"] }).map(item => item.media.type)).toEqual(["tv"]);
    expect(rankTonight([film], choice)[0].reason).toContain("runtime unavailable");
  });
});
