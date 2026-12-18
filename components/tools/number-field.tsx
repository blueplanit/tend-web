// The fields of a calculator that take a number.

export const labelClass = "block text-sm font-bold";

// 16px text: iOS zooms the page when a smaller field gets the focus.
const inputClass =
  "h-12 w-full rounded-xl border bg-white text-base tabular-nums focus:outline-2 focus:outline-leaf";

// A press on a button takes the focus from a field. The field's message can then appear and
// move the button away before the click. So the field keeps the focus until the click moves it.
export function keepFocus(event: React.MouseEvent) {
  event.preventDefault();
}

// The message of a field. Always on the page, so a screen reader announces it when it appears.
export function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <div id={id} aria-live="polite" className="text-sm">
      {message && <p className="mt-1">{message}</p>}
    </div>
  );
}

export function NumberInput({
  ref,
  id,
  unit,
  value,
  hasError,
  describedBy,
  autoFocus,
  disabled,
  onChange,
  onLeave,
}: {
  ref?: React.Ref<HTMLInputElement>;
  id: string;
  unit: "$" | "%";
  value: string;
  hasError: boolean;
  describedBy: string;
  autoFocus?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
  onLeave: () => void;
}) {
  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 flex items-center text-muted ${unit === "$" ? "left-3" : "right-3"}`}
      >
        {unit}
      </span>
      {/* Text, not number: a number field hides a wrong value from the code. */}
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        autoFocus={autoFocus}
        value={value}
        disabled={disabled}
        aria-invalid={hasError ? true : undefined}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onLeave}
        className={`${inputClass} ${unit === "$" ? "pr-1.5 pl-6.5" : "pr-7 pl-3"} ${hasError ? "border-2 border-ink" : "border-ink/55"} disabled:cursor-not-allowed disabled:opacity-60`}
      />
    </div>
  );
}
