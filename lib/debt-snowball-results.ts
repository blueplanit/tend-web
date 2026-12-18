import { formatMonthAfter } from "./dates";
import { formatMonths } from "./debt-payoff-results";
import type { SnowballPlan } from "./debt-snowball";
import { fillText } from "./fill-text";
import { dollars } from "./money";
import type { DebtSnowballCopy } from "./tool-pages";

// What the results of the debt snowball calculator say. Pure, so it needs no browser.
// The words compare the plan with minimums only and with the highest rate first. They
// recommend no order.

type Labels = DebtSnowballCopy["labels"];

// Two amounts of interest that differ by less than a cent are the same.
const CENT = 0.005;

// A summary line: the debt-free date, then the months and the total interest.
export function summaryLine(
  plan: Pick<SnowballPlan, "months" | "interest" | "finishes">,
  month: string,
  labels: Labels["summary"],
) {
  if (!plan.finishes) return { date: labels.neverFinishes };
  return {
    date: fillText(labels.debtFreeDate, { date: formatMonthAfter(month, plan.months) }),
    detail: fillText(labels.monthsAndInterest, {
      months: formatMonths(plan.months),
      interest: dollars.format(plan.interest),
    }),
  };
}

export type PayoffLine = {
  id: string;
  text: string;
  // The calendar month of the payoff, such as "May 2027", or null when the debt is not paid off.
  date: string | null;
};

// One line for each debt, in the order that the plan pays them off. A debt that is not paid
// off comes last.
export function payoffLines(
  plan: SnowballPlan,
  names: ReadonlyMap<string, string>,
  month: string,
  labels: Labels["results"],
): PayoffLine[] {
  return [...plan.payoffMonths]
    .sort((a, b) => (a.month ?? Infinity) - (b.month ?? Infinity))
    .map(({ id, month: payoff }) => {
      const name = names.get(id) ?? "";
      return payoff === null
        ? { id, text: fillText(labels.notPaidOff, { name }), date: null }
        : {
            id,
            text: fillText(labels.paidOff, { name, month: String(payoff) }),
            date: formatMonthAfter(month, payoff),
          };
    });
}

// The plan compared with minimums only: the minimums-only result, then the difference.
// Minimums only never pays off the debts sooner than the snowball, or with less interest.
export function minimumsOnlyLines(plan: SnowballPlan, month: string, labels: Labels["results"]["minimumsOnly"]) {
  const minimums = plan.minimumsOnly;
  if (!minimums.finishes) return { heading: labels.heading, detail: labels.neverFinishes, comparison: null };
  const detail = fillText(labels.detail, {
    date: formatMonthAfter(month, minimums.months),
    interest: dollars.format(minimums.interest),
  });
  if (!plan.finishes) return { heading: labels.heading, detail, comparison: null };
  const months = minimums.months - plan.months;
  const amount = dollars.format(Math.max(0, minimums.interest - plan.interest));
  const comparison =
    months > 0
      ? fillText(labels.comparison, { months: formatMonths(months), amount })
      : minimums.interest - plan.interest >= CENT
        ? fillText(labels.sameMonth, { amount })
        : labels.same;
  return { heading: labels.heading, detail, comparison };
}

// One neutral line on the highest rate first, with the same debts and monthly amount. When the
// plan of only one Payoff method finishes within 600 months, the line gives its payoff date.
export function highestRateFirstLine(
  plan: Pick<SnowballPlan, "months" | "interest" | "finishes" | "highestRateFirst">,
  month: string,
  labels: Labels["results"]["highestRateFirst"],
) {
  const highest = plan.highestRateFirst;
  if (highest.sameOrder) return labels.sameOrder;
  if (!highest.finishes && !plan.finishes) return labels.neitherFinishes;
  if (!plan.finishes) return fillText(labels.onlyHighestFinishes, { date: formatMonthAfter(month, highest.months) });
  if (!highest.finishes) return fillText(labels.onlySnowballFinishes, { date: formatMonthAfter(month, plan.months) });
  const difference = plan.interest - highest.interest;
  const amount = dollars.format(Math.abs(difference));
  const interest =
    Math.abs(difference) < CENT
      ? labels.sameInterest
      : fillText(difference > 0 ? labels.lessInterest : labels.moreInterest, { amount });
  const months = plan.months - highest.months;
  const finish =
    months === 0
      ? labels.sameMonth
      : fillText(months > 0 ? labels.sooner : labels.later, { months: formatMonths(Math.abs(months)) });
  return fillText(labels.result, { interest, finish });
}
