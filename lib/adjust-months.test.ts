import { describe, expect, it } from "vitest";
import {
  adjustedMonthsNotes,
  differentAmountFloor,
  changeChipText,
  minimumsInMonth,
  minimumsOnlyNote,
  planNote,
  stripMonthLabel,
  stripMonths,
} from "./adjust-months";
import { planSnowball, type PlanChange } from "./debt-snowball";
import { debt } from "./test-utils/payoff-debt";
import { DEBT_SNOWBALL_COPY } from "./test-utils/tool-page-entry";

const labels = DEBT_SNOWBALL_COPY.labels.adjustMonths;
const changeNames = DEBT_SNOWBALL_COPY.labels.keepPlan.changes;

// The example of the Brief. The plan starts in January 2027.
const cards = [debt("Card A", 1000, 0.24, 40), debt("Card B", 3000, 0.2, 90), debt("Card C", 6000, 0.18, 180)];
const MONTH = "2026-12";
const names = new Map(cards.map(({ id }) => [id, id]));

const tight: PlanChange = { id: "tight", type: "minimumsOnly", startMonth: 3, length: 2 };
const refund: PlanChange = { id: "refund", type: "oneTimeExtra", startMonth: 6, amount: 1000 };

describe("stripMonths", () => {
  // Brief test T3: minimums only in months 3 and 4. Card A is paid off in month 7, the plan in month 26.
  const plan = planSnowball(cards, 500, [tight]);
  const strip = stripMonths(plan, [tight]);

  it("shows each month of the plan, then three months after it", () => {
    expect(strip.map(({ month }) => month)).toEqual(Array.from({ length: 29 }, (_, index) => index + 1));
    expect(strip.filter(({ isAfterPlan }) => isAfterPlan).map(({ month }) => month)).toEqual([27, 28, 29]);
    expect(strip[28]).toMatchObject({ total: 0, rule: "plan", hasExtra: false, paidOff: [] });
  });

  it("gives each month its rule, its total and the debts that it pays off", () => {
    expect(strip[0]).toMatchObject({ month: 1, rule: "plan", total: 500, paidOff: [] });
    expect(strip[2]).toMatchObject({ month: 3, rule: "minimumsOnly", total: 310 });
    expect(strip[3]).toMatchObject({ month: 4, rule: "minimumsOnly" });
    expect(strip[4]).toMatchObject({ month: 5, rule: "plan", total: 500 });
    expect(strip[6].paidOff).toEqual(["Card A"]);
    expect(strip.flatMap(({ paidOff }) => paidOff)).toEqual(["Card A", "Card B", "Card C"]);
  });

  it("marks a one-time extra and a raised month", () => {
    const low: PlanChange = { id: "low", type: "differentAmount", startMonth: 2, length: 1, amount: 200 };
    const changed = stripMonths(planSnowball(cards, 500, [refund, low]), [refund, low]);

    expect(changed[5]).toMatchObject({ month: 6, rule: "plan", hasExtra: true, total: 1500 });
    expect(changed[1]).toMatchObject({ month: 2, rule: "differentAmount", isRaised: true, total: 310 });
  });

  it("reaches a change that starts after the plan, so the reader can edit it", () => {
    const late: PlanChange = { id: "late", type: "minimumsOnly", startMonth: 40, length: 2 };
    const later = stripMonths(planSnowball(cards, 500, [late]), [late]);

    expect(later).toHaveLength(41);
    expect(later[39]).toMatchObject({ month: 40, rule: "minimumsOnly", isAfterPlan: true, total: 0 });
    expect(later[40]).toMatchObject({ month: 41, rule: "minimumsOnly", isAfterPlan: true });
  });

  it("stops at month 600 when the plan never finishes", () => {
    const never = stripMonths(planSnowball([debt("Loan", 100000, 0.24, 100)], 100), []);

    expect(never).toHaveLength(600);
    expect(never.some(({ isAfterPlan }) => isAfterPlan)).toBe(false);
  });
});

describe("stripMonthLabel", () => {
  const plan = planSnowball(cards, 500, [tight]);
  const strip = stripMonths(plan, [tight]);

  it("names the calendar month, its rule, its payment and its payoffs for a screen reader", () => {
    expect(stripMonthLabel(strip[0], MONTH, names, labels, changeNames)).toBe("January 2027. The usual plan. $500 in all.");
    expect(stripMonthLabel(strip[2], MONTH, names, labels, changeNames)).toBe("March 2027. Minimums only. $310 in all.");
    expect(stripMonthLabel(strip[6], MONTH, names, labels, changeNames)).toBe("July 2027. The usual plan. $500 in all. Card A paid off.");
    expect(stripMonthLabel(strip[27], MONTH, names, labels, changeNames)).toBe("April 2029. The usual plan. After the last payment.");
  });

  it("names a one-time extra", () => {
    const withRefund = stripMonths(planSnowball(cards, 500, [refund]), [refund]);

    expect(stripMonthLabel(withRefund[5], MONTH, names, labels, changeNames)).toBe(
      "June 2027. The usual plan. One-time extra. $1,500 in all.",
    );
  });
});

describe("minimumsInMonth", () => {
  it("adds the minimums of the debts that are still open at the start of the month", () => {
    // With no changes, Card A is paid off in month 5 and Card B in month 15.
    const plan = planSnowball(cards, 500);

    expect(minimumsInMonth(plan, cards, 1)).toBe(310);
    expect(minimumsInMonth(plan, cards, 5)).toBe(310);
    expect(minimumsInMonth(plan, cards, 6)).toBe(270);
    expect(minimumsInMonth(plan, cards, 16)).toBe(180);
  });

  it("adds no more than the balance of a debt in its payoff month, as the plan maths does", () => {
    // At 0%, A owes $30 with a $50 minimum: the first month pays $30 to A and $50 to B.
    const zero = [debt("A", 30, 0, 50), debt("B", 1000, 0, 50)];
    expect(minimumsInMonth(planSnowball(zero, 200), zero, 1)).toBe(80);

    // Card C owes $80.44 after month 24. With a month of interest, month 25 pays $81.66, not $180.
    const plan = planSnowball(cards, 500);
    expect(minimumsInMonth(plan, cards, 25)).toBeCloseTo(81.66, 2);
    expect(minimumsOnlyNote(plan, cards, 25, MONTH, labels)).toBe(
      "About $82, the minimums. The usual plan starts again after.",
    );
  });

  it("gives no minimums after the last payment of the plan", () => {
    // The plan pays off the last debt in month 25.
    const plan = planSnowball(cards, 500);

    expect(minimumsInMonth(plan, cards, 26)).toBeNull();
    expect(minimumsInMonth(plan, cards, 27)).toBeNull();
  });
});

describe("minimumsOnlyNote", () => {
  const plan = planSnowball(cards, 500);

  it("gives about what minimums only pays in a month of the plan", () => {
    expect(minimumsOnlyNote(plan, cards, 6, MONTH, labels)).toBe(
      "About $270, the minimums. The usual plan starts again after.",
    );
  });

  it("says that minimums only changes nothing after the last payment", () => {
    expect(minimumsOnlyNote(plan, cards, 26, MONTH, labels)).toBe(
      "These adjusted months come after the last payment, so they change nothing: February 2029.",
    );
    expect(minimumsOnlyNote(plan, cards, 27, MONTH, labels)).toBe(
      "These adjusted months come after the last payment, so they change nothing: March 2029.",
    );
  });
});

describe("planNote", () => {
  it("gives the monthly amount when the plan pays it", () => {
    expect(planNote(planSnowball(cards, 500), cards, 500, 6, labels)).toBe("$500 for all debts");
  });

  it("says that the plan pays the minimums when the monthly amount is below them", () => {
    // The minimums are $310 while Card A is open, then $270.
    const plan = planSnowball(cards, 100);

    expect(planNote(plan, cards, 100, 1, labels)).toBe(
      "About $310, the minimums, because the amount you set is below them.",
    );
    expect(planNote(planSnowball(cards, 300), cards, 300, 1, labels)).toBe(
      "About $310, the minimums, because the amount you set is below them.",
    );
  });

  it("gives the monthly amount after the last payment, as there are no minimums", () => {
    expect(planNote(planSnowball(cards, 500), cards, 500, 27, labels)).toBe("$500 for all debts");
  });
});

describe("changeChipText", () => {
  it("names the months and the type of a change", () => {
    expect(changeChipText(tight, MONTH, labels)).toBe("March 2027 to April 2027: minimums only");
    expect(changeChipText({ ...tight, length: 1 }, MONTH, labels)).toBe("March 2027: minimums only");
    expect(changeChipText(refund, MONTH, labels)).toBe("June 2027: $1,000 extra");
    expect(
      changeChipText({ id: "pay", type: "differentAmount", startMonth: 10, length: 3, amount: 412.5 }, MONTH, labels),
    ).toBe("October 2027 to December 2027: $412.50 a month");
  });
});

describe("adjustedMonthsNotes", () => {
  it("says nothing when every change has an effect and no month is raised", () => {
    expect(adjustedMonthsNotes({ raisedMonths: [], noEffectChangeIds: [] }, [tight], MONTH, labels)).toEqual([]);
  });

  it("names a raised month, with a caution on the cost that the tool doesn't show", () => {
    expect(adjustedMonthsNotes({ raisedMonths: [2], noEffectChangeIds: [] }, [], MONTH, labels)).toEqual([
      {
        kind: "caution",
        text: "February 2027 uses the minimums, because the amount you set is below them. Paying less than the minimum can add late fees and a higher rate. This tool doesn't show them.",
      },
    ]);
    expect(adjustedMonthsNotes({ raisedMonths: [2, 3, 4], noEffectChangeIds: [] }, [], MONTH, labels)).toEqual([
      {
        kind: "caution",
        text: "3 months use the minimums, because the amount you set is below them. Paying less than the minimum can add late fees and a higher rate. This tool doesn't show them.",
      },
    ]);
  });

  it("names the start months of the changes with no effect", () => {
    const late: PlanChange = { id: "late", type: "minimumsOnly", startMonth: 40, length: 1 };
    const later: PlanChange = { id: "later", type: "oneTimeExtra", startMonth: 30, amount: 50 };

    expect(
      adjustedMonthsNotes({ raisedMonths: [], noEffectChangeIds: ["late", "later"] }, [tight, late, later], MONTH, labels),
    ).toEqual([
      {
        kind: "info",
        text: "These adjusted months come after the last payment, so they change nothing: June 2029 and April 2030.",
      },
    ]);
  });
});

describe("differentAmountFloor", () => {
  // With no changes, Card A is paid off in month 5 and Card B in month 15.
  const plan = planSnowball(cards, 500);
  const lateFees = labels.notes.lateFees;

  it("names the minimums of the sheet's month, which drop as debts are paid off", () => {
    expect(differentAmountFloor(plan, cards, 3, MONTH, null, labels)).toEqual({
      minimums: 310,
      help: "Minimums in March 2027: $310",
      below: null,
    });
    expect(differentAmountFloor(plan, cards, 6, MONTH, null, labels)?.help).toBe("Minimums in June 2027: $270");
    expect(differentAmountFloor(plan, cards, 16, MONTH, null, labels)?.help).toBe("Minimums in April 2028: $180");
  });

  it("says nothing more for an amount at or above the minimums", () => {
    expect(differentAmountFloor(plan, cards, 3, MONTH, 310, labels)?.below).toBeNull();
    expect(differentAmountFloor(plan, cards, 3, MONTH, 400, labels)?.below).toBeNull();
  });

  it("says that the plan pays the minimums for an amount below them, with the cost it doesn't show", () => {
    expect(differentAmountFloor(plan, cards, 3, MONTH, 200, labels)?.below).toBe(
      `$200 is below the minimums of $310, so the plan pays the minimums. ${lateFees}`,
    );
    expect(differentAmountFloor(plan, cards, 6, MONTH, 300, labels)?.below).toBeNull();
  });

  it("has no floor after the last payment of the plan", () => {
    expect(differentAmountFloor(plan, cards, 40, MONTH, 100, labels)).toBeNull();
  });
});
