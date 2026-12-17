"use client";

import { useId, useState } from "react";
import { formatMonthAfter } from "@/lib/dates";
import {
  ADDED_AMOUNT,
  comparePayoffOrders,
  PAYOFF_ORDERS,
  raisedMonthlyAmount,
  type PayoffComparison,
  type PayoffDebt,
  type PayoffOrder,
  type PayoffOutcome,
} from "@/lib/debt-payoff";
import { clearTimeline, resultsHeadline, type Headline } from "@/lib/debt-payoff-results";
import { fillText } from "@/lib/fill-text";
import { dollars, shortDollars } from "@/lib/money";
import type { DebtPayoffCopy } from "@/lib/tool-pages";
import { SecondaryCta, type SecondaryCtaProps } from "./secondary-cta";

type Labels = DebtPayoffCopy["labels"];

// The debts and the monthly amount of one plan, the example's or the reader's.
export type Plan = {
  debts: PayoffDebt[];
  // The name of each debt, by debt id.
  names: ReadonlyMap<string, string>;
  monthlyAmount: number;
  comparison: PayoffComparison;
};

// One color for each debt, by its place in the list. So a debt keeps its color in both orders.
const DEBT_COLORS = [
  "#e9996f",
  "#3e6b52",
  "#7fa9c4",
  "#8cc48e",
  "#a35a4a",
  "#26332e",
  "#f5b48f",
  "#5e6b66",
  "#b9cfe0",
  "#cfe3cc",
];

const monthCount = new Intl.NumberFormat("en-US", { style: "unit", unit: "month", unitDisplay: "long" });

// The results. The heading and the two choices always compare both payoff orders. The reader
// picks the order whose plan shows below them. Nothing here recommends an order.
export function DebtPayoffResults({
  plan,
  waiting,
  isExample,
  month,
  labels,
  secondaryCta,
  onMonthlyAmountChange,
}: {
  // Null until every value is usable.
  plan: Plan | null;
  // Takes the place of the results until then.
  waiting: Headline;
  // The results are the example's, not the reader's.
  isExample: boolean;
  // The month that the plan starts from, as YYYY-MM.
  month: string;
  labels: Labels;
  secondaryCta: SecondaryCtaProps;
  onMonthlyAmountChange: (text: string) => void;
}) {
  const { results, messages } = labels;
  const [order, setOrder] = useState<PayoffOrder>("smallestFirst");
  const { heading, body } = plan ? resultsHeadline(plan.comparison, month, messages) : waiting;
  // A plan that never finishes is not one to show or to follow.
  const shown = plan && PAYOFF_ORDERS.some((each) => plan.comparison[each].finishes) ? plan : null;
  return (
    <section
      aria-label={results.heading}
      // A short window cannot show the whole panel, so it scrolls with the page there.
      className="grid grid-cols-1 gap-5 rounded-[2rem] bg-garden p-5 sm:p-8 lg:top-20 lg:[@media(min-height:56rem)]:sticky"
    >
      {/* A screen reader announces the heading when it changes. The rest would be too long to
          hear at each key. */}
      <div role="status" className="wrap-anywhere">
        {isExample && <p className="mb-1.5 font-bold">{results.exampleNote}</p>}
        <h2 className="font-display text-3xl leading-tight font-semibold text-balance sm:text-4xl">
          {heading}
        </h2>
        {body && <p className="mt-1.5 text-lg">{body}</p>}
      </div>
      {shown && (
        <>
          {!shown.comparison.sameOrder && (
            <OrderChoice
              comparison={shown.comparison}
              order={order}
              month={month}
              labels={results}
              onChange={setOrder}
            />
          )}
          <PlanDetail plan={shown} order={order} isExample={isExample} month={month} labels={results} />
          <MoreEachMonth plan={shown} order={order} labels={results} onAdd={onMonthlyAmountChange} />
          {!isExample && <SecondaryCta {...secondaryCta} />}
        </>
      )}
    </section>
  );
}

function debtFreeDate(outcome: PayoffOutcome, month: string, labels: Labels["results"]) {
  return outcome.finishes ? formatMonthAfter(month, outcome.months) : labels.neverFinishes;
}

// Both orders with their date and their interest. The choice sets the plan below.
function OrderChoice({
  comparison,
  order,
  month,
  labels,
  onChange,
}: {
  comparison: PayoffComparison;
  order: PayoffOrder;
  month: string;
  labels: Labels["results"];
  onChange: (order: PayoffOrder) => void;
}) {
  const name = useId();
  const notes = { smallestFirst: labels.smallestFirstNote, highestRateFirst: labels.highestRateFirstNote };
  return (
    <div role="radiogroup" aria-label={labels.orders} className="grid grid-cols-2 gap-2.5">
      {PAYOFF_ORDERS.map((each) => {
        const outcome = comparison[each];
        return (
          <label
            key={each}
            className="flex cursor-pointer flex-col gap-2 rounded-[1.25rem] border-2 border-transparent bg-white/50 px-2.5 py-3 leading-snug has-checked:border-leaf has-checked:bg-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf sm:px-4"
          >
            <span className="flex items-start gap-2">
              <input
                type="radio"
                name={name}
                checked={order === each}
                onChange={() => onChange(each)}
                className="mt-0.5 size-5 shrink-0 accent-leaf outline-none"
              />
              <span>
                <span className="block font-bold">{labels[each]}</span>
                <span className="block text-sm">{notes[each]}</span>
              </span>
            </span>
            <Figure label={labels.debtFreeDate} value={debtFreeDate(outcome, month, labels)} />
            {/* A plan that never finishes has no total interest. */}
            {outcome.finishes && (
              <Figure label={labels.totalInterest} value={dollars.format(outcome.interest)} />
            )}
          </label>
        );
      })}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <span>
      <span className="block text-sm">{label}</span>{" "}
      <span className="block font-bold tabular-nums sm:text-lg">{value}</span>
    </span>
  );
}

// The plan of one order: where the extra goes first, and the month that clears each debt.
function PlanDetail({
  plan,
  order,
  isExample,
  month,
  labels,
}: {
  plan: Plan;
  order: PayoffOrder;
  isExample: boolean;
  month: string;
  labels: Labels["results"];
}) {
  const { debts, names, comparison } = plan;
  const outcome = comparison[order];
  const timeline = clearTimeline(outcome);
  const color = new Map(debts.map(({ id }, index) => [id, DEBT_COLORS[index % DEBT_COLORS.length]]));
  return (
    <div className="rounded-3xl bg-white p-4 wrap-anywhere sm:p-6">
      <p className="font-bold">{firstStep(plan, outcome, isExample, labels)}</p>
      {/* The list below says the same in text. */}
      {outcome.finishes && (
        <div aria-hidden="true" className="mt-4 flex h-6 gap-0.75 overflow-hidden rounded-full">
          {timeline
            .filter(({ share }) => share > 0)
            .map(({ id, share }) => (
              <div key={id} style={{ flexGrow: share, backgroundColor: color.get(id) }} />
            ))}
        </div>
      )}
      <p aria-hidden="true" className="mt-4 pb-1 text-right text-sm text-muted">
        {labels.cleared}
      </p>
      <ol aria-label={labels.clearedList}>
        {timeline.map(({ id, month: clearMonth }) => (
          <li key={id} className="flex items-center gap-3 border-t border-ink/10 py-2.5 font-bold">
            <span
              aria-hidden="true"
              className="size-3.5 shrink-0 rounded-full"
              style={{ backgroundColor: color.get(id) }}
            />
            <span className="min-w-0 flex-1">{names.get(id)}</span>{" "}
            <span className="text-right">
              {clearMonth === null ? labels.neverFinishes : formatMonthAfter(month, clearMonth)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function firstStep(
  { debts, names, monthlyAmount, comparison: { minimumsTotal, extra } }: Plan,
  { clearMonths }: PayoffOutcome,
  isExample: boolean,
  labels: Labels["results"],
) {
  if (debts.length === 1) {
    return fillText(labels.oneDebtAmount, {
      amount: shortDollars.format(Math.max(monthlyAmount, minimumsTotal)),
    });
  }
  if (extra === 0) return labels.noExtra;
  return fillText(isExample ? labels.exampleExtraGoesTo : labels.extraGoesTo, {
    extra: shortDollars.format(extra),
    debt: names.get(clearMonths[0].id) ?? "",
  });
}

// What a higher monthly amount does to the plan of one order, and the button that sets it.
function MoreEachMonth({
  plan: { debts, monthlyAmount, comparison },
  order,
  labels,
  onAdd,
}: {
  plan: Plan;
  order: PayoffOrder;
  labels: Labels["results"];
  onAdd: (text: string) => void;
}) {
  const raisedAmount = raisedMonthlyAmount(monthlyAmount, comparison.minimumsTotal);
  const now = comparison[order];
  const raised = comparePayoffOrders(debts, raisedAmount)[order];
  // A plan that never finishes has no date to compare.
  if (!now.finishes || !raised.finishes) return null;
  const monthsSooner = now.months - raised.months;
  const more = shortDollars.format(ADDED_AMOUNT);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <p className="flex-[1_1_12.5rem]">
        {fillText(monthsSooner > 0 ? labels.moreEachMonth : labels.moreEachMonthSameDate, {
          more,
          months: monthCount.format(monthsSooner),
        })}
      </p>
      <button
        type="button"
        onClick={() => onAdd(String(raisedAmount))}
        className="min-h-11 cursor-pointer rounded-full border-2 border-leaf px-5 font-bold text-leaf-dark transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
      >
        {fillText(labels.addMore, { more })}
      </button>
    </div>
  );
}
