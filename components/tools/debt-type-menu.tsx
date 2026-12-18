"use client";

import { DEBT_TYPES, DEFAULT_DEBT_TYPE, interestTypeOf } from "@/lib/debt-types";
import type { DebtSnowballCopy } from "@/lib/tool-pages";
import type { InterestFieldProps } from "./debt-payoff-form";
import { HelpNote } from "./help-note";
import { labelClass } from "./number-field";

// The "Type of debt" menu of one debt, in the debt snowball calculator. The reader picks the type
// that they know, and the type sets the interest type of the plan. A line below the menu says
// how the plan adds interest. The type stays in the browser, as the other fields do.

type Fields = DebtSnowballCopy["labels"]["fields"];

export function DebtTypeMenu({ row, index, id, change, fields }: InterestFieldProps & { fields: Fields }) {
  const debtType = row.debtType ?? DEFAULT_DEBT_TYPE;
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
            if (type) change({ debtType: type, interestType: interestTypeOf(type) });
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
        {index === 0 && <HelpNote {...fields.interestHelp} />}
      </div>
      <p id={`${id}-type-note`} className="mt-1 text-xs text-muted">
        {interestNote}
      </p>
    </div>
  );
}
