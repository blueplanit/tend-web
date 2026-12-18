import { describe, expect, it } from "vitest";
import { comparePayoffOrders, MAXIMUM_MONTHS, simulatePayoff, smallestBalanceOrder } from "./debt-payoff";
import { planCsv, planSnowball, type PlanChange, type SnowballPlan } from "./debt-snowball";
import { debt } from "./test-utils/payoff-debt";

// The example of the Brief (tend-marketing seo-aeo/content/debt-snowball-calculator/brief.md).
const cards = [debt("Card A", 1000, 0.24, 40), debt("Card B", 3000, 0.2, 90), debt("Card C", 6000, 0.18, 180)];

const payoffMonth = (plan: Pick<SnowballPlan, "payoffMonths">, id: string) =>
  plan.payoffMonths.find((payoff) => payoff.id === id)?.month;

const minimumsOnly = (startMonth: number, length: number, id = "tight"): PlanChange => ({
  id,
  type: "minimumsOnly",
  startMonth,
  length,
});
const differentAmount = (startMonth: number, length: number, amount: number, id = "different"): PlanChange => ({
  id,
  type: "differentAmount",
  startMonth,
  length,
  amount,
});
const oneTimeExtra = (startMonth: number, amount: number, id = "extra"): PlanChange => ({
  id,
  type: "oneTimeExtra",
  startMonth,
  amount,
});

describe("Tend parity", () => {
  it("equals Tend's smallest-balance-first plan when there are no plan changes", () => {
    const plan = planSnowball(cards, 500);
    const tend = comparePayoffOrders(cards, 500).smallestFirst;

    expect(plan).toMatchObject({ months: tend.months, interest: tend.interest, finishes: tend.finishes });
    expect(plan.payoffMonths).toEqual(tend.clearMonths);
  });

  it("equals Tend's plan for debts with both interest types and a tie in balance", () => {
    const debts = [
      debt("Loan", 2500, 0.07, 120, "simple-daily"),
      debt("Store", 800, 0.29, 30),
      debt("Visa", 2500, 0.22, 75),
    ];
    const tend = comparePayoffOrders(debts, 380).smallestFirst;

    expect(planSnowball(debts, 380)).toMatchObject({ months: tend.months, interest: tend.interest });
    expect(planSnowball(debts, 380).payoffMonths).toEqual(tend.clearMonths);
  });

  it("gives the minimums-only case of Tend's maths with a monthly amount of 0", () => {
    const tend = simulatePayoff(smallestBalanceOrder(cards), 0);

    expect(planSnowball(cards, 500).minimumsOnly).toMatchObject({ months: tend.months, interest: tend.interest });
  });
});

// The Tool Page tests of the Brief. A month that differs is a bug. The interest can differ by a
// few dollars from the Brief, which rounds it.
describe("the Brief's Tool Page tests", () => {
  it("T1: the example, with no changes", () => {
    const plan = planSnowball(cards, 500);

    expect(plan.months).toBe(25);
    expect(plan.payoffMonths).toEqual([
      { id: "Card A", month: 5 },
      { id: "Card B", month: 15 },
      { id: "Card C", month: 25 },
    ]);
    expect(plan.interest).toBe(2081.66);
  });

  it("T2: minimums only", () => {
    const { minimumsOnly: plan } = planSnowball(cards, 500);

    expect(plan.months).toBe(50);
    expect([payoffMonth(plan, "Card A"), payoffMonth(plan, "Card C"), payoffMonth(plan, "Card B")]).toEqual([
      36, 47, 50,
    ]);
    expect(plan.interest).toBeCloseTo(4250, -1);
  });

  it("T3: minimums only in months 3 and 4", () => {
    const plan = planSnowball(cards, 500, [minimumsOnly(3, 2)]);

    expect(plan.months).toBe(26);
    expect(payoffMonth(plan, "Card A")).toBe(7);
    expect(plan.interest).toBeCloseTo(2240, -1);
  });

  it("T4: a one-time extra of $1,000 in month 6", () => {
    const plan = planSnowball(cards, 500, [oneTimeExtra(6, 1000)]);

    expect(plan.months).toBe(22);
    expect(payoffMonth(plan, "Card B")).toBe(11);
    expect(plan.interest).toBeCloseTo(1770, -1);
  });

  it("T5: a different amount of $400 in months 10 to 12", () => {
    const plan = planSnowball(cards, 500, [differentAmount(10, 3, 400)]);

    expect(plan.months).toBe(25);
    expect(payoffMonth(plan, "Card B")).toBe(16);
    expect(plan.interest).toBeCloseTo(2150, -1);
  });

  it("T6: a different amount of $200 in month 2 is raised to the minimums", () => {
    const plan = planSnowball(cards, 500, [differentAmount(2, 1, 200)]);
    const asMinimums = planSnowball(cards, 500, [minimumsOnly(2, 1)]);

    expect(plan.raisedMonths).toEqual([2]);
    expect(payoffMonth(plan, "Card A")).toBe(6);
    expect(plan.interest).toBeCloseTo(2170, -1);
    expect(plan).toMatchObject({ months: asMinimums.months, interest: asMinimums.interest });
  });

  it("T7: T3, T4 and T5 together", () => {
    const plan = planSnowball(cards, 500, [minimumsOnly(3, 2), oneTimeExtra(6, 1000), differentAmount(10, 3, 400)]);

    expect(plan.months).toBe(24);
    expect(payoffMonth(plan, "Card A")).toBe(6);
    expect(payoffMonth(plan, "Card B")).toBe(14);
    expect(plan.interest).toBeCloseTo(1970, -1);
  });

  it("T8: two debts of the same balance, the higher APR first", () => {
    const plan = planSnowball([debt("Low", 2000, 0.15, 60), debt("High", 2000, 0.25, 60)], 300);

    expect(plan.payoffMonths[0]).toEqual({ id: "High", month: 10 });
    expect(plan.months).toBe(16);
  });
});

describe("minimums only", () => {
  it("stops the minimum of a paid-off debt, and moves nothing to the next debt", () => {
    // At 0%, A is paid off in month 2. B keeps its $50 minimum: 400 ÷ 50 = 8 months.
    const { minimumsOnly: plan } = planSnowball([debt("A", 100, 0, 50), debt("B", 400, 0, 50)], 500);

    expect(plan.payoffMonths).toEqual([
      { id: "A", month: 2 },
      { id: "B", month: 8 },
    ]);
    expect(plan.schedule[2].total).toBe(50);
  });

  it("ignores the plan changes", () => {
    const plan = planSnowball(cards, 500, [oneTimeExtra(1, 5000)]);

    expect(plan.minimumsOnly.months).toBe(planSnowball(cards, 500).minimumsOnly.months);
  });
});

describe("a change of minimums only", () => {
  // At 0%, so each month is easy to check by hand.
  const zero = [debt("A", 100, 0, 50), debt("B", 1000, 0, 50)];

  it("pauses the rollover, and the rollover starts again after it", () => {
    // Month 1: A 100 (paid off), B 100. Months 2–3: B 50 each. Month 4 on: B 200.
    const plan = planSnowball(zero, 200, [minimumsOnly(2, 2)]);

    expect(plan.schedule.slice(0, 4).map(({ total }) => total)).toEqual([200, 50, 50, 200]);
    expect(plan.schedule[1]).toMatchObject({ rule: "minimumsOnly", changeIds: ["tight"] });
    // 1000 − 100 − 50 − 50 = 800 after month 3, then 4 months of 200.
    expect(plan.months).toBe(7);
  });

  it("still adds a one-time extra on top", () => {
    const plan = planSnowball(zero, 200, [minimumsOnly(2, 2), oneTimeExtra(2, 100)]);

    expect(plan.schedule[1]).toMatchObject({ total: 150, extra: 100, changeIds: ["tight", "extra"] });
  });
});

describe("a different amount", () => {
  it("sets the total of each month in the change", () => {
    const plan = planSnowball([debt("A", 1000, 0, 50)], 200, [differentAmount(1, 2, 120)]);

    expect(plan.schedule.slice(0, 3).map(({ total }) => total)).toEqual([120, 120, 200]);
    expect(plan.raisedMonths).toEqual([]);
  });

  it("is raised to the minimums when it is below them, and the month is recorded", () => {
    const plan = planSnowball(cards, 500, [differentAmount(3, 2, 100)]);

    expect(plan.raisedMonths).toEqual([3, 4]);
    expect(plan.schedule[2]).toMatchObject({ isRaised: true, total: 310 });
  });

  it("is not raised when it equals the minimums", () => {
    expect(planSnowball(cards, 500, [differentAmount(1, 1, 310)]).raisedMonths).toEqual([]);
  });
});

describe("a one-time extra", () => {
  it("goes to the first debt in the payoff order and spills to the next", () => {
    // Month 1: A gets its 50 minimum and the 450 rest of 500, so 400 spills to B.
    const plan = planSnowball([debt("A", 100, 0, 50), debt("B", 1000, 0, 50)], 100, [oneTimeExtra(1, 400)]);

    expect(plan.schedule[0].payments).toEqual([
      { id: "A", payment: 100, balance: 0 },
      { id: "B", payment: 400, balance: 600 },
    ]);
  });
});

describe("a one-time extra on a monthly amount below the minimums", () => {
  // At 0%, so each month is easy to check by hand.
  const single = [debt("A", 5000, 0, 200)];

  it("adds on top of the minimums that the plan pays", () => {
    const plan = planSnowball(single, 100, [oneTimeExtra(1, 50)]);

    expect(plan.schedule[0]).toMatchObject({ total: 250, extra: 50 });
    expect(plan.schedule[1].total).toBe(200);
  });

  it("adds on top of a different amount that the plan raises to the minimums", () => {
    const plan = planSnowball(single, 500, [differentAmount(1, 1, 100), oneTimeExtra(1, 50)]);

    expect(plan.schedule[0]).toMatchObject({ isRaised: true, total: 250, extra: 50 });
  });

  it("adds on top of a month of minimums only", () => {
    const plan = planSnowball(single, 100, [minimumsOnly(1, 1), oneTimeExtra(1, 50)]);

    expect(plan.schedule[0]).toMatchObject({ total: 250, extra: 50 });
  });
});

describe("the precedence of overlapping changes", () => {
  const zero = [debt("A", 5000, 0, 50)];

  it("use the change with the later start month", () => {
    const plan = planSnowball(zero, 200, [differentAmount(1, 4, 300, "first"), minimumsOnly(3, 1, "later")]);

    expect(plan.schedule.slice(0, 5).map(({ total }) => total)).toEqual([300, 300, 50, 300, 200]);
    expect(plan.schedule[2].changeIds).toEqual(["first", "later"]);
  });

  it("use the change added later when two start in the same month", () => {
    const plan = planSnowball(zero, 200, [minimumsOnly(2, 2, "first"), differentAmount(2, 2, 400, "second")]);

    expect(plan.schedule[1].total).toBe(400);
  });

  it("add each one-time extra on top", () => {
    const plan = planSnowball(zero, 200, [differentAmount(1, 1, 300), oneTimeExtra(1, 25, "x"), oneTimeExtra(1, 75, "y")]);

    expect(plan.schedule[0]).toMatchObject({ total: 400, extra: 100 });
  });
});

describe("a change after the plan's end", () => {
  it("has no effect, and the plan records it", () => {
    const plan = planSnowball(cards, 500, [minimumsOnly(25, 1, "last"), minimumsOnly(26, 3, "late")]);

    expect(plan.noEffectChangeIds).toEqual(["late"]);
    expect(plan.schedule.map(({ month }) => month).at(-1)).toBe(plan.months);
  });

  it("counts from the end of the plan with all the changes", () => {
    // The extra makes the plan end in month 22, so a change from month 23 has no effect.
    const plan = planSnowball(cards, 500, [oneTimeExtra(6, 1000), minimumsOnly(23, 1, "late")]);

    expect(plan.noEffectChangeIds).toEqual(["late"]);
  });

  it("shows what the changes do, against the plan with no changes", () => {
    const plan = planSnowball(cards, 500, [oneTimeExtra(6, 1000)]);

    expect(plan.withoutChanges).toMatchObject({ months: 25, interest: 2081.66 });
  });
});

describe("the 600-month limit", () => {
  it("applies to the snowball", () => {
    const plan = planSnowball([debt("Card", 10000, 0.3, 50)], 50);

    expect(plan).toMatchObject({ finishes: false, months: MAXIMUM_MONTHS, payoffMonths: [{ month: null }] });
    expect(plan.schedule).toHaveLength(MAXIMUM_MONTHS);
  });

  it("applies to minimums only", () => {
    // The plan finishes with $400 a month. The $50 minimum never does.
    const plan = planSnowball([debt("Card", 10000, 0.3, 50)], 400);

    expect(plan.finishes).toBe(true);
    expect(plan.minimumsOnly).toMatchObject({ finishes: false, months: MAXIMUM_MONTHS });
  });

  it("keeps every change of a plan that never finishes", () => {
    const plan = planSnowball([debt("Card", 10000, 0.3, 50)], 50, [minimumsOnly(400, 1)]);

    expect(plan.noEffectChangeIds).toEqual([]);
  });
});

describe("the stages of where the money goes", () => {
  it("match the example in the Brief", () => {
    expect(planSnowball(cards, 500).stages).toEqual([
      {
        firstMonth: 1,
        lastMonth: 5,
        rule: "plan",
        changeIds: [],
        payments: [
          { id: "Card A", payment: 230 },
          { id: "Card B", payment: 90 },
          { id: "Card C", payment: 180 },
        ],
      },
      {
        firstMonth: 6,
        lastMonth: 15,
        rule: "plan",
        changeIds: [],
        payments: [
          { id: "Card B", payment: 320 },
          { id: "Card C", payment: 180 },
        ],
      },
      { firstMonth: 16, lastMonth: 25, rule: "plan", changeIds: [], payments: [{ id: "Card C", payment: 500 }] },
    ]);
  });

  it("start a new stage for each plan change", () => {
    const stages = planSnowball(cards, 500, [minimumsOnly(3, 2)]).stages;

    expect(stages.slice(0, 3).map(({ firstMonth, lastMonth, rule }) => [firstMonth, lastMonth, rule])).toEqual([
      [1, 2, "plan"],
      [3, 4, "minimumsOnly"],
      [5, 7, "plan"],
    ]);
  });
});

describe("highest rate first", () => {
  it("uses the same debts, monthly amount and plan changes", () => {
    const debts = [debt("Small", 800, 0.1, 30), debt("Big", 4000, 0.28, 90)];
    const changes = [minimumsOnly(3, 2)];
    const plan = planSnowball(debts, 400, changes);

    expect(plan.highestRateFirst.sameOrder).toBe(false);
    expect(plan.highestRateFirst.payoffMonths.map(({ id }) => id)).toEqual(["Big", "Small"]);
    expect(plan.highestRateFirst.interest).toBeLessThan(plan.interest);
  });

  it("gives the same result when the two orders are the same", () => {
    const plan = planSnowball([debt("Big", 4000, 0.1, 80), debt("Small", 500, 0.25, 25)], 300, [minimumsOnly(2, 1)]);

    expect(plan.highestRateFirst).toMatchObject({ sameOrder: true, months: plan.months, interest: plan.interest });
  });
});

describe("the CSV", () => {
  const labels = {
    month: "Month",
    calendarMonth: "Calendar month",
    debt: "Debt",
    payment: "Payment",
    balance: "Balance after",
    change: "Plan change",
  };
  const calendarMonth = (month: number) => `M${month}`;
  // The text of the plan change column comes from the caller, as in the printout.
  const changeNote = ({ rule, amount, isRaised, extra }: SnowballPlan["schedule"][number]) =>
    [rule === "plan" ? "" : `${rule} ${amount}${isRaised ? " raised" : ""}`, extra > 0 ? `extra ${extra}` : ""]
      .filter(Boolean)
      .join("; ");
  const csv = (debts: Parameters<typeof planSnowball>[0], amount: number, changes: PlanChange[] = []) =>
    planCsv(planSnowball(debts, amount, changes), {
      names: new Map(debts.map(({ id }) => [id, id])),
      calendarMonth,
      changeNote,
      labels,
    })
      .trimEnd()
      .split("\r\n");

  it("has a header and one row for each month and open debt", () => {
    // Month 1: A 100 (paid off), B 100. Months 2–3: B only.
    const lines = csv([debt("A", 100, 0, 50), debt("B", 300, 0, 50)], 200);

    expect(lines).toEqual([
      "Month,Calendar month,Debt,Payment,Balance after,Plan change",
      "1,M1,A,100.00,0.00,",
      "1,M1,B,100.00,200.00,",
      "2,M2,B,200.00,0.00,",
    ]);
  });

  it("names the plan change of each month", () => {
    const lines = csv([debt("A", 1000, 0, 100)], 200, [differentAmount(1, 1, 50), oneTimeExtra(2, 10)]);

    expect(lines[1]).toBe("1,M1,A,100.00,900.00,differentAmount 50 raised");
    expect(lines[2]).toBe("2,M2,A,210.00,690.00,extra 10");
  });

  it("quotes a name with a comma, and keeps a spreadsheet from reading a name as a formula", () => {
    const lines = csv([debt("Visa, old", 100, 0, 100), debt("=SUM(A1)", 100, 0, 100)], 200);

    expect(lines[1]).toBe('1,M1,"Visa, old",100.00,0.00,');
    expect(lines[2]).toBe("1,M1,'=SUM(A1),100.00,0.00,");
  });
});
