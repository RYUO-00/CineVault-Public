import { describe, expect, it } from "vitest";
import { formatRuntime, imageOf, isReleased, type Episode } from "../../src/lib/media";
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
