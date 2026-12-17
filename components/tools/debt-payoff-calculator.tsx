"use client";

import { useId, useSyncExternalStore } from "react";
import { comparePayoffOrders, type PayoffDebt } from "@/lib/debt-payoff";
import type { DebtPayoffCopy } from "@/lib/tool-pages";
import { DebtPayoffResults, dollars, Fact } from "./debt-payoff-results";

// The debt payoff calculator. It runs in the browser, so no amount goes to a server.
// The server renders the example and its results, so the HTML holds them without JavaScript.

// The copy gives the APR as a percentage. The payoff maths take a fraction.
function payoffDebts(debts: DebtPayoffCopy["example"]["debts"]): PayoffDebt[] {
  return debts.map(({ balance, apr, minimumPayment, interestType }, index) => ({
    id: `debt-${index}`,
    balance,
    apr: apr / 100,
    minimumPayment,
    interestType,
  }));
}

// The reader's own month, as YYYY-MM.
function browserMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const noSubscription = () => () => {};

export function DebtPayoffCalculator({
  example,
  labels,
  serverMonth,
}: {
  example: DebtPayoffCopy["example"];
  labels: DebtPayoffCopy["labels"];
  // The month of the server render, as YYYY-MM. The browser then uses its own month.
  serverMonth: string;
}) {
  const month = useSyncExternalStore(noSubscription, browserMonth, () => serverMonth);
  const headingId = useId();
  const { fields } = labels;

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <section aria-labelledby={headingId} className="rounded-[2rem] bg-white p-5 sm:p-8">
        <h2 id={headingId} className="font-display text-2xl font-semibold">
          {fields.debts}
        </h2>
        <p className="mt-3 rounded-2xl bg-warm px-4 py-3 font-bold">{example.label}</p>
        <ul className="mt-5 grid gap-4">
          {example.debts.map((debt, index) => (
            <li key={index} className="rounded-3xl bg-mist p-4 sm:p-5">
              <h3 className="font-display text-lg font-semibold">{debt.name}</h3>
              <dl className="mt-2 grid gap-1">
                <Fact label={fields.balance} value={dollars.format(debt.balance)} />
                <Fact label={fields.apr} value={`${debt.apr}%`} />
                <Fact label={fields.minimumPayment} value={dollars.format(debt.minimumPayment)} />
                <Fact
                  label={fields.interestType}
                  value={debt.interestType === "compounds-daily" ? fields.compoundsDaily : fields.simpleDaily}
                />
              </dl>
            </li>
          ))}
        </ul>
        <dl className="mt-6 border-t border-ink/10 pt-6">
          <Fact label={fields.monthlyAmount} value={dollars.format(example.monthlyAmount)} />
        </dl>
      </section>
      <DebtPayoffResults
        comparison={comparePayoffOrders(payoffDebts(example.debts), example.monthlyAmount)}
        month={month}
        labels={labels.results}
        messages={labels.messages}
      />
    </div>
  );
}
