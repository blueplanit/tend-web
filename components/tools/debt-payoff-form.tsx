"use client";

import { useId, useRef, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { INTEREST_TYPES } from "@/lib/debt-payoff";
import {
  MAXIMUM_DEBTS,
  type DebtErrors,
  type DebtNumberField,
  type TypedDebt,
  type ValueError,
} from "@/lib/debt-payoff-form";
import { fillText } from "@/lib/fill-text";
import type { DebtType } from "@/lib/debt-types";
import type { DebtFieldsCopy, DebtFormLabels, InterestChoiceCopy } from "@/lib/tool-pages";
import { HelpNote } from "./help-note";
import { FieldError, keepFocus, labelClass, NumberInput } from "./number-field";

// The fields for the reader's own debts, in each calculator that has them. The calculator holds their state, so it stays while
// the reader looks at the example.
// The fields are in no <form>: GA4 enhanced measurement tracks each <form>.

type DebtRow = TypedDebt & {
  // The number fields that the reader has left. An unfinished value shows its message only then.
  visited: Partial<Record<DebtNumberField, boolean>>;
  // The name when the reader last left its field.
  settledName: string;
  // The type of debt, in a calculator that has a "Type of debt" menu. It sets interestType.
  // A new debt has none: the menu then shows the default type, which compounds daily too.
  debtType?: DebtType;
};

// The monthly amount as typed.
export type TypedAmount = { text: string; isVisited: boolean };

export type FormState = {
  rows: DebtRow[];
  monthlyAmount: TypedAmount;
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
    settledName: "",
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
export function errorMessage(
  error: ValueError | undefined,
  isVisited: boolean | undefined,
  message: string,
) {
  return error === "invalid" || (error === "incomplete" && isVisited) ? message : undefined;
}

// The name of a debt until the reader gives it one, such as "Debt 2".
function defaultName(index: number, fields: DebtFieldsCopy) {
  return fillText(fields.debt, { number: String(index + 1) });
}

// The name of each debt, by debt id.
export function debtNames({ rows }: FormState, fields: DebtFieldsCopy) {
  return new Map(rows.map((row, index) => [row.id, row.name.trim() || defaultName(index, fields)]));
}

// The names of the debts with an error. They follow the fields that the reader has left, so a
// screen reader does not announce a name at each key.
export function settledNames(
  { rows }: FormState,
  fields: DebtFieldsCopy,
  debtErrors: Record<string, DebtErrors>,
) {
  return rows.flatMap((row, index) =>
    debtErrors[row.id] ? [row.settledName.trim() || defaultName(index, fields)] : [],
  );
}

// What a calculator's own interest field gets for one debt.
export type InterestFieldProps = {
  row: DebtRow;
  index: number;
  // The start of each element id in this debt.
  id: string;
  change: (values: Partial<DebtRow>) => void;
};

// How the reader sets the interest type of each debt. With no interestField, two choices with
// their own labels. A calculator can put its own field in their place, such as a menu.
type InterestFieldSlot =
  | { labels: DebtFormLabels & { fields: InterestChoiceCopy }; interestField?: undefined }
  | { labels: DebtFormLabels; interestField: (props: InterestFieldProps) => ReactNode };

export function DebtPayoffForm({
  form,
  setForm,
  debtErrors,
  onFieldChange,
  onSeeExample,
  ...slot
}: {
  form: FormState;
  setForm: Dispatch<SetStateAction<FormState>>;
  debtErrors: Record<string, DebtErrors>;
  // Runs on each change to a field. A button press alone does not run it.
  onFieldChange: () => void;
  onSeeExample: () => void;
} & InterestFieldSlot) {
  const { fields, messages } = slot.labels;
  const addButton = useRef<HTMLButtonElement>(null);
  const baseId = useId();

  function changeRow(id: string, values: Partial<DebtRow>) {
    onFieldChange();
    setForm((current) => ({
      ...current,
      rows: current.rows.map((row) => (row.id === id ? { ...row, ...values } : row)),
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

  function leaveName(id: string) {
    setForm((current) => ({
      ...current,
      rows: current.rows.map((row) => (row.id === id ? { ...row, settledName: row.name } : row)),
    }));
  }

  // The focused button leaves the page with its debt, so the focus moves to the add button.
  function removeRow(id: string) {
    setForm((current) => ({ ...current, rows: current.rows.filter((row) => row.id !== id) }));
    addButton.current?.focus();
  }

  const names = debtNames(form, fields);
  const isFull = form.rows.length >= MAXIMUM_DEBTS;
  const numberFields = [
    { field: "balance", unit: "$", message: messages.invalidBalance },
    { field: "apr", unit: "%", message: messages.invalidApr },
    { field: "minimumPayment", unit: "$", message: messages.invalidMinimumPayment },
  ] as const;

  return (
    <section aria-labelledby={`${baseId}-debts`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 id={`${baseId}-debts`} className="font-display text-xl font-semibold">
          {fields.debts}
        </h2>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={onSeeExample}
          className="-mx-3 min-h-11 cursor-pointer rounded-full px-3 font-bold text-leaf underline underline-offset-4 hover:text-leaf-dark focus-visible:outline-2 focus-visible:outline-leaf"
        >
          {fields.seeExample}
        </button>
      </div>

      <ul className="mt-3 grid grid-cols-1 gap-4">
        {form.rows.map((row, index) => {
          const id = `${baseId}-${row.id}`;
          const name = names.get(row.id) ?? "";
          return (
            <li key={row.id}>
              <fieldset className="min-w-0 rounded-3xl bg-mist p-3.5">
                <legend className="sr-only">{name}</legend>
                <div className="flex items-center gap-1">
                  <input
                    id={`${id}-name`}
                    type="text"
                    aria-label={fields.name}
                    autoComplete="off"
                    autoFocus={row.id === form.focusRowId}
                    placeholder={defaultName(index, fields)}
                    value={row.name}
                    onChange={(event) => changeRow(row.id, { name: event.target.value })}
                    onBlur={() => leaveName(row.id)}
                    className="h-11 min-w-0 flex-1 rounded-lg text-lg font-bold placeholder:text-ink focus:bg-white focus:placeholder:text-muted focus:px-2 focus:outline-2 focus:outline-leaf"
                  />
                  {form.rows.length > 1 && (
                    <button
                      type="button"
                      aria-label={fillText(fields.removeDebt, { name })}
                      onMouseDown={keepFocus}
                      onClick={() => removeRow(row.id)}
                      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-2xl text-muted hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-leaf"
                    >
                      <span aria-hidden="true">×</span>
                    </button>
                  )}
                </div>
                {/* One row of three fields. On the narrowest phones, the balance has its own row. */}
                <div className="mt-2 grid grid-cols-2 gap-2 min-[23.5rem]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)]">
                  {numberFields.map(({ field, unit, message }) => (
                    <div key={field} className={field === "balance" ? "max-[23.5rem]:col-span-2" : ""}>
                      <label htmlFor={`${id}-${field}`} className={labelClass}>
                        {fields[field]}
                      </label>
                      <div className="mt-1">
                        <NumberInput
                          id={`${id}-${field}`}
                          unit={unit}
                          value={row[field]}
                          hasError={Boolean(
                            errorMessage(debtErrors[row.id]?.[field], row.visited[field], message),
                          )}
                          describedBy={`${id}-${field}-error`}
                          onChange={(value) => changeRow(row.id, { [field]: value })}
                          onLeave={() => leaveRowField(row.id, field)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {/* Below the row, because one field is too narrow for a message. */}
                {numberFields.map(({ field, message }) => (
                  <FieldError
                    key={field}
                    id={`${id}-${field}-error`}
                    message={errorMessage(debtErrors[row.id]?.[field], row.visited[field], message)}
                  />
                ))}
                {slot.interestField ? (
                  slot.interestField({ row, index, id, change: (values) => changeRow(row.id, values) })
                ) : (
                  <div className="relative mt-2 flex items-center justify-between gap-1">
                    <div role="radiogroup" aria-label={fields.interestType} className="flex flex-wrap gap-x-5">
                      {INTEREST_TYPES.map((type) => (
                        <label key={type} className="flex min-h-11 cursor-pointer items-center gap-2">
                          <input
                            type="radio"
                            name={`${id}-interest`}
                            checked={row.interestType === type}
                            onChange={() => changeRow(row.id, { interestType: type })}
                            className="size-5 shrink-0 accent-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
                          />
                          {type === "compounds-daily" ? slot.labels.fields.compoundsDaily : slot.labels.fields.simpleDaily}
                        </label>
                      ))}
                    </div>
                    {/* Once is enough. */}
                    {index === 0 && <HelpNote {...fields.interestHelp} />}
                  </div>
                )}
              </fieldset>
            </li>
          );
        })}
      </ul>

      {/* aria-disabled, not disabled: a disabled button loses the focus. */}
      <button
        ref={addButton}
        type="button"
        aria-disabled={isFull}
        aria-describedby={`${baseId}-limit`}
        onMouseDown={keepFocus}
        onClick={() => !isFull && setForm(withBlankRow)}
        className="mt-4 min-h-12 w-full cursor-pointer rounded-full border-2 border-dashed border-ink/55 px-6 font-bold text-leaf hover:border-leaf hover:text-leaf-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
      >
        {fields.addDebt}
      </button>
      <div id={`${baseId}-limit`} aria-live="polite" className="text-sm text-muted">
        {isFull && <p className="mt-2">{messages.debtLimit}</p>}
      </div>
      <p className="mt-4 text-sm text-muted">{fields.privacyNote}</p>
    </section>
  );
}
