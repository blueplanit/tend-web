"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { trackCalculatorUsed } from "@/lib/analytics/calculator";
import { comparePayoffOrders, INTEREST_TYPES } from "@/lib/debt-payoff";
import {
  MAXIMUM_DEBTS,
  readForm,
  type TypedDebt,
  type DebtNumberField,
  type ValueError,
} from "@/lib/debt-payoff-form";
import { fillText } from "@/lib/fill-text";
import type { DebtPayoffCopy } from "@/lib/tool-pages";
import { DebtPayoffResults } from "./debt-payoff-results";

// The debt payoff calculator. It runs in the browser. The reader's numbers go to no server,
// no URL and no analytics. The server renders the example and its results, so the HTML
// holds them without JavaScript.
// The fields are in no <form>: GA4 enhanced measurement tracks each <form>.

type DebtRow = TypedDebt & {
  // True until the reader changes this debt. A new name alone does not count: the numbers
  // are still the example's.
  isExample: boolean;
  // The number fields that the reader has left. An unfinished value shows its message only then.
  visited: Partial<Record<DebtNumberField, boolean>>;
};

type FormState = {
  rows: DebtRow[];
  monthlyAmount: { text: string; isExample: boolean; isVisited: boolean };
  // The whole form is still the example.
  isUntouched: boolean;
  nextRowNumber: number;
};

function exampleState({ debts, monthlyAmount }: DebtPayoffCopy["example"]): FormState {
  return {
    rows: debts.map((debt, index) => ({
      id: `debt-${index}`,
      name: debt.name,
      balance: String(debt.balance),
      apr: String(debt.apr),
      minimumPayment: String(debt.minimumPayment),
      interestType: debt.interestType,
      isExample: true,
      visited: {},
    })),
    monthlyAmount: { text: String(monthlyAmount), isExample: true, isVisited: false },
    isUntouched: true,
    nextRowNumber: debts.length,
  };
}

function withBlankRow(form: FormState): FormState {
  const row: DebtRow = {
    id: `debt-${form.nextRowNumber}`,
    name: "",
    balance: "",
    apr: "",
    minimumPayment: "",
    interestType: "compounds-daily",
    isExample: false,
    visited: {},
  };
  return { ...form, rows: [...form.rows, row], nextRowNumber: form.nextRowNumber + 1 };
}

// Removes the example and keeps what the reader entered.
function withoutExample(form: FormState): FormState {
  const own = {
    ...form,
    rows: form.rows.filter((row) => !row.isExample),
    monthlyAmount: form.monthlyAmount.isExample
      ? { text: "", isExample: false, isVisited: false }
      : form.monthlyAmount,
  };
  return own.rows.length > 0 ? own : withBlankRow(own);
}

// The reader's own month, as YYYY-MM.
function browserMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const noSubscription = () => () => {};

// An invalid value shows its message at once. An unfinished one waits until the reader leaves.
function errorMessage(error: ValueError | undefined, isVisited: boolean | undefined, message: string) {
  return error === "invalid" || (error === "incomplete" && isVisited) ? message : undefined;
}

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
  const [form, setForm] = useState(() => exampleState(example));
  const month = useSyncExternalStore(noSubscription, browserMonth, () => serverMonth);
  // False until React runs in the browser. The calculator misses a change before that: the
  // example label and results then sit on the reader's number. So the fields wait, read-only.
  const isReady = useSyncExternalStore(noSubscription, () => true, () => false);
  const isCounted = useRef(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const baseId = useId();

  // Next.js keeps this component, hidden, after the reader goes to another page of the site.
  // The effect runs again when the reader comes back. That is a new page view.
  useEffect(() => {
    isCounted.current = false;
  }, []);

  const { input, debtErrors, monthlyAmountError } = readForm(form.rows, form.monthlyAmount.text);
  const comparison = input && comparePayoffOrders(input.debts, input.monthlyAmount);

  // Each change to the debts or the amount goes through here.
  function change(update: (current: FormState) => FormState) {
    setForm((current) => ({ ...update(current), isUntouched: false }));
  }

  // The first change to a field counts as one use. The event carries the tool key only.
  function countUse() {
    if (isCounted.current) return;
    isCounted.current = true;
    trackCalculatorUsed("debt-payoff");
  }

  function changeRow(id: string, values: Partial<DebtRow>) {
    countUse();
    change((current) => ({
      ...current,
      rows: current.rows.map((row) => (row.id === id ? { ...row, ...values } : row)),
    }));
  }

  function changeMonthlyAmount(text: string) {
    countUse();
    change((current) => ({
      ...current,
      monthlyAmount: { ...current.monthlyAmount, text, isExample: false },
    }));
  }

  function leaveRowField(id: string, field: DebtNumberField) {
    setForm((current) => ({
      ...current,
      rows: current.rows.map((row) =>
        row.id === id ? { ...row, visited: { ...row.visited, [field]: true } } : row,
      ),
    }));
  }

  // The focused button leaves the page with its debt, so the focus moves to the add button.
  function removeRow(id: string) {
    change((current) => ({ ...current, rows: current.rows.filter((row) => row.id !== id) }));
    addButton.current?.focus();
  }

  // The new blank debt takes the focus. Without one, the add button does.
  function clearExample() {
    change(withoutExample);
    if (form.rows.some((row) => !row.isExample)) addButton.current?.focus();
  }

  const { fields, messages } = labels;
  const interestLabel = { "compounds-daily": fields.compoundsDaily, "simple-daily": fields.simpleDaily };
  const isFull = form.rows.length >= MAXIMUM_DEBTS;
  const hasExampleRow = form.rows.some((row) => row.isExample);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
      <section aria-labelledby={`${baseId}-debts`} className="rounded-[2rem] bg-white p-5 sm:p-8">
        <h2 id={`${baseId}-debts`} className="font-display text-2xl font-semibold">
          {fields.debts}
        </h2>
        {hasExampleRow && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {form.isUntouched && <ExampleLabel>{example.label}</ExampleLabel>}
            <TextButton className="-mx-3" onClick={clearExample}>
              {fields.clearExample}
            </TextButton>
          </div>
        )}

        <ul className="mt-4 grid gap-4">
          {form.rows.map((row, index) => {
            const id = `${baseId}-${row.id}`;
            const defaultName = fillText(fields.debt, { number: String(index + 1) });
            const name = row.name.trim() || defaultName;
            const numberField = (field: DebtNumberField, message: string, unit: "$" | "%") => (
              <NumberField
                id={`${id}-${field}`}
                label={fields[field]}
                unit={unit}
                isReadOnly={!isReady}
                value={row[field]}
                error={errorMessage(debtErrors[row.id]?.[field], row.visited[field], message)}
                onChange={(value) => changeRow(row.id, { [field]: value, isExample: false })}
                onLeave={() => leaveRowField(row.id, field)}
              />
            );
            return (
              <li key={row.id}>
                <fieldset className="min-w-0 rounded-3xl bg-mist p-4 sm:p-5">
                  <legend className="sr-only">{name}</legend>
                  {row.isExample && !form.isUntouched && (
                    <div className="mb-3">
                      <ExampleLabel>{example.label}</ExampleLabel>
                    </div>
                  )}
                  <div className="flex items-end gap-3">
                    <div className="min-w-0 flex-1">
                      <label htmlFor={`${id}-name`} className={labelClass}>
                        {fields.name}
                      </label>
                      {/* React focuses a field with autoFocus only when it adds the field to the
                          page. So a new debt takes the focus, and an edited example does not. */}
                      <input
                        id={`${id}-name`}
                        type="text"
                        autoComplete="off"
                        autoFocus={!row.isExample}
                        readOnly={!isReady}
                        placeholder={defaultName}
                        value={row.name}
                        onChange={(event) => changeRow(row.id, { name: event.target.value })}
                        className={`${inputClass} border-ink/55 px-3`}
                      />
                    </div>
                    {form.rows.length > 1 && (
                      <button
                        type="button"
                        aria-label={fillText(fields.removeDebt, { name })}
                        onMouseDown={keepFocus}
                        onClick={() => removeRow(row.id)}
                        className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-xl text-2xl text-muted hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-leaf"
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    )}
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
                    <div className="col-span-2 sm:col-span-1">
                      {numberField("balance", messages.invalidBalance, "$")}
                    </div>
                    {numberField("apr", messages.invalidApr, "%")}
                    {numberField("minimumPayment", messages.invalidMinimumPayment, "$")}
                  </div>
                  {/* Radio buttons, not a list: a list cuts off the long labels on a phone. */}
                  <div role="radiogroup" aria-labelledby={`${id}-interest`} className="mt-4">
                    <p id={`${id}-interest`} className={labelClass}>
                      {fields.interestType}
                    </p>
                    <div className="flex flex-col gap-x-6 sm:flex-row">
                      {INTEREST_TYPES.map((type) => (
                        <label key={type} className="flex min-h-11 cursor-pointer items-center gap-3">
                          <input
                            type="radio"
                            name={`${id}-interest`}
                            checked={row.interestType === type}
                            disabled={!isReady}
                            onChange={() => changeRow(row.id, { interestType: type, isExample: false })}
                            className="size-5 shrink-0 accent-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
                          />
                          {interestLabel[type]}
                        </label>
                      ))}
                    </div>
                  </div>
                </fieldset>
              </li>
            );
          })}
        </ul>

        <div className="mt-4">
          <TextButton
            className="-ml-3"
            ref={addButton}
            isOff={isFull}
            describedBy={`${baseId}-limit`}
            onClick={() => change(withBlankRow)}
          >
            {fields.addDebt}
          </TextButton>
          <div id={`${baseId}-limit`} aria-live="polite" className="text-sm text-muted">
            {isFull && <p className="mt-1">{messages.debtLimit}</p>}
          </div>
        </div>

        <div className="mt-6 border-t border-ink/10 pt-6">
          {form.monthlyAmount.isExample && !form.isUntouched && (
            <div className="mb-3">
              <ExampleLabel>{example.label}</ExampleLabel>
            </div>
          )}
          <NumberField
            id={`${baseId}-monthly-amount`}
            label={fields.monthlyAmount}
            help={fields.monthlyAmountHelp}
            unit="$"
            isReadOnly={!isReady}
            value={form.monthlyAmount.text}
            error={errorMessage(
              monthlyAmountError,
              form.monthlyAmount.isVisited,
              messages.invalidMonthlyAmount,
            )}
            onChange={changeMonthlyAmount}
            onLeave={() =>
              setForm((current) => ({
                ...current,
                monthlyAmount: { ...current.monthlyAmount, isVisited: true },
              }))
            }
          />
        </div>
      </section>
      <DebtPayoffResults
        comparison={comparison}
        includesExample={hasExampleRow || form.monthlyAmount.isExample}
        month={month}
        labels={labels.results}
        messages={messages}
      />
    </div>
  );
}

const labelClass = "block text-sm font-bold";
// 16px text: iOS zooms the page when a smaller field gets the focus.
const inputClass =
  "mt-1 h-12 w-full rounded-xl border bg-white text-base focus:outline-2 focus:outline-leaf";

// A press on a button takes the focus from a field. The field's message can then appear and
// move the button away before the click. So the field keeps the focus until the click moves it.
function keepFocus(event: React.MouseEvent) {
  event.preventDefault();
}

function ExampleLabel({ children }: { children: string }) {
  return <p className="inline-block rounded-2xl bg-warm px-4 py-2 font-bold">{children}</p>;
}

function TextButton({
  ref,
  className = "",
  isOff = false,
  describedBy,
  onClick,
  children,
}: {
  ref?: React.Ref<HTMLButtonElement>;
  className?: string;
  // aria-disabled, not disabled: a disabled button loses the focus.
  isOff?: boolean;
  describedBy?: string;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-disabled={isOff}
      aria-describedby={describedBy}
      onMouseDown={keepFocus}
      onClick={() => !isOff && onClick()}
      className={`min-h-11 cursor-pointer rounded-full px-3 font-bold text-leaf underline underline-offset-4 hover:text-leaf-dark focus-visible:outline-2 focus-visible:outline-leaf aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${className}`}
    >
      {children}
    </button>
  );
}

function NumberField({
  id,
  label,
  help,
  unit,
  isReadOnly,
  value,
  error,
  onChange,
  onLeave,
}: {
  id: string;
  label: string;
  help?: string;
  unit: "$" | "%";
  isReadOnly: boolean;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  onLeave: () => void;
}) {
  const describedBy = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {help && (
        <p id={`${id}-help`} className="text-sm text-muted">
          {help}
        </p>
      )}
      <div className="relative">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1 flex h-12 items-center text-muted ${unit === "$" ? "left-3" : "right-3"}`}
        >
          {unit}
        </span>
        {/* Text, not number: a number field hides a wrong value from the code. */}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          readOnly={isReadOnly}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onLeave}
          className={`${inputClass} tabular-nums ${unit === "$" ? "pr-3 pl-7" : "pr-8 pl-3"} ${error ? "border-2 border-ink" : "border-ink/55"}`}
        />
      </div>
      {/* Always on the page, so a screen reader announces a message that appears. */}
      <div id={`${id}-error`} aria-live="polite" className="text-sm">
        {error && <p className="mt-1">{error}</p>}
      </div>
    </div>
  );
}
