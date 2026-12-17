import { useId } from "react";
import type { DebtPayoffCopy } from "@/lib/tool-pages";
import { dollars, Fact } from "./fact";

// The example debts as text, with the button that opens the form. The example has no fields,
// so example numbers never mix with the reader's numbers.
export function DebtPayoffExample({
  example,
  fields,
  hasOpenedForm,
  onOpenForm,
}: {
  example: DebtPayoffCopy["example"];
  fields: DebtPayoffCopy["labels"]["fields"];
  hasOpenedForm: boolean;
  onOpenForm: () => void;
}) {
  const headingId = useId();
  const interestLabel = { "compounds-daily": fields.compoundsDaily, "simple-daily": fields.simpleDaily };
  return (
    <section aria-labelledby={headingId} className="rounded-[2rem] bg-white p-5 sm:p-8">
      <h2 id={headingId} className="font-display text-2xl font-semibold">
        {example.label}
      </h2>
      {/* Above the debts, so a phone shows it without a scroll past them. It takes the focus
          when the reader comes back from the form, and not when the page opens. */}
      <button
        type="button"
        autoFocus={hasOpenedForm}
        onClick={onOpenForm}
        className="mt-4 min-h-12 w-full cursor-pointer rounded-full bg-leaf px-6 py-3 font-bold text-white transition-colors hover:bg-leaf-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf sm:w-auto"
      >
        {hasOpenedForm ? fields.returnToOwnDebts : fields.enterOwnDebts}
      </button>
      <ul className="mt-6 grid gap-4">
        {example.debts.map((debt, index) => (
          <li key={index} className="rounded-3xl bg-mist p-4 sm:p-5">
            <h3 className="font-display text-xl font-semibold wrap-anywhere">{debt.name}</h3>
            <dl className="mt-2 grid gap-1">
              <Fact label={fields.balance} value={dollars.format(debt.balance)} />
              <Fact label={fields.apr} value={`${debt.apr}%`} />
              <Fact label={fields.minimumPayment} value={dollars.format(debt.minimumPayment)} />
              <Fact label={fields.interestType} value={interestLabel[debt.interestType]} />
            </dl>
          </li>
        ))}
      </ul>
      <dl className="mt-6 border-t border-ink/10 pt-6">
        <Fact label={fields.monthlyAmount} value={dollars.format(example.monthlyAmount)} />
      </dl>
    </section>
  );
}
