import { formatMonthAfter } from "./dates";
import { CLEARED, MAXIMUM_MONTHS, monthlyInterest, type PayoffDebt } from "./debt-payoff";
import { formatMonths } from "./debt-payoff-results";
import { lastMonthOf, monthTotal, type MonthRule, type PlanChange, type SnowballPlan } from "./debt-snowball";
import { fillText } from "./fill-text";
import { dollars, shortDollars } from "./money";
import type { DebtSnowballCopy } from "./tool-pages";

// What the "Adjust specific months" section of the debt snowball calculator shows: the strip of
// calendar months, the chips, the notes and the adjusted-months result. Pure, so it needs no
// browser. Month 1 of the plan is the month after `month`, as in the rest of the calculator.

type Labels = DebtSnowballCopy["labels"]["adjustMonths"];
// The names of the three kinds of plan change, shared with the printout and the CSV.
export type ChangeNames = DebtSnowballCopy["labels"]["keepPlan"]["changes"];

// Two amounts of interest that differ by less than a cent are the same.
const CENT = 0.005;

// The strip shows this many months after the last payment, so the reader can adjust them too.
const MONTHS_AFTER_PLAN = 3;

export type StripMonth = {
  month: number;
  rule: MonthRule;
  hasExtra: boolean;
  // A different amount below the minimums. The plan pays the minimums.
  isRaised: boolean;
  // The total of all payments. 0 after the last payment.
  total: number;
  // The ids of the debts that the month pays off.
  paidOff: string[];
  isAfterPlan: boolean;
};

// Each month of the plan, then a few months after it. It also reaches the last month of each
// change, so the reader can see and edit that change. It stops at month 600.
export function stripMonths(
  plan: Pick<SnowballPlan, "schedule" | "payoffMonths">,
  changes: readonly PlanChange[],
): StripMonth[] {
  const planMonths = plan.schedule.length;
  const lastChange = Math.max(0, ...changes.map(lastMonthOf));
  const last = Math.min(MAXIMUM_MONTHS, Math.max(planMonths + MONTHS_AFTER_PLAN, lastChange));
  return Array.from({ length: last }, (_, index): StripMonth => {
    const month = index + 1;
    const scheduled = plan.schedule[index];
    if (scheduled) {
      return {
        month,
        rule: scheduled.rule,
        hasExtra: scheduled.extra > 0,
        isRaised: scheduled.isRaised,
        total: scheduled.total,
        paidOff: plan.payoffMonths.filter((payoff) => payoff.month === month).map(({ id }) => id),
        isAfterPlan: false,
      };
    }
    // After the last payment, the changes still have their rules, with no payment.
    const { rule, extra } = monthTotal(month, 0, changes);
    return { month, rule, hasExtra: extra > 0, isRaised: false, total: 0, paidOff: [], isAfterPlan: true };
  });
}

const nameList = new Intl.ListFormat("en-US");

// The rounded payment of a month, such as "$500".
export function stripPayment(total: number) {
  return shortDollars.format(Math.round(total));
}

// The name of a month's rule, such as "Minimums only".
export function ruleName(rule: MonthRule, labels: Labels, changeNames: ChangeNames) {
  return rule === "plan" ? labels.usualPlan : changeNames[rule];
}

// What a screen reader reads for one month of the strip.
export function stripMonthLabel(
  strip: StripMonth,
  month: string,
  names: ReadonlyMap<string, string>,
  labels: Labels,
  changeNames: ChangeNames,
) {
  return [
    formatMonthAfter(month, strip.month),
    ruleName(strip.rule, labels, changeNames),
    strip.hasExtra && changeNames.oneTimeExtra,
    strip.isAfterPlan ? labels.afterPlan : fillText(labels.payment, { amount: stripPayment(strip.total) }),
    strip.paidOff.length > 0 &&
      fillText(labels.paidOff, { debts: nameList.format(strip.paidOff.map((id) => names.get(id) ?? "")) }),
  ]
    .filter(Boolean)
    .map((part) => `${part}.`)
    .join(" ");
}

// About what minimums only pays in a month, as the plan maths works it out: for each debt still
// open at its start, its minimum, or its balance with the month's interest when that is less.
// null after the last payment of the plan: there is nothing to pay.
export function minimumsInMonth(
  plan: Pick<SnowballPlan, "schedule">,
  debts: readonly PayoffDebt[],
  month: number,
) {
  if (month > plan.schedule.length) return null;
  const before = plan.schedule[month - 2];
  return debts.reduce((total, debt) => {
    const start = before?.payments.find(({ id }) => id === debt.id)?.balance ?? debt.balance;
    if (start <= 0) return total;
    const balance = start + monthlyInterest(start, debt);
    return balance > CLEARED ? total + Math.min(debt.minimumPayment, balance) : total;
  }, 0);
}

// An amount for "About {amount}", in whole dollars, such as "$82".
function aboutDollars(amount: number) {
  return shortDollars.format(Math.round(amount));
}

// The note on minimums only in the sheet of a month. After the last payment of the plan, a
// change has no effect, and the note says so.
export function minimumsOnlyNote(
  plan: Pick<SnowballPlan, "schedule">,
  debts: readonly PayoffDebt[],
  planMonth: number,
  month: string,
  labels: Labels,
) {
  const minimums = minimumsInMonth(plan, debts, planMonth);
  if (minimums === null) return fillText(labels.notes.noEffect, { months: formatMonthAfter(month, planMonth) });
  return fillText(labels.sheet.minimumsOnlyNote, { amount: aboutDollars(minimums) });
}

// The note on the usual plan in the sheet of a month: what the plan pays in that month. When the
// monthly amount is below the minimums of the debts still open, the plan pays the minimums.
export function planNote(
  plan: Pick<SnowballPlan, "schedule">,
  debts: readonly PayoffDebt[],
  monthlyAmount: number,
  planMonth: number,
  labels: Labels,
) {
  const minimums = minimumsInMonth(plan, debts, planMonth);
  if (minimums !== null && monthlyAmount < minimums) {
    return fillText(labels.sheet.planMinimumsNote, { amount: aboutDollars(minimums) });
  }
  return fillText(labels.sheet.planNote, { amount: shortDollars.format(monthlyAmount) });
}

// The text of a chip, such as "March 2027 to April 2027: minimums only".
export function changeChipText(change: PlanChange, month: string, labels: Labels) {
  const from = formatMonthAfter(month, change.startMonth);
  if (change.type === "oneTimeExtra") {
    return fillText(labels.chips.oneTimeExtra, { month: from, amount: shortDollars.format(change.amount) });
  }
  const months =
    change.length === 1
      ? from
      : fillText(labels.chips.span, { from, to: formatMonthAfter(month, lastMonthOf(change)) });
  if (change.type === "minimumsOnly") return fillText(labels.chips.minimumsOnly, { months });
  return fillText(labels.chips.differentAmount, { months, amount: shortDollars.format(change.amount) });
}

// The notes on the plan changes: the months raised to the minimums, and the changes that start
// after the last payment.
export function adjustedMonthsNotes(
  plan: Pick<SnowballPlan, "raisedMonths" | "noEffectChangeIds">,
  changes: readonly PlanChange[],
  month: string,
  labels: Labels,
) {
  const { notes } = labels;
  const lines: string[] = [];
  const raised = plan.raisedMonths;
  if (raised.length > 0) {
    const reason =
      raised.length === 1
        ? fillText(notes.raisedOne, { month: formatMonthAfter(month, raised[0]) })
        : fillText(notes.raisedMany, { count: String(raised.length) });
    lines.push(`${reason} ${notes.lateFees}`);
  }
  const noEffect = [
    ...new Set(
      changes.filter(({ id }) => plan.noEffectChangeIds.includes(id)).map(({ startMonth }) => startMonth),
    ),
  ].sort((a, b) => a - b);
  if (noEffect.length > 0) {
    lines.push(
      fillText(notes.noEffect, { months: nameList.format(noEffect.map((start) => formatMonthAfter(month, start))) }),
    );
  }
  return lines;
}

// The plan compared with the same plan with no plan changes, in the form of the minimums-only
// result: the payoff date and the interest, then the difference.
export function adjustedMonthsLines(
  plan: Pick<SnowballPlan, "months" | "interest" | "finishes" | "withoutChanges">,
  month: string,
  labels: Labels,
) {
  const { result: text } = labels;
  if (!plan.finishes) return [text.neverFinishes];
  const result = fillText(text.result, {
    date: formatMonthAfter(month, plan.months),
    interest: dollars.format(plan.interest),
  });
  const base = plan.withoutChanges;
  if (!base.finishes) return [result, text.baseNeverFinishes];
  const months = plan.months - base.months;
  const interest = plan.interest - base.interest;
  if (months === 0 && Math.abs(interest) < CENT) return [result, text.same];
  const finish =
    months === 0
      ? text.sameMonth
      : fillText(months < 0 ? text.sooner : text.later, { months: formatMonths(Math.abs(months)) });
  const amount = dollars.format(Math.abs(interest));
  const interestText =
    Math.abs(interest) < CENT
      ? text.sameInterest
      : fillText(interest < 0 ? text.lessInterest : text.moreInterest, { amount });
  return [result, fillText(text.comparison, { finish, interest: interestText })];
}
