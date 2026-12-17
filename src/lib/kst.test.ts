import { describe, expect, it } from "vitest";
import { addDays, isQuietHour, isQuietNow, isValidDate, kstDate, kstHour } from "./kst";

describe("kstDate / kstHour", () => {
  it("rolls over to the next day at 15:00 UTC (00:00 KST)", () => {
    expect(kstDate(new Date("2026-12-17T14:59:59Z"))).toBe("2026-12-17");
    expect(kstDate(new Date("2026-12-17T15:00:00Z"))).toBe("2026-12-18");
    expect(kstHour(new Date("2026-12-17T15:00:00Z"))).toBe(0);
  });

  it("handles year boundary", () => {
    expect(kstDate(new Date("2026-12-31T15:30:00Z"))).toBe("2027-01-01");
  });

  it("is independent of the machine timezone (instant-based)", () => {
    expect(kstDate(new Date(Date.UTC(2026, 5, 30, 23, 0)))).toBe("2026-07-01");
    expect(kstHour(new Date(Date.UTC(2026, 5, 30, 23, 0)))).toBe(8);
  });
});

describe("addDays", () => {
  it("crosses month, year and leap day", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-17", -13)).toBe("2026-12-04");
  });
});

describe("isValidDate", () => {
  it("accepts real dates only", () => {
    expect(isValidDate("2028-02-29")).toBe(true);
    expect(isValidDate("2026-02-29")).toBe(false);
    expect(isValidDate("2026-2-1")).toBe(false);
    expect(isValidDate("2026-12-17T00:00")).toBe(false);
  });
});

describe("isQuietHour", () => {
  it("wraps past midnight (23 → 8)", () => {
    expect(isQuietHour(23, 23, 8)).toBe(true);
    expect(isQuietHour(0, 23, 8)).toBe(true);
    expect(isQuietHour(7, 23, 8)).toBe(true);
    expect(isQuietHour(8, 23, 8)).toBe(false);
    expect(isQuietHour(22, 23, 8)).toBe(false);
  });

  it("works within one day (1 → 6) and is off when start === end", () => {
    expect(isQuietHour(1, 1, 6)).toBe(true);
    expect(isQuietHour(6, 1, 6)).toBe(false);
    expect(isQuietHour(3, 5, 5)).toBe(false);
  });

  it("isQuietNow uses KST, not UTC", () => {
    // 14:30 UTC = 23:30 KST → quiet with defaults
    expect(isQuietNow({ quiet_start_hour: 23, quiet_end_hour: 8 }, new Date("2026-12-17T14:30:00Z"))).toBe(true);
    // 23:30 UTC = 08:30 KST → not quiet
    expect(isQuietNow({ quiet_start_hour: 23, quiet_end_hour: 8 }, new Date("2026-12-17T23:30:00Z"))).toBe(false);
  });
});
