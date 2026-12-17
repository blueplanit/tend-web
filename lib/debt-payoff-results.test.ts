import { describe, expect, it } from "vitest";
import { comparePayoffOrders, type PayoffDebt, simulatePayoff } from "./debt-payoff";
import { clearTimeline, firstStep, resultsHeadline } from "./debt-payoff-results";
import { debt } from "./test-utils/payoff-debt";
import { DEBT_PAYOFF_COPY } from "./test-utils/tool-page-entry";

function headline(debts: PayoffDebt[], monthlyAmount: number) {
  return resultsHeadline(
    comparePayoffOrders(debts, monthlyAmount),
    "2026-12",
    DEBT_PAYOFF_COPY.labels.messages,
  );
}

describe("the heading of the results", () => {
  it("gives the amount, then names the order that costs less first", () => {
    const debts = [
      debt("Visa", 4200, 0.229, 110),
      debt("Store card", 1150, 0.279, 40),
      debt("Student loan", 2600, 0.055, 60, "simple-daily"),
    ];

    expect(headline(debts, 400)).toEqual({
      heading: "$360.26 less interest",
      body: "Paying highest rate first vs. smallest balance first",
    });
  });

  it("swaps the two names when smallest balance first costs less", () => {
    // The card costs more each month than the loan, because its interest compounds. Its APR
    // is a little lower, so highest rate first pays the loan first.
    const debts = [debt("Card", 3000, 0.29, 90), debt("Loan", 6000, 0.292, 160, "simple-daily")];

    const { heading, body } = headline(debts, 500);

    expect(heading).toMatch(/^\$\d+\.\d\d less interest$/);
    expect(body).toBe("Paying smallest balance first vs. highest rate first");
  });

  it("says when the interest is the same to the cent", () => {
    const debts = [debt("A", 100, 0.1, 25), debt("B", 200, 0.2, 25)];

    expect(headline(debts, 5000)).toEqual({ heading: "Same interest either way" });
  });

  it("gives the date and the interest when both orders are the same", () => {
    const debts = [debt("Small", 500, 0, 25), debt("Big", 700, 0, 25)];

    expect(headline(debts, 100)).toEqual({
      heading: "Both orders are the same for these debts",
      body: "Debt-free in December 2027 (12 months), with $0.00 total interest.",
    });
  });

  it("gives the date of one debt, and compares nothing", () => {
    expect(headline([debt("Only", 1200, 0, 100)], 100)).toEqual({
      heading: "Debt-free in December 2027",
      body: "That is 12 months, with $0.00 total interest. Add another debt to compare two orders.",
    });
  });

  it("says so when no order finishes", () => {
    expect(headline([debt("Card", 10000, 0.3, 50)], 50)).toEqual(
      DEBT_PAYOFF_COPY.labels.messages.neverFinishes,
    );
  });

  it("gives no difference when only one order finishes", () => {
    const comparison = comparePayoffOrders([debt("A", 100, 0.1, 25), debt("B", 200, 0.2, 25)], 100);
    const smallestFirst = { ...comparison.smallestFirst, finishes: false };

    expect(
      resultsHeadline({ ...comparison, smallestFirst }, "2026-12", DEBT_PAYOFF_COPY.labels.messages),
    ).toEqual({ heading: "Only one order clears the debts within 600 months" });
  });
});

describe("the first step of the plan", () => {
  function step(debts: PayoffDebt[], monthlyAmount: number) {
    const comparison = comparePayoffOrders(debts, monthlyAmount);
    const names = new Map(debts.map(({ id }) => [id, id]));
    return firstStep(
      { debts, names, leftOut: [], monthlyAmount, comparison },
      "smallestFirst",
      false,
      DEBT_PAYOFF_COPY.labels.results,
    );
  }

  it("names the first debt in the payoff order", () => {
    expect(step([debt("Big", 2000, 0.2, 50), debt("Small", 900, 0.1, 25)], 200)).toBe(
      "Your extra $125 goes to Small first.",
    );
  });

  it("skips a debt that its own minimum clears", () => {
    // Tiny takes its $20 balance and $0.34 of interest. Next takes its $50 minimum.
    expect(step([debt("Tiny", 20, 0.2, 25), debt("Next", 1000, 0.2, 50)], 200)).toBe(
      "Your extra $129.66 goes to Next first.",
    );
  });

  it("counts the interest of the first month, which comes before the payments", () => {
    // Costly owes about $1,087 after its interest. Its minimum and the whole extra go to it.
    expect(step([debt("Costly", 1000, 1, 1000), debt("Next", 5000, 0.1, 100)], 1150)).toBe(
      "Your extra $50 goes to Costly first.",
    );
  });

  it("names no debt when there is no extra, or when the minimums clear every debt", () => {
    const { noExtra } = DEBT_PAYOFF_COPY.labels.results;

    expect(step([debt("A", 900, 0.1, 25), debt("B", 2000, 0.2, 50)], 75)).toBe(noExtra);
    expect(step([debt("A", 20, 0.1, 25), debt("B", 30, 0.2, 50)], 200)).toBe(noExtra);
    // The balances and the minimums leave $5. The first interest of A takes it.
    expect(step([debt("A", 100, 1, 150, "simple-daily"), debt("B", 5000, 0.1, 100)], 205)).toBe(noExtra);
  });

  it("gives one debt up to the monthly amount, or up to its minimum when that is higher", () => {
    expect(step([debt("Only", 100, 0, 25)], 500)).toBe("Up to $500 a month goes to this debt.");
    expect(step([debt("Only", 1000, 0, 50)], 20)).toBe("Up to $50 a month goes to this debt.");
    // The minimum clears the balance and its first $2.02 of interest.
    expect(step([debt("Only", 100, 0.24, 150)], 50)).toBe("Up to $102.02 a month goes to this debt.");
  });
});

describe("the timeline", () => {
  it("puts the debts in the order that they clear, and splits the plan between them", () => {
    // B comes last in the payoff order, but its own minimum clears it in month 2.
    const outcome = simulatePayoff([debt("A", 400, 0, 50), debt("B", 100, 0, 50)], 125);

    expect(outcome.months).toBe(4);
    expect(clearTimeline(outcome)).toEqual([
      { id: "B", month: 2, share: 0.5 },
      { id: "A", month: 4, share: 0.5 },
    ]);
  });

  it("puts a debt that never clears last, with no share", () => {
    const outcome = simulatePayoff([debt("Stuck", 10000, 0.3, 50), debt("Zero", 100, 0, 50)], 100);

    expect(clearTimeline(outcome)).toMatchObject([
      { id: "Zero", month: 2 },
      { id: "Stuck", month: null, share: 0 },
    ]);
  });
});
