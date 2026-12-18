import { formatMonthAfter } from "./dates";
import { planCsv, type PlanMonth, type SnowballPlan } from "./debt-snowball";
import { fillText } from "./fill-text";
import { shortDollars } from "./money";
import type { DebtSnowballCopy } from "./tool-pages";

// The plan to keep: what the printed checklist and the CSV file of the debt snowball calculator
// say. Pure, so it needs no browser. Both read the plan that the page shows, so they match it.

type Labels = DebtSnowballCopy["labels"]["keepPlan"];

export type PrintCell = {
  id: string;
  payment: number;
  // open: a payment to tick. paidOff: the payment that pays off the debt. done: the debt was
  // paid off in an earlier month, so there is nothing to pay.
  status: "open" | "paidOff" | "done";
};

export type PrintRow = {
  month: number;
  // The calendar month, such as "January 2027".
  date: string;
  total: number;
  // The adjusted month's plan changes, or "" for a usual month.
  note: string;
  // One for each debt, in the payoff order.
  cells: PrintCell[];
};

// The plan changes of one month, such as "Different amount: $400" or "Minimums only; One-time
// extra of $500". The printout and the CSV both give this text, so they match.
function changeNote(planMonth: PlanMonth, { changes, printout }: Labels) {
  const rule = {
    plan: "",
    minimumsOnly: changes.minimumsOnly,
    differentAmount: fillText(printout.differentAmount, { amount: shortDollars.format(planMonth.amount) }),
  }[planMonth.rule];
  return [
    rule + (planMonth.isRaised ? ` ${changes.raised}` : ""),
    planMonth.extra > 0 ? fillText(printout.oneTimeExtra, { amount: shortDollars.format(planMonth.extra) }) : "",
  ]
    .filter(Boolean)
    .join("; ");
}

// One row for each month of the plan. month is the month that the plan starts from, as YYYY-MM.
export function printRows(
  plan: Pick<SnowballPlan, "schedule" | "payoffMonths">,
  month: string,
  labels: Labels,
): PrintRow[] {
  const payoffMonth = new Map(plan.payoffMonths.map(({ id, month: payoff }) => [id, payoff ?? Infinity]));
  return plan.schedule.map((planMonth) => ({
    month: planMonth.month,
    date: formatMonthAfter(month, planMonth.month),
    total: planMonth.total,
    note: changeNote(planMonth, labels),
    cells: planMonth.payments.map(({ id, payment }) => {
      const payoff = payoffMonth.get(id) ?? Infinity;
      const status = payoff < planMonth.month ? "done" : payoff === planMonth.month ? "paidOff" : "open";
      return { id, payment, status };
    }),
  }));
}

// The CSV file: one row for each month and open debt (planCsv), and its file name.
// month is the month that the plan starts from, as YYYY-MM. The file name holds it.
export function csvFile(
  plan: Pick<SnowballPlan, "schedule">,
  names: ReadonlyMap<string, string>,
  month: string,
  labels: Labels,
) {
  const { csv } = labels;
  const text = planCsv(plan, {
    names,
    calendarMonth: (planMonth) => formatMonthAfter(month, planMonth),
    changeNote: (planMonth) => changeNote(planMonth, labels),
    labels: {
      month: csv.month,
      calendarMonth: csv.calendarMonth,
      debt: csv.debt,
      payment: csv.payment,
      balance: csv.balance,
      change: csv.change,
    },
  });
  const name = fillText(csv.fileName, { month });
  return { name: /\.csv$/i.test(name) ? name : `${name}.csv`, text };
}
