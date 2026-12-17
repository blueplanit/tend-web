"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { trackCalculatorUsed } from "@/lib/analytics/calculator";
import { comparePayoffOrders } from "@/lib/debt-payoff";
import { readForm } from "@/lib/debt-payoff-form";
import type { SecondaryCtaCopy, DebtPayoffCopy } from "@/lib/tool-pages";
import { DebtPayoffExample } from "./debt-payoff-example";
import { BLANK_FORM, DebtPayoffForm } from "./debt-payoff-form";
import { DebtPayoffResults } from "./debt-payoff-results";

// The debt payoff calculator. It runs in the browser. The reader's numbers go to no server,
// no URL and no analytics. The server renders the example and its results, so the HTML
// holds them without JavaScript.
// The page shows the example or the reader's form, never both. So the results come from
// one or the other.

function compareExample({ debts, monthlyAmount }: DebtPayoffCopy["example"]) {
  return comparePayoffOrders(
    debts.map((debt, index) => ({
      id: `example-${index}`,
      balance: debt.balance,
      apr: debt.apr / 100,
      minimumPayment: debt.minimumPayment,
      interestType: debt.interestType,
    })),
    monthlyAmount,
  );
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
  secondaryCta,
  serverMonth,
}: {
  example: DebtPayoffCopy["example"];
  labels: DebtPayoffCopy["labels"];
  secondaryCta: SecondaryCtaCopy;
  // The month of the server render, as YYYY-MM. The browser then uses its own month.
  serverMonth: string;
}) {
  const [showsExample, setShowsExample] = useState(true);
  const [hasOpenedForm, setHasOpenedForm] = useState(false);
  const [form, setForm] = useState(BLANK_FORM);
  const month = useSyncExternalStore(noSubscription, browserMonth, () => serverMonth);
  const isCounted = useRef(false);

  // Next.js keeps this component, hidden, after the reader goes to another page of the site.
  // The effect runs again when the reader comes back. That is a new page view.
  useEffect(() => {
    isCounted.current = false;
  }, []);

  // The first change to a field counts as one use. The event carries the tool key only.
  function countUse() {
    if (isCounted.current) return;
    isCounted.current = true;
    trackCalculatorUsed("debt-payoff");
  }

  // The first debt takes the focus.
  function openForm() {
    setShowsExample(false);
    setHasOpenedForm(true);
    setForm((current) => ({ ...current, focusRowId: current.rows[0].id }));
  }

  const reading = readForm(form.rows, form.monthlyAmount.text);
  const ownComparison = reading.input && comparePayoffOrders(reading.input.debts, reading.input.monthlyAmount);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
      {showsExample ? (
        <DebtPayoffExample
          example={example}
          fields={labels.fields}
          hasOpenedForm={hasOpenedForm}
          onOpenForm={openForm}
        />
      ) : (
        <DebtPayoffForm
          form={form}
          setForm={setForm}
          reading={reading}
          labels={labels}
          onFieldChange={countUse}
          onSeeExample={() => setShowsExample(true)}
        />
      )}
      <DebtPayoffResults
        comparison={showsExample ? compareExample(example) : ownComparison}
        isExample={showsExample}
        month={month}
        labels={labels}
        secondaryCta={secondaryCta}
      />
    </div>
  );
}
