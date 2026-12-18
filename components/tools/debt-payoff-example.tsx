import { useId } from "react";
import { fillText } from "@/lib/fill-text";
import { shortDollars } from "@/lib/money";
import type { DebtFieldsCopy, DebtPayoffCopy } from "@/lib/tool-pages";

// The example debts as text, with the button that opens the form. They have no fields, so
// example debts never mix with the reader's debts.
export function DebtPayoffExample({
  example,
  fields,
  hasOpenedForm,
  onOpenForm,
}: {
  // The example of any calculator with debt fields.
  example: Pick<DebtPayoffCopy["example"], "label" | "debts">;
  fields: DebtFieldsCopy;
  hasOpenedForm: boolean;
  onOpenForm: () => void;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="font-display text-xl font-semibold">
        {example.label}
      </h2>
      <ul className="mt-2">
        {example.debts.map((debt, index) => (
          <li key={index} className="flex justify-between gap-3 border-b border-ink/10 py-3">
            <div className="min-w-0">
              <p className="font-bold wrap-anywhere">{debt.name}</p>
              <p className="text-sm text-muted">
                {fillText(fields.exampleDebt, {
                  apr: `${debt.apr}%`,
                  minimum: shortDollars.format(debt.minimumPayment),
                })}
              </p>
            </div>
            <p className="font-bold tabular-nums">{shortDollars.format(debt.balance)}</p>
          </li>
        ))}
      </ul>
      {/* It takes the focus when the reader comes back from the form, not when the page opens. */}
      <button
        type="button"
        autoFocus={hasOpenedForm}
        onClick={onOpenForm}
        className="mt-5 min-h-12 w-full cursor-pointer rounded-full bg-leaf px-6 py-3 font-bold text-white transition-colors hover:bg-leaf-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
      >
        {hasOpenedForm ? fields.returnToOwnDebts : fields.enterOwnDebts}
      </button>
      <p className="mt-3 text-center text-sm text-muted">{fields.privacyNote}</p>
    </section>
  );
}
