"use client";

import { useId, useRef, type Dispatch, type SetStateAction } from "react";
import { INTEREST_TYPES } from "@/lib/debt-payoff";
import {
  MAXIMUM_DEBTS,
  type DebtNumberField,
  type FormReading,
  type TypedDebt,
  type ValueError,
} from "@/lib/debt-payoff-form";
import { fillText } from "@/lib/fill-text";
import type { DebtPayoffCopy } from "@/lib/tool-pages";

// The fields for the reader's own debts and monthly amount. The calculator holds their state,
// so it stays while the reader looks at the example.
// The fields are in no <form>: GA4 enhanced measurement tracks each <form>.

type DebtRow = TypedDebt & {
  // The number fields that the reader has left. An unfinished value shows its message only then.
  visited: Partial<Record<DebtNumberField, boolean>>;
};

export type FormState = {
  rows: DebtRow[];
  monthlyAmount: { text: string; isVisited: boolean };
  nextRowNumber: number;
  // The debt whose name takes the focus when React adds it to the page.
  focusRowId: string;
};

function withBlankRow(form: FormState): FormState {
  const id = `debt-${form.nextRowNumber}`;
  const row: DebtRow = {
    id,
    name: "",
    balance: "",
    apr: "",
    minimumPayment: "",
    interestType: "compounds-daily",
    visited: {},
  };
  return { ...form, rows: [...form.rows, row], nextRowNumber: form.nextRowNumber + 1, focusRowId: id };
}

// One blank debt and no monthly amount.
export const BLANK_FORM = withBlankRow({
  rows: [],
  monthlyAmount: { text: "", isVisited: false },
  nextRowNumber: 0,
  focusRowId: "",
});

// An invalid value shows its message at once. An unfinished one waits until the reader leaves.
function errorMessage(error: ValueError | undefined, isVisited: boolean | undefined, message: string) {
  return error === "invalid" || (error === "incomplete" && isVisited) ? message : undefined;
}

export function DebtPayoffForm({
  form,
  setForm,
  reading: { debtErrors, monthlyAmountError },
  labels: { fields, messages },
  onFieldChange,
  onSeeExample,
}: {
  form: FormState;
  setForm: Dispatch<SetStateAction<FormState>>;
  reading: FormReading;
  labels: DebtPayoffCopy["labels"];
  // Runs on each change to a field. A button press alone does not run it.
  onFieldChange: () => void;
  onSeeExample: () => void;
}) {
  const addButton = useRef<HTMLButtonElement>(null);
  const baseId = useId();

  function changeRow(id: string, values: Partial<DebtRow>) {
    onFieldChange();
    setForm((current) => ({
      ...current,
      rows: current.rows.map((row) => (row.id === id ? { ...row, ...values } : row)),
    }));
  }

  function changeMonthlyAmount(text: string) {
    onFieldChange();
    setForm((current) => ({ ...current, monthlyAmount: { ...current.monthlyAmount, text } }));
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
    setForm((current) => ({ ...current, rows: current.rows.filter((row) => row.id !== id) }));
    addButton.current?.focus();
  }

  const interestLabel = { "compounds-daily": fields.compoundsDaily, "simple-daily": fields.simpleDaily };
  const isFull = form.rows.length >= MAXIMUM_DEBTS;

  return (
    <section aria-labelledby={`${baseId}-debts`} className="rounded-[2rem] bg-white p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 id={`${baseId}-debts`} className="font-display text-2xl font-semibold">
          {fields.debts}
        </h2>
        <TextButton className="-mx-3" onClick={onSeeExample}>
          {fields.seeExample}
        </TextButton>
      </div>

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
              value={row[field]}
              error={errorMessage(debtErrors[row.id]?.[field], row.visited[field], message)}
              onChange={(value) => changeRow(row.id, { [field]: value })}
              onLeave={() => leaveRowField(row.id, field)}
            />
          );
          return (
            <li key={row.id}>
              <fieldset className="min-w-0 rounded-3xl bg-mist p-4 sm:p-5">
                <legend className="sr-only">{name}</legend>
                <div className="flex items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`${id}-name`} className={labelClass}>
                      {fields.name}
                    </label>
                    <input
                      id={`${id}-name`}
                      type="text"
                      autoComplete="off"
                      autoFocus={row.id === form.focusRowId}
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
                          onChange={() => changeRow(row.id, { interestType: type })}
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
          onClick={() => setForm(withBlankRow)}
        >
          {fields.addDebt}
        </TextButton>
        <div id={`${baseId}-limit`} aria-live="polite" className="text-sm text-muted">
          {isFull && <p className="mt-1">{messages.debtLimit}</p>}
        </div>
      </div>

      <div className="mt-6 border-t border-ink/10 pt-6">
        <NumberField
          id={`${baseId}-monthly-amount`}
          label={fields.monthlyAmount}
          help={fields.monthlyAmountHelp}
          unit="$"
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
  value,
  error,
  onChange,
  onLeave,
}: {
  id: string;
  label: string;
  help?: string;
  unit: "$" | "%";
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
