import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { csv, matchImport, parseImport } from "../../src/lib/import-parse";
import { curated } from "../../src/lib/curated";

describe("import parsing", () => {
  it("extracts quoted multiline CSV fields and explicit ratings without inventing blanks", () => {
    const [rated, unrated] = parseImport("movies.csv", strToU8('Title,Type,Rating,Notes\r\n"Parasite (2019)",movie,8.5,"A note\nwith commas, too."\r\nDune,movie,,'));
    expect(rated).toMatchObject({ title: "Parasite", year: 2019, rating: 8.5, notes: "A note\nwith commas, too." });
    expect(unrated.rating).toBeUndefined();
    expect(unrated.watchedAt).toBeUndefined();
  });
  it("extracts original identifiers from exported JSON", () => {
    const title = curated[0];
    expect(parseImport("library.json", strToU8(JSON.stringify({ library: [{ media: title, status: "completed" }] }))))
      .toEqual([expect.objectContaining({ id: title.id, type: title.type, status: "completed", title: title.title })]);
  });
  it("extracts DOCX paragraph text, type headings and numbered titles", () => {
    const file = zipSync({ "word/document.xml": strToU8('<w:document xmlns:w="urn:word"><w:body><w:p><w:r><w:t>Movies Watched:</w:t></w:r></w:p><w:p><w:r><w:t>1. The Batman</w:t></w:r><w:r><w:t> (2022)</w:t></w:r></w:p></w:body></w:document>') });
    expect(parseImport("movies.docx", file)).toEqual([expect.objectContaining({ title: "The Batman", type: "movie", year: 2022 })]);
  });
  it("rejects oversized XML and unsupported entity declarations", () => {
    const file = zipSync({ "word/document.xml": strToU8("<!DOCTYPE unknown><document/>") });
    expect(() => parseImport("file.docx", file)).toThrow("unsupported XML");
    const huge = zipSync({ "word/document.xml": strToU8("x".repeat(2 * 1024 * 1024 + 1)) });
    expect(() => parseImport("file.docx", huge)).toThrow("expands beyond");
  });
  it("requires a unique title match including supplied type and year", () => {
    const title = curated.find(item => item.title === "Parasite")!;
    expect(matchImport({ title: "Parasite", type: "movie", year: 2019 }, [title])).toEqual(title);
    expect(matchImport({ title: "Parasite", year: 2020 }, [title])).toBeNull();
    expect(matchImport({ title: "Parasite" }, [title, { ...title, id: 7777 }])).toBeNull();
  });
  it("quotes CSV data and neutralizes spreadsheet formula strings", () => {
    expect(csv([["=1+1", 'a"b', "a\nb"]])).toBe('"\'=1+1","a""b","a\nb"');
  });
});
