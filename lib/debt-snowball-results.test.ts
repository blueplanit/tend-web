import { describe, expect, it } from "vitest";
import { highestRateFirstLine } from "./debt-snowball-results";
import { DEBT_SNOWBALL_COPY } from "./test-utils/tool-page-entry";

const labels = DEBT_SNOWBALL_COPY.labels.results.highestRateFirst;
// The plan starts in January 2027.
const MONTH = "2026-12";

const outcome = (months: number, interest: number, finishes = true) => ({ months, interest, finishes, payoffMonths: [] });
const plan = (snowball: ReturnType<typeof outcome>, highest: ReturnType<typeof outcome>, sameOrder = false) => ({
  ...snowball,
  highestRateFirst: { ...highest, sameOrder },
});

describe("highestRateFirstLine", () => {
  it("compares the interest and the payoff month of the plans of the two Payoff methods", () => {
    expect(highestRateFirstLine(plan(outcome(25, 2081.66), outcome(24, 1900)), MONTH, labels)).toBe(
      "Paying the highest rate first would cost $181.66 less and finish 1 month sooner.",
    );
  });

  it("says when the two orders are the same", () => {
    expect(highestRateFirstLine(plan(outcome(25, 2000), outcome(25, 2000), true), MONTH, labels)).toBe(
      "Paying the highest rate first gives the same order for these debts.",
    );
  });

  it("gives the payoff date of the highest-rate-first plan when only it finishes", () => {
    expect(highestRateFirstLine(plan(outcome(600, 90000, false), outcome(240, 30000)), MONTH, labels)).toBe(
      "Paying the highest rate first, the payoff date is December 2046. " +
        "The snowball does not pay off the debts within 600 months.",
    );
  });

  it("gives the payoff date of the snowball when only it finishes", () => {
    expect(highestRateFirstLine(plan(outcome(240, 30000), outcome(600, 90000, false)), MONTH, labels)).toBe(
      "Paying the highest rate first, the debts are not paid off within 600 months. " +
        "The snowball's payoff date is December 2046.",
    );
  });

  it("says when the plan of neither Payoff method finishes", () => {
    expect(highestRateFirstLine(plan(outcome(600, 90000, false), outcome(600, 80000, false)), MONTH, labels)).toBe(
      "Paying the highest rate first, the debts are not paid off within 600 months either.",
    );
  });
});
