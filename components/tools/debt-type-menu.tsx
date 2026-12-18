"use client";

import type { InterestType } from "@/lib/debt-payoff";
import { DEBT_TYPES, DEFAULT_DEBT_TYPE, interestTypeOf, type DebtType } from "@/lib/debt-types";
import type { DebtFieldsCopy } from "@/lib/tool-pages";
import { HelpNote } from "./help-note";
import { labelClass } from "./number-field";

// The "Type of debt" menu of one debt, in each calculator with debt fields. The reader picks the
// type that they know, and the type sets the interest type of the plan. A line below the menu
// says how the plan adds interest. The type stays in the browser, as the other fields do.

export function DebtTypeMenu({
  debtType = DEFAULT_DEBT_TYPE,
  isFirst,
  id,
  onChange,
  fields,
}: {
  // A new debt has no type: the menu then shows the default type.
  debtType?: DebtType;
  // The help note shows next to the first debt's menu only.
  isFirst: boolean;
  // The start of each element id in this debt.
  id: string;
  onChange: (values: { debtType: DebtType; interestType: InterestType }) => void;
  fields: DebtFieldsCopy;
}) {
  const interestNote =
    interestTypeOf(debtType) === "compounds-daily"
      ? fields.interestNotes.compoundsDaily
      : fields.interestNotes.simpleDaily;

  return (
    // The help note opens below this box.
    <div className="relative mt-2">
      <label htmlFor={`${id}-type`} className={labelClass}>
        {fields.interestType}
      </label>
      <div className="mt-1 flex items-center gap-1">
        <select
          id={`${id}-type`}
          value={debtType}
          aria-describedby={`${id}-type-note`}
          onChange={(event) => {
            const type = DEBT_TYPES.find((key) => key === event.target.value);
            if (type) onChange({ debtType: type, interestType: interestTypeOf(type) });
          }}
          // 16px text: iOS zooms the page when a smaller field gets the focus.
          className="h-12 min-w-0 flex-1 cursor-pointer rounded-xl border border-ink/55 bg-white px-3 text-base focus:outline-2 focus:outline-leaf"
        >
          {DEBT_TYPES.map((type) => (
            <option key={type} value={type}>
              {fields.debtTypes[type]}
            </option>
          ))}
        </select>
        {/* Once is enough. */}
        {isFirst && <HelpNote {...fields.interestHelp} />}
      </div>
      <p id={`${id}-type-note`} className="mt-1 text-xs text-muted">
        {interestNote}
      </p>
    </div>
  );
}
