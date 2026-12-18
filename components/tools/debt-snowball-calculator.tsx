"use client";

import { useState } from "react";
import type { PayoffDebt } from "@/lib/debt-payoff";
import { readDebts, readMonthlyAmount } from "@/lib/debt-payoff-form";
import { planSnowball, type SnowballPlan } from "@/lib/debt-snowball";
import { summaryLine } from "@/lib/debt-snowball-results";
import { toPlanChanges } from "@/lib/plan-changes";
import type { DebtSnowballCopy } from "@/lib/tool-pages";
import { AdjustedMonthsResult, AdjustMonths, usePlanChanges } from "./adjust-months";
import { DebtPayoffExample } from "./debt-payoff-example";
import {
  BLANK_FORM,
  DebtPayoffForm,
  debtNames,
  errorMessage,
  settledNames,
  type TypedAmount,
} from "./debt-payoff-form";
import { KeepPlan } from "./debt-snowball-keep-plan";
import { DebtSnowballResults, type SnowballResult } from "./debt-snowball-results";
import { DebtTypeMenu } from "./debt-type-menu";
import { MonthlyAmount } from "./monthly-amount";
import type { SecondaryCtaProps } from "./secondary-cta";
import { useCountUse, useMonth } from "./use-calculator";

// The debt snowball calculator: smallest balance first, and a paid-off debt's payment moves to
// the next debt. It runs in the browser. The reader's numbers go to no server, no URL and no
// analytics. The server renders the example and its results, so the HTML holds them without
// JavaScript.
// The page shows the example or the reader's form, never both, as in the debt payoff
// calculator. Each has its own monthly amount.

type Example = DebtSnowballCopy["example"];

function exampleDebts({ debts }: Example): PayoffDebt[] {
  return debts.map((debt, index) => ({
    id: `example-${index}`,
    balance: debt.balance,
    apr: debt.apr / 100,
    minimumPayment: debt.minimumPayment,
    interestType: debt.interestType,
  }));
}

function exampleNames({ debts }: Example) {
  return new Map(debts.map(({ name }, index) => [`example-${index}`, name]));
}

export function DebtSnowballCalculator({
  example,
  labels,
  secondaryCta,
  serverMonth,
}: {
  example: Example;
  labels: DebtSnowballCopy["labels"];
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
  const month = useMonth(serverMonth);
  // The first change to an input counts as one use.
  const countUse = useCountUse("debt-snowball");
  const planChanges = usePlanChanges(example.changes, showsExample);

  // The monthly amount takes the focus. It is the first field of the form.
  function openForm() {
    setShowsExample(false);
    if (!hasOpenedForm) planChanges.copyExampleToOwn();
    setHasOpenedForm(true);
    setForm((current) => ({
      ...current,
      focusRowId: "",
      // "See example" can take the form away while the reader is in a name field.
      rows: current.rows.map((row) => ({ ...row, settledName: row.name })),
    }));
  }

  // Changes the monthly amount on the page: the example's or the reader's.
  function changeAmount(change: Partial<TypedAmount>) {
    if (showsExample) setExampleAmount((current) => ({ ...current, ...change }));
    else {
      setForm((current) => ({ ...current, monthlyAmount: { ...current.monthlyAmount, ...change } }));
    }
  }

  function setAmountText(text: string) {
    countUse();
    changeAmount({ text });
  }

  const typedAmount = showsExample ? exampleAmount : form.monthlyAmount;
  const amount = readMonthlyAmount(typedAmount.text);
  const { debts: ownDebts, debtErrors } = readDebts(form.rows);
  const debts = showsExample ? exampleDebts(example) : ownDebts;

  const changes = toPlanChanges(planChanges.drafts);

  let result: SnowballResult | null = null;
  if (typeof amount === "number" && debts.length > 0) {
    result = {
      plan: planSnowball(debts, amount, changes),
      names: showsExample ? exampleNames(example) : debtNames(form, fields),
      leftOut: showsExample ? [] : settledNames(form, fields, debtErrors),
      startBalance: debts.reduce((total, { balance }) => total + balance, 0),
    };
  }

  return (
    <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-5">
      {result && (
        <Summary plan={result.plan} isExample={showsExample} month={month} labels={labels.summary} />
      )}

      <div className="grid gap-5 rounded-[2rem] bg-white p-5 sm:grid-cols-2 sm:p-6">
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
          comparison={result && result.plan}
          help={showsExample ? fields.monthlyAmountHelp.exampleNote : fields.monthlyAmountHelp.note}
          fields={fields}
          autoFocus={!showsExample}
          onChange={setAmountText}
          onLeave={() => changeAmount({ isVisited: true })}
        />
        <div className="border-t border-ink/10 pt-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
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
              debtErrors={debtErrors}
              labels={labels}
              interestField={(props) => <DebtTypeMenu {...props} fields={fields} />}
              onFieldChange={countUse}
              onSeeExample={() => setShowsExample(true)}
            />
          )}
        </div>
      </div>

      {result && typeof amount === "number" && (
        <AdjustMonths
          plan={result.plan}
          debts={debts}
          names={result.names}
          monthlyAmount={amount}
          month={month}
          drafts={planChanges.drafts}
          setDrafts={planChanges.setDrafts}
          newId={planChanges.newId}
          onEdit={countUse}
          labels={labels}
        />
      )}

      <DebtSnowballResults
        result={result}
        adjustedMonths={
          result &&
          changes.length > 0 && (
            <AdjustedMonthsResult plan={result.plan} changes={changes} month={month} labels={labels.adjustMonths} />
          )
        }
        waiting={
          // With a debt, only the monthly amount is missing.
          debts.length > 0 ? { ...messages.incomplete, body: messages.invalidMonthlyAmount } : messages.incomplete
        }
        isExample={showsExample}
        month={month}
        labels={labels}
        secondaryCta={secondaryCta}
        keepPlan={
          result &&
          typeof amount === "number" && (
            <KeepPlan
              plan={result.plan}
              names={result.names}
              month={month}
              amount={amount}
              isExample={showsExample}
              labels={labels}
            />
          )
        }
      />
    </div>
  );
}

// The debt-free date, the months and the total interest of the plan without the plan changes.
// It stays under the page header while the reader scrolls. The results show what the plan
// changes do.
function Summary({
  plan,
  isExample,
  month,
  labels,
}: {
  plan: SnowballPlan;
  isExample: boolean;
  month: string;
  labels: DebtSnowballCopy["labels"]["summary"];
}) {
  const { date, detail } = summaryLine(plan.withoutChanges, month, labels);
  return (
    <div
      role="status"
      className="sticky top-[3.8rem] z-10 -mx-4 flex flex-wrap items-baseline justify-between gap-x-4 border-b border-ink/10 bg-mist/95 px-4 py-2.5 backdrop-blur wrap-anywhere sm:mx-0 sm:rounded-2xl sm:border-0 sm:bg-garden"
    >
      <p className="font-display text-xl font-semibold">
        {isExample && <span className="mr-2 font-sans text-sm font-bold text-muted">{labels.exampleTag}</span>}{" "}
        {date}
      </p>
      {detail && <p className="text-sm tabular-nums">{detail}</p>}
    </div>
  );
}
