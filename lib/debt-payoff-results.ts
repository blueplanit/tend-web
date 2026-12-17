import { formatMonthAfter } from "./dates";
import {
  firstMonthBalance,
  type PayoffComparison,
  type PayoffDebt,
  type PayoffOrder,
  type PayoffOutcome,
} from "./debt-payoff";
import { fillText } from "./fill-text";
import { dollars, shortDollars } from "./money";
import type { DebtPayoffCopy } from "./tool-pages";

// What the results of the debt payoff calculator say. Pure, so it needs no browser.

type Labels = DebtPayoffCopy["labels"];

// The debts and the monthly amount of one plan, the example's or the reader's.
export type Plan = {
  debts: PayoffDebt[];
  // The name of each debt, by debt id.
  names: ReadonlyMap<string, string>;
  // The names of the debts that the plan leaves out, because they miss a usable number.
  // A name changes here only when the reader leaves its field.
  leftOut: string[];
  monthlyAmount: number;
  comparison: PayoffComparison;
};

const monthCount = new Intl.NumberFormat("en-US", { style: "unit", unit: "month", unitDisplay: "long" });

// A number of months, such as "27 months".
export function formatMonths(months: number) {
  return monthCount.format(months);
}

export type Headline = { heading: string; body?: string };

// The heading of the results, and the line below it. It states the difference between the
// two orders. It recommends no order.
export function resultsHeadline(
  comparison: PayoffComparison,
  // The month that the plan starts from, as YYYY-MM.
  month: string,
  messages: Labels["messages"],
): Headline {
  const { smallestFirst, highestRateFirst, interestDifference, sameOrder } = comparison;
  if (!smallestFirst.finishes && !highestRateFirst.finishes) return messages.neverFinishes;
  // A plan that never finishes has no total interest, so the two have no difference.
  if (!smallestFirst.finishes || !highestRateFirst.finishes) {
    return { heading: messages.oneOrderFinishes };
  }
  if (sameOrder) {
    const { heading, body } = smallestFirst.clearMonths.length === 1 ? messages.oneDebt : messages.sameOrder;
    const values = {
      date: formatMonthAfter(month, smallestFirst.months),
      months: formatMonths(smallestFirst.months),
      interest: dollars.format(smallestFirst.interest),
    };
    return { heading: fillText(heading, values), body: fillText(body, values) };
  }
  if (interestDifference === 0) return { heading: messages.sameInterest };
  return {
    heading: fillText(messages.lessInterest, { amount: dollars.format(Math.abs(interestDifference)) }),
    body: interestDifference > 0 ? messages.highestRateCostsLess : messages.smallestCostsLess,
  };
}

// Where the money goes at the start of the plan of one order.
export function firstStep(
  { debts, names, monthlyAmount, comparison }: Plan,
  order: PayoffOrder,
  isExample: boolean,
  labels: Labels["results"],
) {
  if (debts.length === 1) {
    // "Up to": the last payment is only what is left of the debt.
    const minimum = Math.min(debts[0].minimumPayment, firstMonthBalance(debts[0]));
    return fillText(labels.oneDebtAmount, {
      amount: shortDollars.format(Math.max(monthlyAmount, minimum)),
    });
  }
  // A debt that its own minimum clears has no use for the extra. The next one gets it.
  const target = comparison[order].clearMonths
    .map(({ id }) => debts.find((debt) => debt.id === id))
    .find((debt) => debt && debt.minimumPayment < firstMonthBalance(debt));
  const { extra } = comparison;
  if (extra === 0 || !target) return labels.noExtra;
  return fillText(isExample ? labels.exampleExtraGoesTo : labels.extraGoesTo, {
    extra: shortDollars.format(extra),
    debt: names.get(target.id) ?? "",
  });
}

export type TimelineDebt = {
  id: string;
  // The month that clears the debt, or null.
  month: number | null;
  // The part of the plan between the debt that clears before this one and this one, from 0 to 1.
  share: number;
};

// The debts in the order that they clear. A debt that never clears comes last.
// Two debts that clear in the same month stay in payoff order, and the second has no share.
export function clearTimeline({ clearMonths, months }: PayoffOutcome): TimelineDebt[] {
  let previous = 0;
  return [...clearMonths]
    .sort((a, b) => (a.month ?? Infinity) - (b.month ?? Infinity) || 0)
    .map(({ id, month }) => {
      const share = month === null ? 0 : (month - previous) / months;
      previous = month ?? previous;
      return { id, month, share };
    });
}
