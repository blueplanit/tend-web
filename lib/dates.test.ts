import { describe, expect, it } from "vitest";
import { currentMonth, shortMonthAfter } from "./dates";

const MINUTE = 60 * 1000;

describe("currentMonth", () => {
  it.each([
    ["2026-12-01T00:00:00Z", "2026-12"],
    ["2026-12-31T23:59:59Z", "2026-12"],
    ["2027-01-01T00:00:00Z", "2027-01"],
  ])("names the UTC month of %s", (now, month) => {
    expect(currentMonth(new Date(now)).month).toBe(month);
  });

  // A page render can reuse a cached month until that month's own lifetime ends. The page then
  // lives for the whole lifetime again. So two lifetimes must fit before the next month.
  it.each([
    "2027-01-02T00:00:00Z",
    "2027-01-28T10:24:00Z",
    "2027-01-31T20:00:00Z",
    "2027-01-31T23:59:59Z",
    "2028-02-29T12:00:00Z",
    "2026-12-31T12:00:00Z",
  ])("expires a page that reuses the month of %s no later than half an hour into the next month", (read) => {
    const now = new Date(read);
    const nextMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);

    const { revalidate } = currentMonth(now);

    expect(now.getTime() + 2 * revalidate * 1000).toBeLessThanOrEqual(nextMonth + 30 * MINUTE);
    // Never so short that each visit renders the page again.
    expect(revalidate).toBeGreaterThanOrEqual(15 * 60);
  });
});

describe("shortMonthAfter", () => {
  it.each([
    ["2026-12", 1, { month: "Jan", year: "2027" }],
    ["2026-12", 3, { month: "Mar", year: "2027" }],
    ["2027-01", 0, { month: "Jan", year: "2027" }],
    ["2026-12", 600, { month: "Dec", year: "2076" }],
  ])("names the month %s plus %i months in short", (month, months, expected) => {
    expect(shortMonthAfter(month, months)).toEqual(expected);
  });
});
