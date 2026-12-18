import { describe, expect, it } from "vitest";
import { planSnowball, type PlanChange } from "./debt-snowball";
import { chartTexts, debtColors, snowballCharts } from "./debt-snowball-charts";
import { debt } from "./test-utils/payoff-debt";
import { DEBT_SNOWBALL_COPY } from "./test-utils/tool-page-entry";

const labels = DEBT_SNOWBALL_COPY.labels;
const nameOf = (...ids: string[]) => new Map(ids.map((id) => [id, id]));
const cardNames = nameOf("Card A", "Card B", "Card C");

// The example of the Brief. The snowball ends in month 25, minimums only in month 50 (T1, T2).
const cards = [debt("Card A", 1000, 0.24, 40), debt("Card B", 3000, 0.2, 90), debt("Card C", 6000, 0.18, 180)];
const cardsBalance = 10000;

// At 0%, so each month is easy to check by hand. The snowball pays 200 a month: A is paid off
// in month 1 and B in month 6 (100 in month 6). Minimums only pays 50 + 50, then 50: B in month 20.
const zero = [debt("A", 100, 0, 50), debt("B", 1000, 0, 50)];
const zeroBalance = 1100;

const tight: PlanChange = { id: "tight", type: "minimumsOnly", startMonth: 3, length: 2 };
const extra: PlanChange = { id: "extra", type: "oneTimeExtra", startMonth: 6, amount: 1000 };

const PHONE = 343;
const DESKTOP = 640;

describe("the month scale", () => {
  it("runs from now to the minimums-only payoff, the same in both charts", () => {
    const charts = snowballCharts(planSnowball(zero, 200), { width: DESKTOP, startBalance: zeroBalance });

    expect(charts.months.end).toBe(20);
    expect(charts.x(0)).toBe(charts.plotLeft);
    expect(charts.x(20)).toBe(DESKTOP - charts.plotRight);
    // Month 6 of the payments chart ends where month 6 of the balance chart is.
    const lastColumn = charts.payments.columns.at(-1)!;
    expect(lastColumn.month).toBe(6);
    expect(lastColumn.x + lastColumn.width).toBeCloseTo(charts.x(6));
  });

  it("puts round month ticks from now, with fewer ticks on a phone", () => {
    const plan = planSnowball(cards, 500);
    const desktop = snowballCharts(plan, { width: DESKTOP, startBalance: cardsBalance });
    const phone = snowballCharts(plan, { width: PHONE, startBalance: cardsBalance });

    expect(desktop.months.ticks.map(({ month }) => month)).toEqual([0, 6, 12, 18, 24, 30, 36, 42, 48]);
    expect(phone.months.ticks.map(({ month }) => month)).toEqual([0, 12, 24, 36, 48]);
    expectRoomBetweenTicks(desktop);
    expectRoomBetweenTicks(phone);
  });

  // The interest on this card is about $100 a month, more than its $50 minimum.
  const growing = [debt("Card", 5000, 0.24, 50)];

  it("ends at twice the snowball's months when minimums only never pays off the debts", () => {
    const plan = planSnowball(growing, 500);
    const charts = snowballCharts(plan, { width: PHONE, startBalance: 5000 });

    expect(plan.minimumsOnly.finishes).toBe(false);
    expect(charts.months.end).toBe(plan.months * 2);
    // The dashed line goes on past the right edge.
    expect(charts.balance.minimumsLine.isCut).toBe(true);
  });

  it("shows all 600 months, with readable ticks, when the snowball never pays off the debts", () => {
    const plan = planSnowball(growing, 60);
    const phone = snowballCharts(plan, { width: PHONE, startBalance: 5000 });

    expect(plan.finishes).toBe(false);
    expect(phone.months.end).toBe(600);
    expect(phone.months.ticks.map(({ month }) => month)).toEqual([0, 120, 240, 360, 480, 600]);
    expectRoomBetweenTicks(phone);
    expect(phone.payments.columns).toHaveLength(600);
  });
});

describe("the balance chart", () => {
  it("starts the line at the sum of the balances and ends it at $0 in the snowball's last month", () => {
    const charts = snowballCharts(planSnowball(zero, 200), { width: DESKTOP, startBalance: zeroBalance });
    const { snowballLine, money, plot } = charts.balance;

    expect(snowballLine.points[0]).toEqual({ x: charts.x(0), y: money.y(1100) });
    expect(snowballLine.points).toHaveLength(7);
    expect(snowballLine.points.at(-1)).toEqual({ x: charts.x(6), y: plot.bottom });
    expect(snowballLine.d).toMatch(/^M[\d.]+,[\d.]+(L[\d.]+,[\d.]+){6}$/);
  });

  it("draws the minimums-only line to $0 in its last month", () => {
    const charts = snowballCharts(planSnowball(zero, 200), { width: DESKTOP, startBalance: zeroBalance });
    const { minimumsLine, plot } = charts.balance;

    expect(minimumsLine.isCut).toBe(false);
    expect(minimumsLine.points).toHaveLength(21);
    expect(minimumsLine.points.at(-1)).toEqual({ x: charts.x(20), y: plot.bottom });
  });

  it("has round money ticks from $0 to above the highest balance", () => {
    const zeroCharts = snowballCharts(planSnowball(zero, 200), { width: DESKTOP, startBalance: zeroBalance });
    const cardCharts = snowballCharts(planSnowball(cards, 500), { width: PHONE, startBalance: cardsBalance });

    expect(zeroCharts.balance.money.ticks.map(({ label }) => label)).toEqual(["$0", "$250", "$500", "$750", "$1K", "$1.25K"]);
    expect(cardCharts.balance.money.ticks.map(({ label }) => label)).toEqual(["$0", "$2K", "$4K", "$6K", "$8K", "$10K"]);
    const { money, plot } = cardCharts.balance;
    expect(money.ticks[0].y).toBe(plot.bottom);
    expect(money.ticks.at(-1)!.y).toBe(plot.top);
  });

  it("makes room for a balance that grows above today's", () => {
    // The minimums do not cover the interest, so the minimums-only balance grows.
    const plan = planSnowball([debt("Card", 5000, 0.24, 50)], 500);
    const charts = snowballCharts(plan, { width: PHONE, startBalance: 5000 });
    const highest = Math.min(...charts.balance.minimumsLine.points.map(({ y }) => y));

    expect(highest).toBeGreaterThanOrEqual(charts.balance.plot.top);
    expect(charts.balance.money.ticks.at(-1)!.value).toBeGreaterThan(5000);
  });

  it("puts a marker on the snowball line at each payoff, in the order of the payoffs", () => {
    const charts = snowballCharts(planSnowball(zero, 200), { width: DESKTOP, startBalance: zeroBalance });
    const { money, plot } = charts.balance;

    expect(charts.balance.payoffs).toEqual([
      { id: "A", month: 1, x: charts.x(1), y: money.y(900) },
      { id: "B", month: 6, x: charts.x(6), y: plot.bottom },
    ]);
  });

  it("puts no marker for a debt that the snowball does not pay off", () => {
    const plan = planSnowball([debt("Small", 100, 0, 50), debt("Card", 5000, 0.24, 50)], 60);
    const charts = snowballCharts(plan, { width: PHONE, startBalance: 5100 });

    expect(charts.balance.payoffs.map(({ id }) => id)).toEqual(["Small"]);
  });
});

describe("the adjusted months of the balance chart", () => {
  it("marks each run of adjusted months, over the same months as their payment columns", () => {
    const charts = snowballCharts(planSnowball(cards, 500, [tight, extra]), { width: PHONE, startBalance: cardsBalance });

    expect(charts.balance.adjusted).toEqual([
      { first: 3, last: 4, changes: ["minimumsOnly"], x: charts.x(2), width: charts.x(4) - charts.x(2) },
      { first: 6, last: 6, changes: ["oneTimeExtra"], x: charts.x(5), width: charts.x(6) - charts.x(5) },
    ]);
  });

  it("marks nothing with no plan changes, or with a change after the plan ends", () => {
    const late: PlanChange = { id: "late", type: "minimumsOnly", startMonth: 10, length: 2 };

    expect(snowballCharts(planSnowball(zero, 200), { width: PHONE, startBalance: zeroBalance }).balance.adjusted).toEqual([]);
    expect(snowballCharts(planSnowball(zero, 200, [late]), { width: PHONE, startBalance: zeroBalance }).balance.adjusted).toEqual([]);
  });

  it("names both changes of a month with minimums only and a one-time extra", () => {
    const both: PlanChange = { id: "both", type: "oneTimeExtra", startMonth: 4, amount: 200 };
    const charts = snowballCharts(planSnowball(cards, 500, [tight, both]), { width: PHONE, startBalance: cardsBalance });

    expect(charts.balance.adjusted.map(({ first, last, changes }) => ({ first, last, changes }))).toEqual([
      { first: 3, last: 3, changes: ["minimumsOnly"] },
      { first: 4, last: 4, changes: ["minimumsOnly", "oneTimeExtra"] },
    ]);
  });

  it("keeps a band at least 3 px wide, so a single month shows over 600 months", () => {
    const plan = planSnowball([debt("Card", 5000, 0.24, 50)], 60, [{ ...extra, startMonth: 30 }]);
    const charts = snowballCharts(plan, { width: PHONE, startBalance: 5000 });

    expect(charts.balance.adjusted[0].width).toBe(3);
  });
});

describe("the payments chart", () => {
  it("stacks each month's payments by debt, in the payoff order, from the bottom", () => {
    const charts = snowballCharts(planSnowball(zero, 200), { width: DESKTOP, startBalance: zeroBalance });
    const { money, columns } = charts.payments;
    const [first, second] = columns;

    expect(money.ticks.at(-1)!.value).toBe(200);
    expect(first.segments).toEqual([
      { id: "A", payment: 100, y: money.y(100), height: money.y(0) - money.y(100) },
      { id: "B", payment: 100, y: money.y(200), height: money.y(100) - money.y(200) },
    ]);
    // A is paid off, so its payment moves to B.
    expect(second.segments).toEqual([{ id: "B", payment: 200, y: money.y(200), height: money.y(0) - money.y(200) }]);
  });

  it("stops the columns when the plan ends, on the month scale of the balance chart", () => {
    const charts = snowballCharts(planSnowball(zero, 200), { width: DESKTOP, startBalance: zeroBalance });

    expect(charts.payments.columns.map(({ month, total }) => [month, total])).toEqual([
      [1, 200],
      [2, 200],
      [3, 200],
      [4, 200],
      [5, 200],
      [6, 100],
    ]);
    expect(charts.months.end).toBe(20);
  });

  it("cuts a one-time extra's column at the top and gives its total", () => {
    const charts = snowballCharts(planSnowball(cards, 500, [extra]), { width: PHONE, startBalance: cardsBalance });
    const { money, columns, plot, cutLabels } = charts.payments;
    const cut = columns.filter((column) => column.cut);

    // The scale is for the usual months, so the extra does not squash them.
    expect(money.ticks.at(-1)!.value).toBe(500);
    expect(cut.map(({ month, total }) => [month, total])).toEqual([[6, 1500]]);
    expect(Math.min(...cut[0].segments.map(({ y }) => y))).toBe(plot.top);
    expect(columns[4]).toMatchObject({ month: 5, cut: false });
    // The total is above the column.
    expect(cutLabels).toEqual([
      expect.objectContaining({ label: "$1,500", from: cut[0].x, to: cut[0].x + cut[0].width, row: 0 }),
    ]);
    expect(cutLabels[0].x).toBeCloseTo(cut[0].x + cut[0].width / 2);
    expect(cutLabels[0].y).toBeLessThan(plot.top);
  });

  it("does not cut a month that is only a little above the usual months", () => {
    const more: PlanChange = { id: "more", type: "differentAmount", startMonth: 10, length: 3, amount: 600 };
    const charts = snowballCharts(planSnowball(cards, 500, [more]), { width: PHONE, startBalance: cardsBalance });

    expect(charts.payments.columns.filter((column) => column.cut)).toEqual([]);
    expect(charts.payments.cutLabels).toEqual([]);
    expect(charts.payments.money.ticks.at(-1)!.value).toBeGreaterThanOrEqual(600);
  });

  it("gives one total over a run of cut columns with the same total", () => {
    const another: PlanChange = { ...extra, id: "another", startMonth: 7 };
    const charts = snowballCharts(planSnowball(cards, 500, [extra, another]), { width: PHONE, startBalance: cardsBalance });
    const cut = charts.payments.columns.filter((column) => column.cut);

    expect(cut.map(({ month, total }) => [month, total])).toEqual([
      [6, 1500],
      [7, 1500],
    ]);
    // The label spans both columns, so it gives the total of each.
    expect(charts.payments.cutLabels).toEqual([
      expect.objectContaining({ label: "$1,500", from: cut[0].x, to: cut[1].x + cut[1].width }),
    ]);
  });

  it("gives the total of each cut column next to another, with no total on top of another", () => {
    const smaller: PlanChange = { id: "smaller", type: "oneTimeExtra", startMonth: 7, amount: 500 };
    for (const width of [PHONE, DESKTOP]) {
      const charts = snowballCharts(planSnowball(cards, 500, [extra, smaller]), { width, startBalance: cardsBalance });
      const { cutLabels, columns } = charts.payments;

      expect(cutLabels.map(({ label }) => label)).toEqual(["$1,500", "$1,000"]);
      // Each label points to its own column.
      const middles = columns.filter((column) => column.cut).map(({ x, width }) => x + width / 2);
      cutLabels.forEach(({ anchor }, index) => expect(anchor).toBeCloseTo(middles[index]));
      expectLabelsApart(charts);
    }
  });

  it("puts the totals in more rows when one row has no room, and makes the chart taller", () => {
    // Eight one-time extras in a row, each of another amount.
    const extras: PlanChange[] = Array.from({ length: 8 }, (_, index) => ({
      id: `extra-${index}`,
      type: "oneTimeExtra",
      startMonth: 6 + index,
      amount: 300 + index * 10,
    }));
    const one = snowballCharts(planSnowball(cards, 500, [extra]), { width: PHONE, startBalance: cardsBalance });
    const charts = snowballCharts(planSnowball(cards, 500, extras), { width: PHONE, startBalance: cardsBalance });
    const { cutLabels, plot, height } = charts.payments;

    expect(cutLabels).toHaveLength(8);
    const rows = Math.max(...cutLabels.map(({ row }) => row)) + 1;
    expect(rows).toBeGreaterThan(1);
    expect(plot.top - one.payments.plot.top).toBe(height - one.payments.height);
    expect(height).toBeGreaterThan(one.payments.height);
    expect(height - plot.bottom).toBe(charts.months.bottom);
    expectLabelsApart(charts);
  });
});

describe("the debt colors", () => {
  it("gives each debt its own color, in the reader's order", () => {
    const colors = debtColors(Array.from({ length: 10 }, (_, index) => `debt-${index}`));

    expect(new Set(colors.values()).size).toBe(10);
    expect(debtColors(["debt-0", "debt-1"])).toEqual(
      new Map([
        ["debt-0", colors.get("debt-0")],
        ["debt-1", colors.get("debt-1")],
      ]),
    );
  });
});

describe("the chart text", () => {
  const texts = (plan: ReturnType<typeof planSnowball>, names = cardNames, startBalance = cardsBalance) =>
    chartTexts(plan, { names, labels, startBalance });

  it("states the point of the balance chart: how much sooner the snowball is debt-free", () => {
    expect(texts(planSnowball(cards, 500)).balance.title).toBe("Debt-free 25 months sooner than with minimums only");
  });

  it("gives the other balance chart titles", () => {
    const one = [debt("Loan", 1000, 0, 100)];
    const growing = [debt("Card", 5000, 0.24, 50)];

    expect(texts(planSnowball(one, 100), nameOf("Loan")).balance.title).toBe(
      "Debt-free in the same month as with minimums only",
    );
    expect(texts(planSnowball(growing, 500), nameOf("Card")).balance.title).toBe(
      "Minimums only do not pay off these debts within 600 months",
    );
    expect(texts(planSnowball(growing, 60), nameOf("Card")).balance.title).toBe(
      "These payments do not pay off the debts within 600 months",
    );
  });

  it("gives the facts of the balance chart to screen readers", () => {
    const { balance } = texts(planSnowball(zero, 200), nameOf("A", "B"), zeroBalance);

    expect(balance.summary).toBe(
      "Total balance now: $1,100. With the snowball, the total balance is $0 in month 6. " +
        "With minimums only, the total balance is $0 in month 20.",
    );
    expect(balance.payoffs).toEqual(["A paid off: month 1", "B paid off: month 6"]);
    expect(balance.minimumsLineEnd).toBe("Month 20");
    expect(balance.adjusted).toEqual([]);
  });

  it("names each run of adjusted months", () => {
    const both: PlanChange = { id: "both", type: "oneTimeExtra", startMonth: 4, amount: 200 };

    expect(texts(planSnowball(cards, 500, [tight, extra])).balance.adjusted).toEqual([
      "Months 3 to 4: minimums only",
      "Month 6: a one-time extra",
    ]);
    expect(texts(planSnowball(cards, 500, [tight, both])).balance.adjusted).toEqual([
      "Month 3: minimums only",
      "Month 4: minimums only and a one-time extra",
    ]);
  });

  it("makes one run of the months with the same rule in effect, also where changes overlap", () => {
    const longer: PlanChange = { id: "longer", type: "minimumsOnly", startMonth: 3, length: 4 };
    const inside: PlanChange = { id: "inside", type: "minimumsOnly", startMonth: 4, length: 2 };
    const pay = (id: string, startMonth: number, length: number, amount: number): PlanChange => ({
      id,
      type: "differentAmount",
      startMonth,
      length,
      amount,
    });

    expect(texts(planSnowball(cards, 500, [longer, inside])).balance.adjusted).toEqual([
      "Months 3 to 6: minimums only",
    ]);
    expect(texts(planSnowball(cards, 500, [pay("a", 3, 3, 400), pay("b", 4, 3, 400)])).balance.adjusted).toEqual([
      "Months 3 to 6: a different amount",
    ]);
    // Another amount is another rule.
    expect(texts(planSnowball(cards, 500, [pay("a", 3, 2, 400), pay("b", 5, 2, 600)])).balance.adjusted).toEqual([
      "Months 3 to 4: a different amount",
      "Months 5 to 6: a different amount",
    ]);
    // Each one-time extra is its own month.
    const second: PlanChange = { ...extra, id: "second", startMonth: 7 };
    expect(texts(planSnowball(cards, 500, [extra, second])).balance.adjusted).toEqual([
      "Month 6: a one-time extra",
      "Month 7: a one-time extra",
    ]);
  });

  it("says when a line does not get to $0", () => {
    const { balance } = texts(planSnowball([debt("Card", 5000, 0.24, 50)], 60), nameOf("Card"), 5000);

    expect(balance.summary).toBe(
      "Total balance now: $5,000. With the snowball, the total balance is not $0 within 600 months. " +
        "With minimums only, the total balance is not $0 within 600 months.",
    );
    expect(balance.payoffs).toEqual([]);
    expect(balance.minimumsLineEnd).toBe("Not $0 in 600 months");
  });

  it("states the point of the payments chart: a paid-off debt's payment moves to the next debt", () => {
    expect(texts(planSnowball(cards, 500)).payments.title).toBe("When Card A is paid off, its payment moves to Card B");
    expect(texts(planSnowball([debt("Loan", 1000, 0, 100)], 100), nameOf("Loan")).payments.title).toBe(
      "What the plan pays each month, by debt",
    );
  });

  it("claims no rollover when the next debt's payment does not go up after the first payoff", () => {
    // Card A is paid off in month 5. Minimums only from month 6 keeps Card B at its $90 minimum.
    const paused = planSnowball(cards, 500, [{ id: "pause", type: "minimumsOnly", startMonth: 6, length: 4 }]);

    expect(paused.payoffMonths[0]).toEqual({ id: "Card A", month: 5 });
    expect(texts(paused).payments.title).toBe("What the plan pays each month, by debt");
  });

  it("claims no rollover when a one-time extra raises the next debt's payment after the first payoff", () => {
    // Card A is paid off in month 5, when Card B gets $182.26. Minimums only from month 6, with
    // a $100 one-time extra: Card B gets its $90 minimum and the extra, $190.
    const paused = planSnowball(cards, 500, [
      { id: "pause", type: "minimumsOnly", startMonth: 6, length: 4 },
      { id: "extra", type: "oneTimeExtra", startMonth: 6, amount: 100 },
    ]);

    expect(paused.payoffMonths[0]).toEqual({ id: "Card A", month: 5 });
    expect(paused.schedule[5].payments[1].payment).toBe(190);
    expect(texts(paused).payments.title).toBe("What the plan pays each month, by debt");
  });

  it("claims no rollover when a different amount raises the next debt's payment after the first payoff", () => {
    const raised = planSnowball(cards, 500, [{ id: "more", type: "differentAmount", startMonth: 6, length: 4, amount: 900 }]);

    expect(raised.payoffMonths[0]).toEqual({ id: "Card A", month: 5 });
    expect(texts(raised).payments.title).toBe("What the plan pays each month, by debt");
  });

  it("gives screen readers the payments of each run of months", () => {
    // B: 1,000 − 100 in month 1, then 200 a month. Month 6 pays the last 100.
    expect(texts(planSnowball(zero, 200), nameOf("A", "B"), zeroBalance).payments.stages).toEqual([
      "Month 1: A $100, B $100",
      "Months 2 to 5: B $200",
      "Month 6: B $100",
    ]);
    expect(texts(planSnowball(cards, 500, [tight])).payments.stages.slice(1, 3)).toEqual([
      "Months 3 to 4, minimums only: Card A $40, Card B $90, Card C $180",
      expect.stringMatching(/^Month(s)? 5/),
    ]);
  });

  it("gives the payments of a payoff month on their own, as the chart shows them", () => {
    // The Brief example. Card A is paid off in month 5, so Card B gets the rest of the $500.
    expect(texts(planSnowball(cards, 500)).payments.stages.slice(0, 3)).toEqual([
      "Months 1 to 4: Card A $230, Card B $90, Card C $180",
      "Month 5: Card A $138, Card B $182, Card C $180",
      expect.stringMatching(/^Months 6 to \d+: Card B \$320, Card C \$180$/),
    ]);
  });
});

// The totals of cut columns do not touch in a row, and stay inside the chart.
function expectLabelsApart(charts: ReturnType<typeof snowballCharts>) {
  const labels = charts.payments.cutLabels;
  for (const label of labels) {
    expect(label.x - label.width / 2).toBeGreaterThanOrEqual(charts.plotLeft);
    expect(label.x + label.width / 2).toBeLessThanOrEqual(charts.width);
    expect(label.y).toBeLessThan(charts.payments.plot.top);
    for (const other of labels) {
      if (other === label || other.row !== label.row) continue;
      expect(Math.abs(other.x - label.x)).toBeGreaterThanOrEqual((other.width + label.width) / 2);
    }
  }
}

// Each month label has room: at least 40 px from the next.
function expectRoomBetweenTicks(charts: ReturnType<typeof snowballCharts>) {
  const xs = charts.months.ticks.map(({ x }) => x);
  expect(Math.min(...xs.slice(1).map((x, index) => x - xs[index]))).toBeGreaterThanOrEqual(40);
}
