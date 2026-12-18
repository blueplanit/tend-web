import { useId, useRef, useState } from "react";
import type { PayoffComparison } from "@/lib/debt-payoff";
import { fillText } from "@/lib/fill-text";
import { shortDollars } from "@/lib/money";
import type { DebtFieldsCopy } from "@/lib/tool-pages";
import { HelpNote } from "./help-note";
import { FieldError, NumberInput } from "./number-field";
import { useEarlyEdit } from "./use-early-edit";

type Fields = DebtFieldsCopy;

// The minimums of a plan, and how its first month splits the amount. Each calculator's plan has them.
type MinimumsSplit = Pick<PayoffComparison, "minimumsTotal" | "isBelowMinimums" | "firstMonth">;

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
  comparison: MinimumsSplit | null;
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
  // The slider reaches the amount, or it would show a lower one and then set it. The range
  // keeps its length while the reader moves the slider. A typed amount sets a new length.
  const [keptHighest, setKeptHighest] = useState(0);
  const highest = Math.max(
    1000,
    Math.ceil(minimums / 100) * 300,
    Math.ceil((amount ?? 0) / 100) * 100,
    keptHighest,
  );
  // The step of the slider that is closest to the amount.
  const sliderValue =
    amount === null
      ? lowest
      : Math.max(lowest, lowest + Math.round((amount - lowest) / SLIDER_STEP) * SLIDER_STEP);

  const field = useRef<HTMLInputElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  useEarlyEdit(() => {
    if (!field.current || !slider.current) return;
    if (field.current.value !== value) onChange(field.current.value);
    else if (slider.current.value !== String(sliderValue)) onChange(slider.current.value);
  });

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
            ref={field}
            id={id}
            unit="$"
            value={value}
            hasError={Boolean(error)}
            describedBy={`${id}-error ${id}-split`}
            autoFocus={autoFocus}
            onChange={(text) => {
              setKeptHighest(0);
              onChange(text);
            }}
            onLeave={onLeave}
          />
        </div>
        <input
          ref={slider}
          id={`${id}-slider`}
          type="range"
          aria-label={fields.monthlyAmountSlider}
          aria-valuetext={amount === null ? undefined : shortDollars.format(amount)}
          min={lowest}
          max={highest}
          step={SLIDER_STEP}
          value={sliderValue}
          onChange={(event) => {
            setKeptHighest(highest);
            onChange(event.target.value);
          }}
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

function split({ firstMonth: { minimums, extra } }: MinimumsSplit, fields: Fields) {
  return fillText(extra > 0 ? fields.minimumsAndExtra : fields.minimumsOnly, {
    minimums: shortDollars.format(minimums),
    extra: shortDollars.format(extra),
  });
}
