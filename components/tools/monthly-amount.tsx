import { useId } from "react";
import type { PayoffComparison } from "@/lib/debt-payoff";
import { fillText } from "@/lib/fill-text";
import { shortDollars } from "@/lib/money";
import type { DebtPayoffCopy } from "@/lib/tool-pages";
import { HelpNote } from "./help-note";
import { FieldError, NumberInput } from "./number-field";

type Fields = DebtPayoffCopy["labels"]["fields"];

const SLIDER_STEP = 5;

// The one monthly amount for all debts: a field and a slider for the same value. The line
// below splits it into the minimums and the extra.
export function MonthlyAmount({
  value,
  amount,
  error,
  comparison,
  help,
  fields,
  autoFocus,
  onChange,
  onLeave,
}: {
  value: string;
  // The value as a number, or null when the calculator cannot use it.
  amount: number | null;
  error?: string;
  comparison: PayoffComparison | null;
  help: string;
  fields: Fields;
  autoFocus: boolean;
  onChange: (value: string) => void;
  onLeave: () => void;
}) {
  const id = useId();
  // The slider starts at the minimums. The plan pays them anyway.
  const minimums = comparison?.minimumsTotal ?? 0;
  const lowest = Math.max(SLIDER_STEP, Math.ceil(minimums / SLIDER_STEP) * SLIDER_STEP);
  const highest = Math.max(1000, Math.ceil(minimums / 100) * 300);
  return (
    <div className="relative">
      <div className="flex items-center justify-between gap-1">
        <label htmlFor={id} className="font-display text-xl leading-tight font-semibold">
          {fields.monthlyAmount}
        </label>
        <HelpNote button={fields.monthlyAmountHelp.button} note={help} />
      </div>
      <div className="mt-1 flex items-center gap-4">
        <div className="w-32 shrink-0 font-bold">
          <NumberInput
            id={id}
            unit="$"
            value={value}
            hasError={Boolean(error)}
            describedBy={`${id}-error ${id}-split`}
            autoFocus={autoFocus}
            onChange={onChange}
            onLeave={onLeave}
          />
        </div>
        <input
          id={`${id}-slider`}
          type="range"
          aria-label={fields.monthlyAmountSlider}
          aria-valuetext={amount === null ? undefined : shortDollars.format(amount)}
          min={lowest}
          max={highest}
          step={SLIDER_STEP}
          value={amount ?? lowest}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-leaf focus-visible:outline-2 focus-visible:outline-leaf"
        />
      </div>
      <FieldError id={`${id}-error`} message={error} />
      <div id={`${id}-split`} className="mt-1 text-sm">
        {/* Always on the page, so a screen reader announces the message when it appears. */}
        <div aria-live="polite">
          {comparison?.isBelowMinimums && (
            <p>{fillText(fields.belowMinimums, { minimums: shortDollars.format(minimums) })}</p>
          )}
        </div>
        {!error && !comparison?.isBelowMinimums && (
          <p className="text-muted">{comparison ? split(comparison, fields) : fields.monthlyAmountHint}</p>
        )}
      </div>
    </div>
  );
}

function split({ minimumsTotal, extra }: PayoffComparison, fields: Fields) {
  return fillText(extra > 0 ? fields.minimumsAndExtra : fields.minimumsOnly, {
    minimums: shortDollars.format(minimumsTotal),
    extra: shortDollars.format(extra),
  });
}
