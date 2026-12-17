"use client";

import { useId, useRef, useState } from "react";
import { formatMonthAfter } from "@/lib/dates";
import {
  comparePayoffOrders,
  PAYOFF_ORDERS,
  raiseMonthlyAmount,
  type PayoffComparison,
  type PayoffOrder,
  type PayoffOutcome,
} from "@/lib/debt-payoff";
import {
  clearTimeline,
  firstStep,
  formatMonths,
  resultsHeadline,
  type Headline,
  type Plan,
} from "@/lib/debt-payoff-results";
import { fillText } from "@/lib/fill-text";
import { dollars, shortDollars } from "@/lib/money";
import type { DebtPayoffCopy } from "@/lib/tool-pages";
import { SecondaryCta, type SecondaryCtaProps } from "./secondary-cta";
import { useEarlyEdit } from "./use-early-edit";

type Labels = DebtPayoffCopy["labels"];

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

const nameList = new Intl.ListFormat("en-US");

// The results. When the two payoff orders differ, the heading and two choices compare them.
// The reader picks the order whose plan shows below. Nothing here recommends an order.
export function DebtPayoffResults({
  plan,
  waiting,
  isExample,
  month,
  labels,
  secondaryCta,
  onMonthlyAmountChange,
  onOrderChange,
}: {
  // Null until one debt and the monthly amount are usable.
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
  // Runs when the reader picks an order to see.
  onOrderChange: () => void;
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
      <div className="wrap-anywhere">
        <div role="status">
          {isExample && <p className="mb-1.5 font-bold">{results.exampleNote}</p>}
          <h2 className="font-display text-3xl leading-tight font-semibold text-balance sm:text-4xl">
            {heading}
          </h2>
          {body && <p className="mt-1.5 text-lg">{body}</p>}
        </div>
        {/* Apart from the heading, so a change here does not announce the heading again. */}
        <div aria-live="polite">
          {plan && plan.leftOut.length > 0 && (
            <p className="mt-1.5">{fillText(results.leftOut, { debts: nameList.format(plan.leftOut) })}</p>
          )}
        </div>
      </div>
      {shown && (
        <>
          {!shown.comparison.sameOrder && (
            <OrderChoice
              comparison={shown.comparison}
              order={order}
              month={month}
              labels={results}
              onChange={(picked) => {
                onOrderChange();
                setOrder(picked);
              }}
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
  const group = useRef<HTMLDivElement>(null);
  useEarlyEdit(() => {
    const checked = group.current?.querySelector<HTMLInputElement>("input:checked")?.value;
    const early = PAYOFF_ORDERS.find((each) => each === checked);
    if (early && early !== order) onChange(early);
  });
  const notes = { smallestFirst: labels.smallestFirstNote, highestRateFirst: labels.highestRateFirstNote };
  return (
    <div ref={group} role="radiogroup" aria-label={labels.orders} className="grid grid-cols-2 gap-2.5">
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
                value={each}
                checked={order === each}
                onChange={() => onChange(each)}
                className="mt-0.5 size-5 shrink-0 accent-leaf outline-none"
              />
              <span>
                <span className="block font-bold">{labels[each]}</span>
                <span className="block text-sm">{notes[each]}</span>
              </span>
            </span>
            <Figure
              label={labels.debtFreeDate}
              value={debtFreeDate(outcome, month, labels)}
              note={outcome.finishes ? formatMonths(outcome.months) : undefined}
            />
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

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <span>
      <span className="block text-sm">{label}</span>{" "}
      {/* The note goes below the value when both do not fit on one line. */}
      <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
        <span className="font-bold sm:text-lg">{value}</span> {note && <span className="text-sm">{note}</span>}
      </span>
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
      <p className="font-bold">{firstStep(plan, order, isExample, labels)}</p>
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
  const offer = raiseMonthlyAmount(monthlyAmount, comparison.minimumsTotal);
  const now = comparison[order];
  const raised = comparePayoffOrders(debts, offer.monthlyAmount)[order];
  // A plan that never finishes has no date to compare.
  if (!now.finishes || !raised.finishes) return null;
  const monthsSooner = now.months - raised.months;
  const more = shortDollars.format(offer.added);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <p className="flex-[1_1_12.5rem]">
        {fillText(monthsSooner > 0 ? labels.moreEachMonth : labels.moreEachMonthSameDate, {
          more,
          months: formatMonths(monthsSooner),
        })}
      </p>
      <button
        type="button"
        onClick={() => onAdd(String(offer.monthlyAmount))}
        className="min-h-11 cursor-pointer rounded-full border-2 border-leaf px-5 font-bold text-leaf-dark transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
      >
        {fillText(labels.addMore, { more })}
      </button>
    </div>
  );
}
