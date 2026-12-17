import { describe, expect, it } from "vitest";
import { between, formatDuration, heatmap, percent, rateOf, sessionSeconds, streak, totalSeconds, type TaskLike } from "./progress";

const t = (scheduled_date: string, is_completed: boolean, actual_seconds: number | null = null): TaskLike => ({
  scheduled_date,
  is_completed,
  actual_seconds,
});

describe("percent / rateOf", () => {
  it("rounds and returns null for no tasks", () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(2, 3)).toBe(67);
    expect(percent(0, 0)).toBeNull();
    expect(rateOf([t("2026-12-17", true), t("2026-12-17", false)])).toBe(50);
  });
});

describe("streak", () => {
  const today = "2026-12-17";
  it("counts back from today", () => {
    expect(streak(["2026-12-17", "2026-12-16", "2026-12-15", "2026-12-13"], today)).toBe(3);
  });
  it("starts from yesterday when today has no completion yet", () => {
    expect(streak(["2026-12-16", "2026-12-15"], today)).toBe(2);
  });
  it("is 0 when yesterday and today are both empty", () => {
    expect(streak(["2026-12-15"], today)).toBe(0);
  });
  it("picks up a backfilled gap day", () => {
    const before = ["2026-12-17", "2026-12-15", "2026-12-14"];
    expect(streak(before, today)).toBe(1);
    expect(streak([...before, "2026-12-16"], today)).toBe(4);
  });
  it("crosses month and year boundaries", () => {
    expect(streak(["2027-01-01", "2026-12-31", "2026-12-30"], "2027-01-01")).toBe(3);
  });
  it("ignores future dates", () => {
    expect(streak(["2026-12-18", "2026-12-17"], today)).toBe(1);
  });
});

describe("sessionSeconds", () => {
  it("sums stopped sessions and counts a running one up to now", () => {
    const s = [
      { started_at: "2026-12-17T00:00:00Z", ended_at: "2026-12-17T00:25:00Z" },
      { started_at: "2026-12-17T01:00:00Z", ended_at: "2026-12-17T01:10:20Z" },
      { started_at: "2026-12-17T02:00:00Z", ended_at: null },
    ];
    expect(sessionSeconds(s.slice(0, 2))).toBe(35 * 60 + 20);
    expect(sessionSeconds(s, Date.parse("2026-12-17T02:05:07Z"))).toBe(40 * 60 + 27);
    expect(sessionSeconds([])).toBe(0);
  });
});

describe("heatmap / between / seconds", () => {
  const tasks = [t("2026-12-17", true, 30), t("2026-12-17", false, 10), t("2026-12-04", true, 20), t("2026-12-03", true, 99)];
  it("covers exactly the last 14 days, oldest first", () => {
    const cells = heatmap(tasks, "2026-12-17");
    expect(cells).toHaveLength(14);
    expect(cells[0]).toEqual({ date: "2026-12-04", total: 1, done: 1, rate: 100 });
    expect(cells[13]).toEqual({ date: "2026-12-17", total: 2, done: 1, rate: 50 });
    expect(cells[5].rate).toBeNull();
  });
  it("filters inclusive ranges and sums seconds", () => {
    expect(between(tasks, "2026-12-04", "2026-12-17")).toHaveLength(3);
    expect(totalSeconds(tasks)).toBe(159);
    expect(formatDuration(159)).toBe("2분 39초");
    expect(formatDuration(45)).toBe("45초");
    expect(formatDuration(120)).toBe("2분 0초");
    expect(formatDuration(3723)).toBe("1시간 2분 3초");
    expect(formatDuration(0)).toBe("0초");
  });
});
