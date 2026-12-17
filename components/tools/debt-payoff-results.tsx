import { useId } from "react";
import { formatMonthAfter } from "@/lib/dates";
import type { PayoffComparison, PayoffOutcome } from "@/lib/debt-payoff";
import { fillText } from "@/lib/fill-text";
import type { DebtPayoffCopy } from "@/lib/tool-pages";

type Labels = DebtPayoffCopy["labels"];

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

// The results of both payoff orders, and the lines that compare them.
// They state the difference. They recommend no order.
// With no comparison, a message takes their place.
export function DebtPayoffResults({
  comparison,
  includesExample,
  month,
  labels,
  messages,
}: {
  // Null until every value is usable.
  comparison: PayoffComparison | null;
  // A debt or the monthly amount is still the example.
  includesExample: boolean;
  // The month that the plan starts from, as YYYY-MM.
  month: string;
  labels: Labels["results"];
  messages: Labels["messages"];
}) {
  const headingId = useId();
  const lines = comparison ? comparisonLines(comparison, messages) : [messages.incomplete];
  return (
    <section
      aria-labelledby={headingId}
      className="rounded-[2rem] bg-garden p-5 sm:p-8 lg:sticky lg:top-20"
    >
      <h2 id={headingId} className="font-display text-2xl font-semibold">
        {labels.heading}
      </h2>
      {comparison && includesExample && (
        <p className="mt-3 rounded-2xl bg-warm px-4 py-2 font-bold">{labels.includesExample}</p>
      )}
      {comparison && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <OrderResult
            heading={labels.smallestFirst}
            note={labels.smallestFirstNote}
            outcome={comparison.smallestFirst}
            month={month}
            labels={labels}
          />
          <OrderResult
            heading={labels.highestRateFirst}
            note={labels.highestRateFirstNote}
            outcome={comparison.highestRateFirst}
            month={month}
            labels={labels}
          />
        </div>
      )}
      {/* A screen reader announces these lines when they change. The two result cards would be
          too long to hear at each key. */}
      <div role="status" className="mt-5 grid gap-2 font-bold wrap-anywhere">
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </section>
  );
}

function comparisonLines(comparison: PayoffComparison, messages: Labels["messages"]): string[] {
  const { smallestFirst, highestRateFirst, interestDifference, sameOrder } = comparison;
  const bothFinish = smallestFirst.finishes && highestRateFirst.finishes;
  const lines: string[] = [];
  if (comparison.isBelowMinimums) {
    lines.push(fillText(messages.belowMinimums, { minimums: dollars.format(comparison.minimumsTotal) }));
  }
  if (!bothFinish) lines.push(messages.neverFinishes);
  if (sameOrder) {
    lines.push(messages.sameOrder);
  } else if (bothFinish) {
    // A plan that never finishes has no total interest, so it has no difference.
    lines.push(differenceLine(interestDifference, messages));
  }
  return lines;
}

function differenceLine(interestDifference: number, messages: Labels["messages"]) {
  if (interestDifference === 0) return messages.sameInterest;
  const line = interestDifference > 0 ? messages.highestRateCostsLess : messages.smallestCostsLess;
  return fillText(line, { amount: dollars.format(Math.abs(interestDifference)) });
}

function OrderResult({
  heading,
  note,
  outcome,
  month,
  labels,
}: {
  heading: string;
  note: string;
  outcome: PayoffOutcome;
  month: string;
  labels: Labels["results"];
}) {
  const facts = outcome.finishes
    ? [
        [labels.debtFreeDate, formatMonthAfter(month, outcome.months)],
        [labels.months, String(outcome.months)],
        [labels.totalInterest, dollars.format(outcome.interest)],
      ]
    : [[labels.debtFreeDate, labels.neverFinishes]];
  return (
    <div className="rounded-3xl bg-white p-5">
      <h3 className="font-display text-xl font-semibold">{heading}</h3>
      <p className="text-sm text-muted">{note}</p>
      <dl className="mt-3 grid gap-1">
        {facts.map(([label, value]) => (
          <Fact key={label} label={label} value={value} />
        ))}
      </dl>
    </div>
  );
}

// One label and its value, inside a <dl>.
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-bold wrap-anywhere tabular-nums">{value}</dd>
    </div>
  );
}
