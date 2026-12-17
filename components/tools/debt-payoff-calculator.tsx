"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { trackCalculatorUsed } from "@/lib/analytics/calculator";
import { comparePayoffOrders, type PayoffDebt } from "@/lib/debt-payoff";
import { readForm, readMonthlyAmount } from "@/lib/debt-payoff-form";
import type { DebtPayoffCopy } from "@/lib/tool-pages";
import { DebtPayoffExample } from "./debt-payoff-example";
import {
  BLANK_FORM,
  DebtPayoffForm,
  debtNames,
  errorMessage,
  type TypedAmount,
} from "./debt-payoff-form";
import { DebtPayoffResults, type Plan } from "./debt-payoff-results";
import { MonthlyAmount } from "./monthly-amount";
import type { SecondaryCtaProps } from "./secondary-cta";

// The debt payoff calculator. It runs in the browser. The reader's numbers go to no server,
// no URL and no analytics. The server renders the example and its results, so the HTML
// holds them without JavaScript.
// The page shows the example or the reader's form, never both. So the results come from
// one or the other. Each has its own monthly amount.

type Example = DebtPayoffCopy["example"];

function makePlan(debts: PayoffDebt[], names: Plan["names"], monthlyAmount: number): Plan {
  return { debts, names, monthlyAmount, comparison: comparePayoffOrders(debts, monthlyAmount) };
}

function examplePlan({ debts }: Example, monthlyAmount: number) {
  const id = (index: number) => `example-${index}`;
  return makePlan(
    debts.map((debt, index) => ({
      id: id(index),
      balance: debt.balance,
      apr: debt.apr / 100,
      minimumPayment: debt.minimumPayment,
      interestType: debt.interestType,
    })),
    new Map(debts.map(({ name }, index) => [id(index), name])),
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
  example: Example;
  labels: DebtPayoffCopy["labels"];
  secondaryCta: SecondaryCtaProps;
  // The month of the server render, as YYYY-MM. The browser then uses its own month.
  serverMonth: string;
}) {
  const { fields, messages } = labels;
  const [showsExample, setShowsExample] = useState(true);
  const [hasOpenedForm, setHasOpenedForm] = useState(false);
  const [exampleAmount, setExampleAmount] = useState<TypedAmount>({
    text: String(example.monthlyAmount),
    isVisited: false,
  });
  const [form, setForm] = useState(BLANK_FORM);
  const month = useSyncExternalStore(noSubscription, browserMonth, () => serverMonth);
  const isCounted = useRef(false);

  // Next.js keeps this component, hidden, after the reader goes to another page of the site.
  // The effect runs again when the reader comes back. That is a new page view.
  useEffect(() => {
    isCounted.current = false;
  }, []);

  // The first change to a value counts as one use. The event carries the tool key only.
  function countUse() {
    if (isCounted.current) return;
    isCounted.current = true;
    trackCalculatorUsed("debt-payoff");
  }

  // The monthly amount takes the focus. It is the first field of the form.
  function openForm() {
    setShowsExample(false);
    setHasOpenedForm(true);
    setForm((current) => ({ ...current, focusRowId: "" }));
  }

  // Changes the monthly amount on the page: the example's or the reader's.
  function changeAmount(change: Partial<TypedAmount>) {
    if (showsExample) setExampleAmount((current) => ({ ...current, ...change }));
    else {
      setForm((current) => ({ ...current, monthlyAmount: { ...current.monthlyAmount, ...change } }));
    }
  }

  // The field, the slider and the button in the results all set the amount here.
  function setAmountText(text: string) {
    countUse();
    changeAmount({ text });
  }

  const typedAmount = showsExample ? exampleAmount : form.monthlyAmount;
  const amount = readMonthlyAmount(typedAmount.text);
  const reading = readForm(form.rows, form.monthlyAmount.text);

  let plan: Plan | null = null;
  if (showsExample) {
    if (typeof amount === "number") plan = examplePlan(example, amount);
  } else if (reading.input) {
    plan = makePlan(reading.input.debts, debtNames(form, fields), reading.input.monthlyAmount);
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.28fr)] lg:items-start">
      <div className="rounded-[2rem] bg-white p-5 sm:p-6">
        <MonthlyAmount
          // A new field for the reader's amount, so it takes the focus when the form opens.
          key={showsExample ? "example" : "own"}
          value={typedAmount.text}
          amount={typeof amount === "number" ? amount : null}
          error={errorMessage(
            typeof amount === "string" ? amount : undefined,
            typedAmount.isVisited,
            messages.invalidMonthlyAmount,
          )}
          comparison={plan && plan.comparison}
          help={showsExample ? fields.monthlyAmountHelp.exampleNote : fields.monthlyAmountHelp.note}
          fields={fields}
          autoFocus={!showsExample}
          onChange={setAmountText}
          onLeave={() => changeAmount({ isVisited: true })}
        />
        <div className="mt-5 border-t border-ink/10 pt-5">
          {showsExample ? (
            <DebtPayoffExample
              example={example}
              fields={fields}
              hasOpenedForm={hasOpenedForm}
              onOpenForm={openForm}
            />
          ) : (
            <DebtPayoffForm
              form={form}
              setForm={setForm}
              debtErrors={reading.debtErrors}
              labels={labels}
              onFieldChange={countUse}
              onSeeExample={() => setShowsExample(true)}
            />
          )}
        </div>
      </div>
      <DebtPayoffResults
        plan={plan}
        waiting={
          // The example has its debts. Only its monthly amount can be missing.
          showsExample ? { ...messages.incomplete, body: messages.invalidMonthlyAmount } : messages.incomplete
        }
        isExample={showsExample}
        month={month}
        labels={labels}
        secondaryCta={secondaryCta}
        onMonthlyAmountChange={setAmountText}
      />
    </div>
  );
}
