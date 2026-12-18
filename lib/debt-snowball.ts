// The plan maths of the debt snowball calculator. Pure: no browser, no network, no clock.
//
// It extends the payoff maths of lib/debt-payoff.ts, which is a port of Tend's plan maths.
// With no plan changes, the snowball is the same as Tend's smallest-balance-first plan.
// Plan changes are a website-only extension: Tend has no plan with a different amount each
// month. A test checks that the two agree, so a change to the payoff maths shows here.

import {
  allocateMonth,
  BINARY_ERROR,
  CLEARED,
  comparePayoffOrders,
  highestRateOrder,
  MAXIMUM_MONTHS,
  monthlyInterest,
  smallestBalanceOrder,
  toCents,
  type ClearMonth,
  type PayoffDebt,
} from "./debt-payoff";

export const MAXIMUM_PLAN_CHANGES = 10;

export const PLAN_CHANGE_TYPES = ["minimumsOnly", "differentAmount", "oneTimeExtra"] as const;
export type PlanChangeType = (typeof PLAN_CHANGE_TYPES)[number];

// One change to the monthly amount for a run of months. Month 1 is the first month of the plan.
export type PlanChange =
  // Each open debt gets its minimum. Money from paid-off debts does not roll over.
  | { id: string; type: "minimumsOnly"; startMonth: number; length: number }
  // The total for each of these months. It is raised to the minimums when it is below them.
  | { id: string; type: "differentAmount"; startMonth: number; length: number; amount: number }
  // Added to the total of one month. It goes to the first debt in the payoff order.
  | { id: string; type: "oneTimeExtra"; startMonth: number; amount: number };

// How the plan sets the total of one month.
export type MonthRule = "plan" | "minimumsOnly" | "differentAmount";

export type MonthPayment = {
  id: string;
  // 0 for a debt that is paid off.
  payment: number;
  // The balance after the payment.
  balance: number;
};

export type PlanMonth = {
  month: number;
  rule: MonthRule;
  // The changes that apply to this month, in the order that the reader added them.
  changeIds: string[];
  // The amount that a different amount sets, also when the plan raises it to the minimums.
  // 0 for the other rules.
  amount: number;
  // A different amount below the minimums. The plan pays the minimums.
  isRaised: boolean;
  // The one-time extras of this month.
  extra: number;
  // The total of all payments in this month.
  total: number;
  // One for each debt, in the payoff order.
  payments: MonthPayment[];
};

// A run of months with the same debts open and the same rule. Its payments are those of its
// first month. In the last month, a debt is paid off, so that payment can be smaller.
export type PlanStage = {
  firstMonth: number;
  lastMonth: number;
  rule: MonthRule;
  changeIds: string[];
  // The open debts, in the payoff order.
  payments: { id: string; payment: number }[];
};

export type PlanOutcome = {
  // Months until every debt is paid off, or MAXIMUM_MONTHS when the plan never finishes.
  months: number;
  // Total interest, rounded to cents.
  interest: number;
  finishes: boolean;
  // The month that pays off each debt, or null. The debts are in the payoff order.
  payoffMonths: ClearMonth[];
  schedule: PlanMonth[];
};

export type SnowballPlan = PlanOutcome & {
  // The months where the tool raised a different amount to the minimums.
  raisedMonths: number[];
  // The changes that start after the plan's last month, so they change nothing.
  noEffectChangeIds: string[];
  stages: PlanStage[];
  // The same snowball with no plan changes. It shows what the changes do.
  withoutChanges: Omit<PlanOutcome, "schedule">;
  // Each debt pays its own minimum. Plan changes do not apply.
  minimumsOnly: PlanOutcome;
  // The same debts, monthly amount and plan changes, highest rate first.
  highestRateFirst: Omit<PlanOutcome, "schedule"> & {
    // The two orders are the same, so the results are the same.
    sameOrder: boolean;
  };
  // As in the debt payoff calculator: the minimums, and how the first month splits the amount.
  minimumsTotal: number;
  firstMonth: { minimums: number; extra: number };
  isBelowMinimums: boolean;
};

// How the plan sets the total of a month.
type MonthTotal = { rule: MonthRule; changeIds: string[]; amount: number; extra: number };

// The months of a plan change, as the plan maths and the editor of the plan changes
// (lib/plan-changes.ts) both read them. A one-time extra has one month: its start month.
type ChangeMonths =
  | { type: "oneTimeExtra"; startMonth: number }
  | { type: Exclude<PlanChangeType, "oneTimeExtra">; startMonth: number; length: number };

// A change that sets the total of each of its months: minimums only or a different amount.
type SetsTotal<T> = T & { type: Exclude<PlanChangeType, "oneTimeExtra">; length: number };

export function setsTotal<T extends ChangeMonths>(change: T): change is SetsTotal<T> {
  return change.type !== "oneTimeExtra";
}

// The last month of a change.
export function lastMonthOf(change: ChangeMonths) {
  return setsTotal(change) ? change.startMonth + change.length - 1 : change.startMonth;
}

// Whether a change covers a month.
export function covers(change: ChangeMonths, month: number) {
  return month >= change.startMonth && month <= lastMonthOf(change);
}

// The change in effect in a month. Minimums only and a different amount each set a month's
// total. Where two cover the month, the later start month wins. On the same start month, the
// change later in the list wins: the change added later. This is the precedence rule. The plan
// maths and the editor of the plan changes both use it.
export function changeInEffect<T extends ChangeMonths>(changes: readonly T[], month: number): SetsTotal<T> | undefined {
  let winner: SetsTotal<T> | undefined;
  for (const change of changes) {
    if (!setsTotal(change) || !covers(change, month)) continue;
    if (!winner || change.startMonth >= winner.startMonth) winner = change;
  }
  return winner;
}

// The rule of each month: the change in effect, if any. A one-time extra always adds on top.
export function monthTotal(month: number, monthlyAmount: number, changes: readonly PlanChange[]): MonthTotal {
  const covering = changes.filter((change) => covers(change, month));
  const changeIds = covering.map(({ id }) => id);
  const extra = covering.reduce((total, change) => (change.type === "oneTimeExtra" ? total + change.amount : total), 0);
  const setter = changeInEffect(changes, month);
  if (!setter) return { rule: "plan", changeIds, amount: monthlyAmount, extra };
  return {
    rule: setter.type,
    changeIds,
    amount: setter.type === "differentAmount" ? setter.amount : 0,
    extra,
  };
}

const MINIMUMS_ONLY: MonthTotal = { rule: "minimumsOnly", changeIds: [], amount: 0, extra: 0 };

type Run = PlanOutcome & { raisedMonths: number[]; stages: PlanStage[] };

// Runs the plan month by month, as simulatePayoff does. `order` holds the debts in the payoff
// order. Each month, interest is added first. Then the plan pays.
function runPlan(order: readonly PayoffDebt[], totalOf: (month: number) => MonthTotal): Run {
  const balances = order.map((debt) => debt.balance);
  let interest = 0;
  const payoffMonths: ClearMonth[] = order.map(({ id }) => ({ id, month: null }));
  const schedule: PlanMonth[] = [];
  const raisedMonths: number[] = [];
  const stages: PlanStage[] = [];
  let stageKey = "";

  for (let month = 1; month <= MAXIMUM_MONTHS; month++) {
    for (const [index, debt] of order.entries()) {
      if (balances[index] <= 0) continue;
      const accrued = monthlyInterest(balances[index], debt);
      balances[index] += accrued;
      interest += accrued;
    }

    const open = order.flatMap((debt, index) =>
      balances[index] > CLEARED
        ? [{ index, balance: balances[index], minimumPayment: debt.minimumPayment }]
        : [],
    );
    // The same sum as allocateMonth makes, so minimums only leaves no extra.
    const minimums = open
      .map((debt) => Math.min(debt.minimumPayment, debt.balance))
      .reduce((total, payment) => total + payment, 0);
    const rule = totalOf(month);
    // The base total is never below the minimums, as the plan pays them in any case. So a
    // one-time extra always adds on top of what the plan pays.
    let total = rule.rule === "plan" ? Math.max(rule.amount, minimums) : minimums;
    let isRaised = false;
    if (rule.rule === "differentAmount") {
      isRaised = minimums - rule.amount > minimums * BINARY_ERROR;
      if (isRaised) raisedMonths.push(month);
      else total = rule.amount;
    }
    total += rule.extra;

    const payments = order.map(() => 0);
    for (const [position, payment] of allocateMonth(open, total).entries()) {
      const { index } = open[position];
      payments[index] = payment;
      balances[index] = Math.max(0, balances[index] - payment);
    }

    schedule.push({
      month,
      rule: rule.rule,
      changeIds: rule.changeIds,
      amount: rule.rule === "differentAmount" ? rule.amount : 0,
      isRaised,
      extra: rule.extra,
      total: payments.reduce((sum, payment) => sum + payment, 0),
      payments: order.map(({ id }, index) => ({ id, payment: payments[index], balance: balances[index] })),
    });

    // A new stage starts when the open debts or the rule change.
    const key = JSON.stringify([open.map(({ index }) => index), rule.rule, rule.amount, rule.extra, isRaised]);
    if (key === stageKey) stages[stages.length - 1].lastMonth = month;
    else {
      stageKey = key;
      stages.push({
        firstMonth: month,
        lastMonth: month,
        rule: rule.rule,
        changeIds: rule.changeIds,
        payments: open.map(({ index }) => ({ id: order[index].id, payment: payments[index] })),
      });
    }

    for (const [index, payoff] of payoffMonths.entries()) {
      if (payoff.month === null && balances[index] <= CLEARED) payoff.month = month;
    }
    if (balances.every((balance) => balance <= CLEARED)) {
      return { months: month, interest: toCents(interest), finishes: true, payoffMonths, schedule, raisedMonths, stages };
    }
  }
  return {
    months: MAXIMUM_MONTHS,
    interest: toCents(interest),
    finishes: false,
    payoffMonths,
    schedule,
    raisedMonths,
    stages,
  };
}

function outcome({ months, interest, finishes, payoffMonths, schedule }: Run): PlanOutcome {
  return { months, interest, finishes, payoffMonths, schedule };
}

function summary({ months, interest, finishes, payoffMonths }: Run) {
  return { months, interest, finishes, payoffMonths };
}

// The whole plan of the debt snowball calculator: smallest balance first, with the plan
// changes. The charts, the printout and the CSV all read this one result.
export function planSnowball(
  debts: readonly PayoffDebt[],
  monthlyAmount: number,
  changes: readonly PlanChange[] = [],
): SnowballPlan {
  const open = debts.filter((debt) => debt.balance > 0);
  const smallest = smallestBalanceOrder(open);
  const highest = highestRateOrder(open);
  const withChanges = (month: number) => monthTotal(month, monthlyAmount, changes);

  const snowball = runPlan(smallest, withChanges);
  const highestRun = runPlan(highest, withChanges);
  const base = comparePayoffOrders(open, monthlyAmount);
  const lastMonth = snowball.finishes ? snowball.months : MAXIMUM_MONTHS;

  return {
    ...outcome(snowball),
    raisedMonths: snowball.raisedMonths,
    noEffectChangeIds: changes.filter((change) => change.startMonth > lastMonth).map(({ id }) => id),
    stages: snowball.stages,
    withoutChanges: {
      months: base.smallestFirst.months,
      interest: base.smallestFirst.interest,
      finishes: base.smallestFirst.finishes,
      payoffMonths: base.smallestFirst.clearMonths,
    },
    minimumsOnly: outcome(runPlan(smallest, () => MINIMUMS_ONLY)),
    highestRateFirst: { ...summary(highestRun), sameOrder: base.sameOrder },
    minimumsTotal: base.minimumsTotal,
    firstMonth: base.firstMonth,
    isBelowMinimums: base.isBelowMinimums,
  };
}

// The text of a CSV file: a header, then one row for each month and open debt.
export type PlanCsvLabels = {
  // The column headers.
  month: string;
  calendarMonth: string;
  debt: string;
  payment: string;
  balance: string;
  change: string;
};

// A value in a CSV cell. A value with a comma, a quote or a line break goes in quotes.
// A value that a spreadsheet can read as a formula gets a leading quote mark.
function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

function cents(value: number) {
  return toCents(value).toFixed(2);
}

export function planCsv(
  plan: Pick<SnowballPlan, "schedule">,
  {
    names,
    calendarMonth,
    changeNote,
    labels,
  }: {
    names: ReadonlyMap<string, string>;
    // The calendar month of a plan month, such as "January 2027".
    calendarMonth: (month: number) => string;
    // The text of the plan change column for a month, or "" for a usual month.
    changeNote: (month: PlanMonth) => string;
    labels: PlanCsvLabels;
  },
) {
  const rows = [[labels.month, labels.calendarMonth, labels.debt, labels.payment, labels.balance, labels.change]];
  let previousBalances = new Map<string, number>();
  for (const month of plan.schedule) {
    const change = changeNote(month);
    const balances = new Map<string, number>();
    for (const { id, payment, balance } of month.payments) {
      balances.set(id, balance);
      // A debt that was paid off before this month has no row.
      const before = previousBalances.get(id);
      if (before !== undefined && before <= CLEARED && payment === 0) continue;
      rows.push([
        String(month.month),
        calendarMonth(month.month),
        names.get(id) ?? id,
        cents(payment),
        cents(balance),
        change,
      ]);
    }
    previousBalances = balances;
  }
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
