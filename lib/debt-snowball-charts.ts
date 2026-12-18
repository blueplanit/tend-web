// The geometry of the two charts of the debt snowball calculator: the total balance over time,
// and the payment of each month split by debt. Pure, so it needs no browser: the component
// measures the width of its box, and this module gives each mark its place in pixels.
//
// The two charts share one month scale, so a month lines up in both. Month m of the payments
// chart is the column from x(m - 1) to x(m). The point x(m) of the balance chart is the balance
// after the payment of month m, and x(0) is now.

import { toCents } from "./debt-payoff";
import { formatMonths } from "./debt-payoff-results";
import type { SnowballPlan } from "./debt-snowball";
import { fillText } from "./fill-text";
import { shortDollars } from "./money";
import type { DebtSnowballCopy } from "./tool-pages";

// The heights of the two charts, and the space above and below each plot. The space above
// holds the axis title, and in the payments chart the totals of the cut columns. When the
// totals need more than one row, the payments chart gets taller by CUT_ROW for each row.
const BALANCE = { height: 260, top: 28 };
const PAYMENTS = { height: 256, top: 58 };
// The space for the month labels and the axis title below each plot.
const BOTTOM = 42;
const RIGHT = 14;
// The width of one character of a 12 px tick label, and the space after the label.
const CHARACTER = 7;
const LABEL_GAP = 12;
// A month tick label needs about this many pixels.
const MONTH_LABEL_ROOM = 44;
const MONTH_STEPS = [1, 2, 3, 6, 12, 24, 60, 120];
// The shortest month scale.
const MINIMUM_END = 12;
// A column is cut when its total is more than this many times the usual month's total.
const CUT_RATIO = 1.5;
// The totals above the cut columns: the height of a row, the space from the lowest row to the
// plot for the line to the column, the space on each side of a total, and the space between
// two totals in a row.
const CUT_ROW = 16;
const CUT_LEADER = 22;
const CUT_PADDING = 3;
const CUT_GAP = 6;
// The narrowest band of adjusted months, so one month shows on a long scale.
const MINIMUM_BAND = 3;
// The most intervals on a money axis.
const MONEY_INTERVALS = 5;

type Options = {
  // The width of the box, in pixels. Each SVG is as wide as its box, so its text keeps its size.
  width: number;
  // The total of the balances today, before any interest. The balance line starts here.
  startBalance: number;
};

type Point = { x: number; y: number };

export type PaymentColumn = {
  month: number;
  x: number;
  width: number;
  total: number;
  // The payment of each debt, stacked in the payoff order from the bottom. A paid-off debt has none.
  segments: { id: string; payment: number; y: number; height: number }[];
  // A column far taller than the usual months is cut at the top of the plot. Its total shows
  // above it, in cutLabels.
  cut: boolean;
};

// The total of a cut column, or of a run of cut columns with the same total, above the plot.
// A line over the columns, from `from` to `to`, joins the total at x to the middle of the
// columns at anchor. The totals sit in one row when they have room, and in more rows when
// they do not. Row 0 is the lowest.
export type CutLabel = {
  label: string;
  from: number;
  to: number;
  anchor: number;
  x: number;
  // The width of the label, with its padding.
  width: number;
  row: number;
  // The baseline of the label.
  y: number;
};

// $1K, $1.25K, $2M.
const moneyLabel = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 2,
});

// A round step for a money axis: 1, 2, 2.5 or 5 times a power of ten, with at most
// MONEY_INTERVALS steps up to the highest value.
function moneyStep(highest: number) {
  for (let power = 1; ; power *= 10) {
    for (const base of [1, 2, 2.5, 5]) {
      if (highest / (base * power) <= MONEY_INTERVALS) return base * power;
    }
  }
}

// A money axis from $0 to a round value at or above the highest value, on a plot from `top` to
// `bottom` in pixels.
function moneyScale(highest: number, plot: { top: number; bottom: number }) {
  const step = moneyStep(Math.max(highest, 1));
  const top = Math.ceil(Math.max(highest, 1) / step) * step;
  const y = (value: number) => plot.bottom - (Math.min(value, top) / top) * (plot.bottom - plot.top);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => {
    const value = index * step;
    return { value, y: y(value), label: moneyLabel.format(value) };
  });
  return { top, y, ticks };
}

// A round month step that leaves room for each label.
function monthStep(end: number, plotWidth: number) {
  const room = Math.max(2, Math.floor(plotWidth / MONTH_LABEL_ROOM));
  return MONTH_STEPS.find((step) => end / step <= room) ?? MONTH_STEPS.at(-1)!;
}

// The last month of the scale. It is the later of the two payoffs, so the minimums-only line
// gets to $0. When minimums only never pays off the debts, 600 months would leave a thin strip
// for the snowball. So the scale ends at twice the snowball's months, and the dashed line goes
// on past the right edge.
function monthEnd(plan: SnowballPlan) {
  if (plan.minimumsOnly.finishes || !plan.finishes) return Math.max(plan.months, plan.minimumsOnly.months);
  return Math.min(plan.minimumsOnly.months, Math.max(MINIMUM_END, plan.months * 2));
}

export type AdjustedChange = "minimumsOnly" | "differentAmount" | "oneTimeExtra";

// The runs of adjusted months, from the plan result. A run has the same rule in effect in each
// of its months: the same type and, for a different amount, the same amount. Overlapping
// changes with the same rule in effect make one run. A month with a one-time extra is a run of
// its own. A change after the plan ends has no month in the schedule, so it has no run.
export function adjustedRuns(plan: Pick<SnowballPlan, "schedule">) {
  const runs: { first: number; last: number; changes: AdjustedChange[]; key: string }[] = [];
  for (const { month, rule, amount, extra } of plan.schedule) {
    if (rule === "plan" && extra === 0) continue;
    const key = extra > 0 ? `extra ${month}` : `${rule} ${amount}`;
    const previous = runs.at(-1);
    if (previous && previous.last === month - 1 && previous.key === key) {
      previous.last = month;
      continue;
    }
    const changes: AdjustedChange[] = [];
    if (rule !== "plan") changes.push(rule);
    if (extra > 0) changes.push("oneTimeExtra");
    runs.push({ first: month, last: month, changes, key });
  }
  return runs.map(({ first, last, changes }) => ({ first, last, changes }));
}

// The total of the usual months: those with no plan change. With no such month, the months with
// no one-time extra.
function usualTotal({ schedule }: Pick<SnowballPlan, "schedule">) {
  for (const isUsual of [
    (month: SnowballPlan["schedule"][number]) => month.rule === "plan" && month.extra === 0,
    (month: SnowballPlan["schedule"][number]) => month.extra === 0,
    () => true,
  ]) {
    const totals = schedule.filter(isUsual).map(({ total }) => total);
    if (totals.length > 0) return Math.max(...totals);
  }
  return 0;
}

const totalBalance = ({ payments }: SnowballPlan["schedule"][number]) =>
  payments.reduce((sum, { balance }) => sum + balance, 0);

function line(points: Point[]) {
  return {
    points,
    d: points.map(({ x, y }, index) => `${index ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(""),
  };
}

// Places labels in one row from left to right, in their order, each as near to its anchor as
// the others leave room for. Labels that would touch form a group, and the group sits centered
// on the anchors of its labels. null when the row has no room for them all.
function dodge(items: readonly { anchor: number; width: number }[], left: number, right: number) {
  const room = items.reduce((total, { width }) => total + width, 0) + CUT_GAP * (items.length - 1);
  if (room > right - left) return null;
  type Group = { first: number; last: number; start: number; width: number };
  // The offset of each label's middle from the start of its group, and the best start.
  const place = (first: number, last: number): Group => {
    let width = 0;
    let shift = 0;
    for (let index = first; index <= last; index++) {
      if (index > first) width += CUT_GAP;
      shift += items[index].anchor - (width + items[index].width / 2);
      width += items[index].width;
    }
    const start = Math.min(Math.max(shift / (last - first + 1), left), right - width);
    return { first, last, start, width };
  };
  const groups: Group[] = [];
  items.forEach((_, index) => {
    let group = place(index, index);
    while (groups.length > 0 && groups.at(-1)!.start + groups.at(-1)!.width + CUT_GAP > group.start) {
      group = place(groups.pop()!.first, group.last);
    }
    groups.push(group);
  });
  return groups.flatMap(({ first, last, start }) => {
    const xs: number[] = [];
    let at = start;
    for (let index = first; index <= last; index++) {
      xs.push(at + items[index].width / 2);
      at += items[index].width + CUT_GAP;
    }
    return xs;
  });
}

// The rows of the totals of the cut columns: the fewest rows that give each total room. With
// more than one row, the totals take turns: the first in row 0, the next in row 1, and so on.
function cutLabelRows(groups: readonly Omit<CutLabel, "x" | "row" | "y">[], left: number, right: number) {
  for (let rows = 1; rows <= groups.length; rows++) {
    const placed: Omit<CutLabel, "y">[] = [];
    for (let row = 0; row < rows; row++) {
      const inRow = groups.filter((_, index) => index % rows === row);
      const xs = dodge(inRow, left, right);
      if (!xs) break;
      inRow.forEach((group, index) => placed.push({ ...group, x: xs[index], row }));
    }
    if (placed.length === groups.length) {
      return { rows, labels: placed.sort((a, b) => a.anchor - b.anchor) };
    }
  }
  return { rows: 0, labels: [] };
}

export function snowballCharts(plan: SnowballPlan, { width, startBalance }: Options) {
  const end = monthEnd(plan);

  // The total balance now, then after each month, up to the end of the scale.
  const snowball = [startBalance, ...plan.schedule.map(totalBalance)];
  const minimums = [startBalance, ...plan.minimumsOnly.schedule.map(totalBalance)].slice(0, end + 1);
  const balancePlot = { top: BALANCE.top, bottom: BALANCE.height - BOTTOM };
  const balanceMoney = moneyScale(Math.max(...snowball, ...minimums), balancePlot);

  const cutAbove = usualTotal(plan) * CUT_RATIO;
  const paymentsHighest = Math.max(...plan.schedule.map(({ total }) => total).filter((total) => total <= cutAbove));
  // The money labels do not depend on the height of the plot.
  const paymentsTicks = moneyScale(paymentsHighest, { top: 0, bottom: 1 }).ticks;

  // Both plots start at the same x, after the longest money label of the two charts.
  const longestLabel = Math.max(...[balanceMoney.ticks, paymentsTicks].flatMap((ticks) => ticks.map(({ label }) => label.length)));
  const plotLeft = LABEL_GAP + longestLabel * CHARACTER;
  const plotRight = RIGHT;
  const plotWidth = width - plotLeft - plotRight;
  const x = (month: number) => plotLeft + (month / end) * plotWidth;
  const step = monthStep(end, plotWidth);
  const ticks = Array.from({ length: Math.floor(end / step) + 1 }, (_, index) => ({
    month: index * step,
    x: x(index * step),
  }));

  const at = (values: number[]) => values.map((value, month) => ({ x: x(month), y: balanceMoney.y(value) }));
  const payoffs = plan.payoffMonths
    .flatMap(({ id, month }) => (month === null ? [] : [{ id, month }]))
    .sort((a, b) => a.month - b.month)
    .map(({ id, month }) => ({ id, month, x: x(month), y: balanceMoney.y(snowball[month]) }));

  const adjusted = adjustedRuns(plan).map((run) => ({
    ...run,
    x: x(run.first - 1),
    width: Math.max(MINIMUM_BAND, x(run.last) - x(run.first - 1)),
  }));

  // The cut columns, in runs of the same total. Each run gets one total.
  const groups: Omit<CutLabel, "x" | "row" | "y">[] = [];
  let lastCut: { month: number; total: number } | null = null;
  for (const { month, total } of plan.schedule) {
    if (total <= cutAbove) continue;
    const label = shortDollars.format(Math.round(total));
    const previous = groups.at(-1);
    if (previous && lastCut?.month === month - 1 && Math.round(lastCut.total) === Math.round(total)) {
      previous.to = x(month);
      previous.anchor = (previous.from + previous.to) / 2;
    } else {
      groups.push({
        label,
        from: x(month - 1),
        to: x(month),
        anchor: x(month - 0.5),
        width: label.length * CHARACTER + 2 * CUT_PADDING,
      });
    }
    lastCut = { month, total };
  }
  const cutRows = cutLabelRows(groups, plotLeft, width);
  const extraHeight = Math.max(0, cutRows.rows - 1) * CUT_ROW;
  const paymentsHeight = PAYMENTS.height + extraHeight;
  const paymentsPlot = { top: PAYMENTS.top + extraHeight, bottom: paymentsHeight - BOTTOM };
  const paymentsMoney = moneyScale(paymentsHighest, paymentsPlot);
  const cutLabels: CutLabel[] = cutRows.labels.map((label) => ({
    ...label,
    y: paymentsPlot.top - CUT_LEADER - label.row * CUT_ROW,
  }));

  const columns: PaymentColumn[] = plan.schedule.map(({ month, total, payments }) => {
    let stacked = 0;
    const segments = payments.flatMap(({ id, payment }) => {
      if (payment <= 0) return [];
      const from = paymentsMoney.y(stacked);
      stacked += payment;
      const to = paymentsMoney.y(stacked);
      return [{ id, payment, y: to, height: from - to }];
    });
    return { month, x: x(month - 1), width: x(month) - x(month - 1), total, segments, cut: total > cutAbove };
  });

  return {
    width,
    plotLeft,
    plotRight,
    x,
    months: { end, ticks, bottom: BOTTOM },
    balance: {
      height: BALANCE.height,
      plot: balancePlot,
      money: balanceMoney,
      snowballLine: line(at(snowball)),
      minimumsLine: {
        ...line(at(minimums)),
        // The line goes on past the right edge: minimums only pays off the debts later, or never.
        isCut: !plan.minimumsOnly.finishes || plan.minimumsOnly.months > end,
      },
      payoffs,
      adjusted,
    },
    payments: {
      height: paymentsHeight,
      plot: paymentsPlot,
      money: paymentsMoney,
      columns,
      cutLabels,
    },
  };
}

// One color for each debt, in the order of the reader's list, so a debt keeps its color when the
// payoff order changes. The order passes the dataviz palette checks for adjacent pairs: each
// color differs from the next for color-blind readers too. Several are below 3:1 on white, so
// the legend names each debt, and the text version gives the same facts.
const DEBT_COLORS = [
  "#e47b45",
  "#2f78c4",
  "#2f9466",
  "#9b4fa0",
  "#d29a0f",
  "#18a0b0",
  "#cf4a4a",
  "#6b5bd6",
  "#a0701a",
  "#e2709f",
];

export function debtColors(ids: Iterable<string>) {
  return new Map([...ids].map((id, index) => [id, DEBT_COLORS[index % DEBT_COLORS.length]]));
}

type ChartLabels = DebtSnowballCopy["labels"]["charts"];

const changeList = new Intl.ListFormat("en-US", { type: "conjunction" });
const paymentList = new Intl.ListFormat("en-US", { type: "unit", style: "short" });

function monthsText(first: number, last: number, labels: ChartLabels) {
  return first === last
    ? fillText(labels.oneMonth, { month: String(first) })
    : fillText(labels.monthRange, { first: String(first), last: String(last) });
}

function changesText(changes: AdjustedChange[], labels: ChartLabels) {
  return changeList.format(changes.map((change) => labels.changes[change]));
}

function dollars(payment: number) {
  return shortDollars.format(Math.round(payment));
}

// The runs of months for the text version of the payments chart. A stage gives the payments of
// its first month. In its last month a debt can be paid off, so the payments differ: that month
// is then a run of its own, with its own payments, as the chart shows them.
function paymentRuns(plan: SnowballPlan) {
  return plan.stages.flatMap((stage) => {
    if (stage.lastMonth === stage.firstMonth) return [stage];
    const last = plan.schedule[stage.lastMonth - 1].payments;
    const lastPayments = stage.payments.map(({ id }) => ({
      id,
      payment: last.find((payment) => payment.id === id)?.payment ?? 0,
    }));
    const isSame = stage.payments.every(
      ({ payment }, index) => dollars(payment) === dollars(lastPayments[index].payment),
    );
    if (isSame) return [stage];
    return [
      { ...stage, lastMonth: stage.lastMonth - 1 },
      { ...stage, firstMonth: stage.lastMonth, payments: lastPayments },
    ];
  });
}

// The title of the balance chart states its point: how much sooner the snowball is debt-free.
function balanceTitle(plan: SnowballPlan, labels: ChartLabels["balance"]) {
  if (!plan.finishes) return labels.neverFinishes;
  if (!plan.minimumsOnly.finishes) return labels.minimumsNeverFinish;
  const sooner = plan.minimumsOnly.months - plan.months;
  return sooner > 0 ? fillText(labels.sooner, { months: formatMonths(sooner) }) : labels.sameMonth;
}

// The payment of one debt in one month of the plan, or 0.
function paymentIn(plan: SnowballPlan, month: number, id: string) {
  return plan.schedule[month - 1]?.payments.find((payment) => payment.id === id)?.payment ?? 0;
}

// Whether the month after a payoff month pays the freed payment on: it has the same total as the
// payoff month, no one-time extra, and is not minimums only. A one-time extra or a different
// amount can also raise the next debt's payment, and minimums only does not roll the payment over.
function passesPaymentOn(plan: SnowballPlan, payoffMonth: number) {
  const payoff = plan.schedule[payoffMonth - 1];
  const after = plan.schedule[payoffMonth];
  if (!payoff || !after) return false;
  return after.rule !== "minimumsOnly" && after.extra === 0 && toCents(after.total) === toCents(payoff.total);
}

// The title of the payments chart states its point: when the first debt is paid off, its
// payment moves to the next open debt in the payoff order. It claims that only when the next
// debt's payment goes up in the month after the payoff, and the freed payment is the cause
// (passesPaymentOn). Else the title is the plain one.
function paymentsTitle(plan: SnowballPlan, names: ReadonlyMap<string, string>, labels: ChartLabels["payments"]) {
  const paidOff = plan.payoffMonths.filter(({ month }) => month !== null);
  const first = paidOff.reduce<(typeof paidOff)[number] | null>(
    (earliest, payoff) => (earliest === null || payoff.month! < earliest.month! ? payoff : earliest),
    null,
  );
  const next = first && plan.payoffMonths.find(({ month }) => month === null || month > first.month!);
  if (!first || !next) return labels.title;
  const rise = paymentIn(plan, first.month! + 1, next.id) - paymentIn(plan, first.month!, next.id);
  if (toCents(rise) <= 0 || !passesPaymentOn(plan, first.month!)) return labels.title;
  return fillText(labels.rollover, { first: names.get(first.id) ?? "", next: names.get(next.id) ?? "" });
}

// The titles of the two charts, the text of the balance chart's end label, and the text
// version of each chart for screen readers. The text gives the same facts as the chart.
export function chartTexts(
  plan: SnowballPlan,
  {
    names,
    labels,
    startBalance,
  }: {
    names: ReadonlyMap<string, string>;
    labels: Pick<DebtSnowballCopy["labels"], "charts" | "results">;
    startBalance: number;
  },
) {
  const { charts } = labels;
  const { balance, payments } = charts;
  const nameOf = (id: string) => names.get(id) ?? "";
  const minimums = plan.minimumsOnly;
  return {
    balance: {
      title: balanceTitle(plan, balance),
      minimumsLineEnd: minimums.finishes
        ? fillText(balance.minimumsLineEnd, { month: String(minimums.months) })
        : balance.minimumsLineNoEnd,
      summary: [
        fillText(balance.start, { amount: shortDollars.format(startBalance) }),
        plan.finishes ? fillText(balance.snowballEnd, { month: String(plan.months) }) : balance.snowballNoEnd,
        minimums.finishes ? fillText(balance.minimumsEnd, { month: String(minimums.months) }) : balance.minimumsNoEnd,
      ].join(" "),
      payoffs: plan.payoffMonths
        .flatMap(({ id, month }) => (month === null ? [] : [{ id, month }]))
        .sort((a, b) => a.month - b.month)
        .map(({ id, month }) => fillText(labels.results.paidOff, { name: nameOf(id), month: String(month) })),
      adjusted: adjustedRuns(plan).map(({ first, last, changes }) =>
        fillText(charts.adjustedMonth, {
          months: monthsText(first, last, charts),
          change: changesText(changes, charts),
        }),
      ),
    },
    payments: {
      title: paymentsTitle(plan, names, payments),
      stages: paymentRuns(plan).map(({ firstMonth, lastMonth, rule, payments: runPayments }) => {
        const changes: AdjustedChange[] = rule === "plan" ? [] : [rule];
        if (plan.schedule[firstMonth - 1].extra > 0) changes.push("oneTimeExtra");
        const values = {
          months: monthsText(firstMonth, lastMonth, charts),
          payments: paymentList.format(
            runPayments
              .filter(({ payment }) => payment > 0)
              .map(({ id, payment }) => `${nameOf(id)} ${dollars(payment)}`),
          ),
        };
        return changes.length === 0
          ? fillText(payments.stage, values)
          : fillText(payments.adjustedStage, { ...values, change: changesText(changes, charts) });
      }),
    },
  };
}
