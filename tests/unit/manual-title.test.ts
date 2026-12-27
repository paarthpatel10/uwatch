import { describe, expect, it } from "vitest";
import { accentFor, manualTitleSchema, toTitleDetails, type ManualTitleInput } from "@/domain/manual-title";

const base: ManualTitleInput = {
  medium: "television", format: "series", title: "  Home Movies ", originalTitle: "", year: "1999", runtime: "",
  units: "13, 13,8", ongoing: false, genres: "Comedy, comedy,  drama", posterUrl: "", overview: "",
};
const problems = (change: Partial<ManualTitleInput>) =>
  manualTitleSchema.safeParse({ ...base, ...change }).error?.issues.map((i) => i.path[0]) ?? [];

describe("adding by hand", () => {
  it("turns typed seasons into real ones", () => {
    const details = toTitleDetails(manualTitleSchema.parse(base));
    expect(details).toMatchObject({ title: "Home Movies", totalUnits: 34, releaseDate: "1999-01-01", originalTitle: null });
    expect(details.seasons.map((s) => s.episodeCount)).toEqual([13, 13, 8]);
    expect(details.genres).toEqual(["Comedy", "Drama"]);
  });

  it("only needs a title", () => {
    expect(problems({ year: "", units: "", genres: "" })).toEqual([]);
    expect(problems({ title: "   " })).toEqual(["title"]);
  });

  it("points at the field that's wrong", () => {
    expect(problems({ year: "99" })).toEqual(["year"]);
    expect(problems({ units: "ten" })).toEqual(["units"]);
    expect(problems({ units: "0" })).toEqual(["units"]);
    expect(problems({ medium: "anime", units: "12, 12" })).toEqual(["units"]);
    expect(problems({ medium: "film" })).toContain("format");
  });

  it("refuses poster links that aren't https", () => {
    for (const posterUrl of ["javascript:alert(1)", "http://example.com/a.jpg", "data:image/png;base64,AA", "poster.jpg"]) {
      expect(problems({ posterUrl })).toEqual(["posterUrl"]);
    }
  });

  it("gives each title a steady, valid colour", () => {
    expect(accentFor("Dune")).toBe(accentFor("dune"));
    for (const title of ["Dune", "葬送のフリーレン", ""]) expect(accentFor(title)).toMatch(/^#[0-9a-f]{6}$/);
  });
});
