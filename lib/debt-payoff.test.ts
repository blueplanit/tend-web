import { describe, expect, it } from "vitest";
import {
  allocateMonth,
  comparePayoffOrders,
  highestRateOrder,
  MAXIMUM_MONTHS,
  raiseMonthlyAmount,
  simulatePayoff,
  smallestBalanceOrder,
  type PayoffDebt,
} from "./debt-payoff";
import { debt } from "./test-utils/payoff-debt";

const ids = (debts: PayoffDebt[]) => debts.map(({ id }) => id);

// Tend's own cases, from tend/TendShared PlanTest.kt, with the same inputs and the same
// expected numbers. A failure here means that the website and Tend disagree.
describe("Tend's plan cases", () => {
  it("splits the monthly amount into minimums, then the first debt", () => {
    const order = highestRateOrder([
      debt("Visa", 3180, 0.24, 95),
      debt("Loan", 5900, 0.055, 120),
      debt("Car", 1080, 0.072, 180),
    ]);

    expect(ids(order)).toEqual(["Visa", "Car", "Loan"]);
    expect(allocateMonth(order, 520)).toEqual([220, 180, 120]);
    expect(comparePayoffOrders(order, 520)).toMatchObject({ minimumsTotal: 395, isBelowMinimums: false, firstMonth: { extra: 125 } });
  });

  it("spills the money that the first debt cannot use to the next debt", () => {
    const order = smallestBalanceOrder([debt("Big", 4000, 0.1, 80), debt("Small", 150, 0.2, 25)]);

    expect(ids(order)).toEqual(["Small", "Big"]);
    expect(allocateMonth(order, 500)).toEqual([150, 350]);
  });

  it("pays the minimums when the monthly amount is below them, and says so", () => {
    const debts = [debt("Visa", 3180, 0.24, 95), debt("Car", 1080, 0.072, 180)];

    expect(allocateMonth(debts, 200)).toEqual([95, 180]);
    expect(comparePayoffOrders(debts, 200)).toMatchObject({ isBelowMinimums: true, minimumsTotal: 275, firstMonth: { extra: 0 } });
    expect(comparePayoffOrders(debts, 275).isBelowMinimums).toBe(false);
  });

  it("saves little with highest rate first when the rates are close", () => {
    const result = comparePayoffOrders([debt("A", 800, 0.19, 25), debt("B", 4000, 0.2, 80)], 400);

    expect(result.interestDifference).toBeLessThanOrEqual(100);
    expect(result.highestRateFirst.finishes).toBe(true);
  });

  it("saves more with highest rate first when the rates are far apart", () => {
    const result = comparePayoffOrders(
      [debt("Card", 6000, 0.29, 120), debt("Loan", 1500, 0.04, 50, "simple-daily")],
      400,
    );

    expect(result.interestDifference).toBeGreaterThan(100);
    expect(result.highestRateFirst.interest).toBeLessThanOrEqual(result.smallestFirst.interest);
  });

  it("agrees with a simple hand-worked plan: $1,200 at 0%, $100 a month", () => {
    expect(simulatePayoff([debt("Zero", 1200, 0, 100)], 100)).toEqual({
      months: 12,
      interest: 0,
      finishes: true,
      clearMonths: [{ id: "Zero", month: 12 }],
    });
  });

  it("never finishes when the payments are below the interest", () => {
    const outcome = simulatePayoff([debt("Card", 10000, 0.3, 50)], 50);

    expect(outcome).toMatchObject({ finishes: false, months: MAXIMUM_MONTHS, clearMonths: [{ month: null }] });
  });
});

describe("the check against the minimum payments", () => {
  it("compares the exact minimum, not a total rounded to cents", () => {
    // 33.335 rounds up to 33.34, which is above 33.335.
    expect(comparePayoffOrders([debt("Card", 500, 0.1, 33.335)], 33.335).isBelowMinimums).toBe(false);
  });

  it("accepts an amount equal to the minimums when their binary sum is a little higher", () => {
    // In binary, 0.1 + 0.2 is above 0.3.
    const debts = [debt("A", 5, 0.1, 0.1), debt("B", 5, 0.1, 0.2)];

    expect(comparePayoffOrders(debts, 0.3).isBelowMinimums).toBe(false);
  });

  it("says so when the amount is a little below the minimums", () => {
    expect(comparePayoffOrders([debt("Card", 500, 0.1, 33.335)], 33.334).isBelowMinimums).toBe(true);
  });
});

describe("the payoff orders", () => {
  it("puts the higher APR first when two balances are the same", () => {
    expect(ids(smallestBalanceOrder([debt("Low", 500, 0.1, 25), debt("High", 500, 0.2, 25)]))).toEqual([
      "High",
      "Low",
    ]);
  });

  it("puts the smaller balance first when two APRs are the same", () => {
    expect(ids(highestRateOrder([debt("Big", 900, 0.2, 25), debt("Small", 500, 0.2, 25)]))).toEqual([
      "Small",
      "Big",
    ]);
  });

  it("says when both orders are the same, and gives the same result for both", () => {
    const result = comparePayoffOrders([debt("Big", 4000, 0.1, 80), debt("Small", 500, 0.25, 25)], 300);

    expect(result.sameOrder).toBe(true);
    expect(result.smallestFirst).toEqual(result.highestRateFirst);
    expect(result.interestDifference).toBe(0);
  });
});

describe("the monthly interest", () => {
  // Cleared in month 1, so the total interest is one month of interest.
  it("compounds each day on a credit card", () => {
    // 1200 × ((1 + 0.24 ÷ 365) ^ (365 ÷ 12) − 1) = 24.2335…
    expect(simulatePayoff([debt("Card", 1200, 0.24, 25)], 2000)).toEqual({
      months: 1,
      interest: 24.23,
      finishes: true,
      clearMonths: [{ id: "Card", month: 1 }],
    });
  });

  it("does not compound on a simple daily loan", () => {
    // 1200 × 0.24 ÷ 12 = 24
    expect(simulatePayoff([debt("Loan", 1200, 0.24, 25, "simple-daily")], 2000).interest).toBe(24);
  });

  it("rounds half a cent up, as Tend does", () => {
    // 100.50 × 0.12 ÷ 12 = 1.005. In binary, 1.005 × 100 is a little below 100.5.
    expect(simulatePayoff([debt("Loan", 100.5, 0.12, 25, "simple-daily")], 200).interest).toBe(1.01);
  });

  it("follows a two-month plan worked by hand", () => {
    // Month 1: 1000 + 10 − 600 = 410. Month 2: 410 + 4.10, then cleared. Interest: 14.10.
    expect(simulatePayoff([debt("Loan", 1000, 0.12, 50, "simple-daily")], 600)).toMatchObject({
      months: 2,
      interest: 14.1,
    });
  });
});

describe("the simulated plan", () => {
  it("pays the minimums when the monthly amount is below them", () => {
    // $300 at 0% with a $100 minimum. The $10 monthly amount changes nothing.
    expect(simulatePayoff([debt("Zero", 300, 0, 100)], 10)).toMatchObject({ months: 3, finishes: true });
  });
});

describe("a cleared debt", () => {
  it("frees its payment for the next debt, and keeps the month that cleared it", () => {
    // $100 a month on $300 at 0%, in two debts. Month 1 clears A and gives B the rest.
    const outcome = simulatePayoff([debt("A", 60, 0, 30), debt("B", 240, 0, 30)], 100);

    expect(outcome.months).toBe(3);
    expect(outcome.clearMonths).toEqual([
      { id: "A", month: 1 },
      { id: "B", month: 3 },
    ]);
  });
});

describe("the first month's split", () => {
  it("gives the minimums, and the rest as extra", () => {
    const debts = [debt("A", 900, 0.19, 35), debt("B", 3200, 0.24, 95)];

    expect(comparePayoffOrders(debts, 200).firstMonth).toEqual({ minimums: 130, extra: 70 });
    expect(comparePayoffOrders(debts, 130).firstMonth).toEqual({ minimums: 130, extra: 0 });
  });

  it("adds the first interest of a debt that its minimum clears", () => {
    // $500 and $10.10 of interest, then the $100 minimum. Tend's total of the minimums is $600.
    const debts = [debt("A", 500, 0.24, 600), debt("B", 3000, 0.2, 100)];

    const comparison = comparePayoffOrders(debts, 700);

    expect(comparison.firstMonth).toEqual({ minimums: 610.1, extra: 89.9 });
    expect(comparison.minimumsTotal).toBe(600);
  });

  it("has no extra when the first interest takes it", () => {
    const debts = [debt("A", 100, 1, 150, "simple-daily"), debt("B", 5000, 0.1, 100)];

    expect(comparePayoffOrders(debts, 205).firstMonth).toEqual({ minimums: 205, extra: 0 });
  });
});

describe("the raised monthly amount", () => {
  it("adds $50 to an amount that covers the minimums", () => {
    expect(raiseMonthlyAmount(400, 210)).toEqual({ monthlyAmount: 450, added: 50 });
  });

  it("adds $50 to the minimums when they are higher, and gives the whole difference", () => {
    expect(raiseMonthlyAmount(100, 310)).toEqual({ monthlyAmount: 360, added: 260 });
    expect(raiseMonthlyAmount(100.1, 310)).toEqual({ monthlyAmount: 360, added: 259.9 });
  });
});
