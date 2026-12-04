import { describe, expect, it } from "vitest";
import { categoryOf, formatRuntime, imageOf, isReleased, mediaKey, type Episode, type Title } from "../../src/lib/media";
import { localPath } from "../../src/lib/paths";

describe("media helpers", () => {
  const episode: Episode = { number: 1, season: 0, name: "Special", overview: "", still: null, runtime: null, date: null };
  it("requires a known release date before allowing episode progress", () => {
    expect(isReleased(episode, "2026-12-04")).toBe(false);
    expect(isReleased({ ...episode, date: "2026-12-05" }, "2026-12-04")).toBe(false);
    expect(isReleased({ ...episode, date: "2026-12-04" }, "2026-12-04")).toBe(true);
  });
  it("formats known runtime without rounding", () => {
    expect(formatRuntime(167)).toBe("2h 47m");
    expect(formatRuntime(60)).toBe("1h");
    expect(formatRuntime(0)).toBe("0m");
  });
  it("assigns one primary category without changing the original TMDB identity", () => {
    const movie: Title = { id: 42, type: "movie", title: "Fixture", originalTitle: "Fixture", date: "", overview: "", poster: null, backdrop: null, score: null, genres: [16], language: "en" };
    expect(categoryOf(movie)).toBe("movie");
    expect(categoryOf({ ...movie, genres: [18], language: "ja", countries: ["JP"] })).toBe("movie");
    expect(categoryOf({ ...movie, countries: ["JP"] })).toBe("anime");
    expect(categoryOf({ ...movie, language: "ja" }, false)).toBe("movie");
    expect(categoryOf({ ...movie, type: "tv" }, true)).toBe("anime");
    expect(mediaKey({ ...movie, type: "tv" })).toBe("tv:42");
  });
  it("rejects unsupported artwork paths", () => {
    expect(imageOf("/abc123.jpg")).toBe("https://image.tmdb.org/t/p/w500/abc123.jpg");
    expect(imageOf("/../abc.jpg")).toBeNull();
    expect(imageOf("https://example.com/a.jpg")).toBeNull();
  });
  it("only accepts application-local redirect paths", () => {
    expect(localPath("/title/movie/1?next=%2F#notes")).toBe("/title/movie/1?next=%2F#notes");
    for (const input of ["//other.example", "/\\other.example", "https://other.example", "/\nother.example"]) expect(localPath(input)).toBe("/library");
  });
});
