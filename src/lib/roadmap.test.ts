import { describe, expect, it } from "vitest";
import { bottlenecks, monthSpan, monthsBetween, place, rows, seasonBands, textOn, type Bar } from "./roadmap";

const bar = (id: string, track: string | null, start_date: string, end_date: string): Bar => ({ id, title: id, track, start_date, end_date, color: "#10b981" });

describe("months", () => {
  it("spans a year boundary and caps the length", () => {
    expect(monthsBetween("2026-12-17", "2027-03-01")).toEqual(["2026-12", "2027-01", "2027-02", "2027-03"]);
    expect(monthsBetween("2026-01-01", "2030-01-01", 24)).toHaveLength(24);
  });
  it("month span ends on the last day (leap Feb)", () => {
    expect(monthSpan(["2027-12"])).toEqual({ start: "2027-12-01", end: "2027-12-31" });
    expect(monthSpan(["2028-01", "2028-02"])).toEqual({ start: "2028-01-01", end: "2028-02-29" });
  });
});

describe("place", () => {
  const span = { start: "2027-01-01", end: "2027-01-10" };
  it("positions inclusive day ranges", () => {
    expect(place({ start_date: "2027-01-01", end_date: "2027-01-10" }, span)).toEqual({ left: 0, width: 100 });
    expect(place({ start_date: "2027-01-06", end_date: "2027-01-06" }, span)).toEqual({ left: 50, width: 10 });
  });
  it("clips to the span and drops bars outside it", () => {
    expect(place({ start_date: "2026-12-01", end_date: "2027-01-02" }, span)).toEqual({ left: 0, width: 20 });
    expect(place({ start_date: "2027-02-01", end_date: "2027-02-02" }, span)).toBeNull();
  });
});

describe("rows", () => {
  it("groups by track, stacks overlapping bars into lanes, gives untracked plans own rows", () => {
    const r = rows([
      bar("필기", "정처산기", "2026-12-01", "2027-02-12"),
      bar("실기", "정처산기", "2027-03-01", "2027-05-31"),
      bar("겹침", "정처산기", "2027-02-01", "2027-03-15"),
      bar("토익", null, "2027-01-01", "2027-07-31"),
    ]);
    expect(r.map((x) => x.label)).toEqual(["정처산기", "토익"]);
    expect(r[0].lanes).toBe(2);
    expect(r[0].bars.map((b) => [b.bar.id, b.lane])).toEqual([["필기", 0], ["겹침", 1], ["실기", 0]]);
  });
});

describe("seasons / bottlenecks / text color", () => {
  it("bands consecutive seasons", () => {
    expect(seasonBands(["2026-12", "2027-01", "2027-02", "2027-03", "2027-07"]).map((b) => [b.label, b.span])).toEqual([
      ["겨울방학", 3],
      ["1학기", 1],
      ["여름방학", 1],
    ]);
  });
  it("flags months with 3+ concurrent plans", () => {
    const b = [bar("a", null, "2027-07-01", "2027-08-31"), bar("b", null, "2027-06-15", "2027-07-05"), bar("c", null, "2027-07-31", "2027-09-01")];
    expect(bottlenecks(b, ["2027-06", "2027-07", "2027-08"])).toEqual([{ month: "2027-07", titles: ["a", "b", "c"] }]);
  });
  it("keeps only the busiest months, in calendar order", () => {
    const long = [bar("x", null, "2027-01-01", "2027-12-31"), bar("y", null, "2027-01-01", "2027-12-31"), bar("z", null, "2027-01-01", "2027-12-31")];
    const extra = [bar("p", null, "2027-09-01", "2027-09-30"), bar("q", null, "2027-03-01", "2027-03-31")];
    const months = monthsBetween("2027-01-01", "2027-12-31");
    expect(bottlenecks([...long, ...extra], months).map((x) => x.month)).toEqual(["2027-01", "2027-03", "2027-09"]);
  });
  it("picks readable text", () => {
    expect(textOn("#86efac")).toBe("#052e16");
    expect(textOn("#14532d")).toBe("#ffffff");
  });
});
