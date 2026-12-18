import Link from "next/link";
import { useId, type ReactNode } from "react";
import type { SnowballPlan } from "@/lib/debt-snowball";
import { highestRateFirstLine, minimumsOnlyLines, payoffLines, summaryLine } from "@/lib/debt-snowball-results";
import { fillText } from "@/lib/fill-text";
import type { DebtSnowballCopy } from "@/lib/tool-pages";
import { DebtSnowballCharts } from "./debt-snowball-charts";
import { SecondaryCta, type SecondaryCtaProps } from "./secondary-cta";

type Labels = DebtSnowballCopy["labels"];

// The plan of the example or of the reader's own debts.
export type SnowballResult = {
  plan: SnowballPlan;
  // The name of each debt, by debt id.
  names: ReadonlyMap<string, string>;
  // The names of the debts that the plan leaves out, because they miss a usable number.
  leftOut: string[];
  // The total of the balances today. The balance chart starts here.
  startBalance: number;
};

const nameList = new Intl.ListFormat("en-US");

// The results: the month that each debt is paid off, then the plan compared with minimums only
// and with the highest rate first. Nothing here recommends an order.
export function DebtSnowballResults({
  result,
  hasPlanChanges,
  waiting,
  isExample,
  month,
  labels,
  secondaryCta,
  keepPlan,
}: {
  // Null until one debt and the monthly amount are usable.
  result: SnowballResult | null;
  hasPlanChanges: boolean;
  // Takes the place of the results until then.
  waiting: { heading: string; body: string };
  // The results are the example's, not the reader's.
  isExample: boolean;
  // The month that the plan starts from, as YYYY-MM.
  month: string;
  labels: Labels;
  secondaryCta: SecondaryCtaProps;
  // The print and CSV buttons. They show when the plan finishes.
  keepPlan?: ReactNode;
}) {
  const headingId = useId();
  const { results, messages } = labels;
  if (!result) {
    return (
      <section aria-labelledby={headingId} className="rounded-[2rem] bg-garden p-5 wrap-anywhere sm:p-8">
        <div role="status">
          <h2 id={headingId} className="font-display text-3xl leading-tight font-semibold text-balance">
            {waiting.heading}
          </h2>
          <p className="mt-1.5 text-lg">{waiting.body}</p>
        </div>
      </section>
    );
  }

  const { plan, names, leftOut } = result;
  const highestRateFirst = results.highestRateFirst;
  const summary = summaryLine(plan, month, {
    ...labels.summary,
    monthsAndInterest: results.summaryMonthsAndInterest,
  });
  const minimumsOnly = minimumsOnlyLines(plan, month, results.minimumsOnly);
  return (
    <section
      aria-labelledby={headingId}
      className="grid grid-cols-[minmax(0,1fr)] gap-5 rounded-[2rem] bg-garden p-5 wrap-anywhere sm:p-8"
    >
      <div>
        <h2 id={headingId} className="font-display text-3xl leading-tight font-semibold text-balance">
          {isExample ? results.exampleHeading : results.heading}
        </h2>
        <p className="mt-1.5 text-sm text-muted">{results.estimateNote}</p>
        {/* Always on the page, so a screen reader announces a message when it appears. */}
        <div aria-live="polite">
          {leftOut.length > 0 && (
            <p className="mt-3">{fillText(results.leftOut, { debts: nameList.format(leftOut) })}</p>
          )}
          {!plan.finishes && (
            <div className="mt-3">
              <p className="text-lg font-bold">{messages.neverFinishes.heading}</p>
              <p>{messages.neverFinishes.body}</p>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-3xl bg-white px-4 py-2 sm:px-6">
        <ol aria-label={results.paidOffList}>
          {payoffLines(plan, names, month, results).map(({ id, text, date }) => (
            <li
              key={id}
              className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-ink/10 py-2.5 first:border-t-0"
            >
              <span className="min-w-0 font-bold">{text}</span>{" "}
              {date && <span className="text-sm text-muted tabular-nums">{date}</span>}
            </li>
          ))}
        </ol>
      </div>

      <DebtSnowballCharts plan={plan} names={names} startBalance={result.startBalance} labels={labels} />

      <div className="rounded-3xl bg-white p-4 sm:p-6">
        <h3 className="font-display text-lg font-semibold">{results.summaryHeading}</h3>
        <p className="mt-2 font-display text-2xl leading-tight font-semibold">{summary.date}</p>
        {summary.detail && <p className="mt-1 tabular-nums">{summary.detail}</p>}
        {hasPlanChanges && <p className="mt-2 text-sm text-muted">{results.summaryAdjustedMonthsNote}</p>}
        <div className="mt-4 border-t border-ink/10 pt-4">
          <h4 className="font-semibold">{minimumsOnly.heading}</h4>
          <p className="mt-1">{minimumsOnly.detail}</p>
          {minimumsOnly.comparison && <p className="mt-1 text-sm text-muted">{minimumsOnly.comparison}</p>}
        </div>
      </div>

      <p>
        {highestRateFirstLine(plan, month, highestRateFirst)}{" "}
        <Link href={highestRateFirst.link.href} className="font-bold text-leaf underline underline-offset-4 hover:text-leaf-dark">
          {highestRateFirst.link.label}
        </Link>
      </p>

      {plan.finishes && keepPlan}

      {!isExample && plan.finishes && <SecondaryCta {...secondaryCta} />}
    </section>
  );
}
