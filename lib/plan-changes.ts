import { MAXIMUM_MONTHS } from "./debt-payoff";
import { readMonthlyAmount } from "./debt-payoff-form";
import { MAXIMUM_PLAN_CHANGES, type PlanChange, type PlanChangeType } from "./debt-snowball";
import type { DebtSnowballCopy } from "./tool-pages";

// The plan changes of the debt snowball calculator as the reader edits them. Pure, so it needs
// no browser. The reader adjusts one calendar month at a time: the change that sets its total
// (minimums only or a different amount) and a one-time extra. Each change starts in that month.

// One plan change as typed. The amount is text until the plan maths reads it. Minimums only
// has no amount. A one-time extra has a length of 1 month.
export type DraftChange = {
  id: string;
  type: PlanChangeType;
  startMonth: number;
  length: number;
  amountText: string;
};

// How the reader sets the total of a month: the usual plan, or a change.
export type MonthRuleChoice = "plan" | Exclude<PlanChangeType, "oneTimeExtra">;

type ExampleChange = DebtSnowballCopy["example"]["changes"][number];

export function draftsFromExample(changes: readonly ExampleChange[]): DraftChange[] {
  return changes.map((change, index) => ({
    id: `example-change-${index}`,
    type: change.type,
    startMonth: change.startMonth,
    length: change.type === "oneTimeExtra" ? 1 : change.length,
    amountText: change.type === "minimumsOnly" ? "" : String(change.amount),
  }));
}

// The changes that the plan maths can use. A change with no usable amount changes nothing yet.
export function toPlanChanges(drafts: readonly DraftChange[]): PlanChange[] {
  return drafts.flatMap((draft): PlanChange[] => {
    const { id, type, startMonth, length } = draft;
    if (type === "minimumsOnly") return [{ id, type, startMonth, length }];
    const amount = readMonthlyAmount(draft.amountText);
    if (typeof amount !== "number") return [];
    if (type === "oneTimeExtra") return [{ id, type, startMonth, amount }];
    return [{ id, type, startMonth, length, amount }];
  });
}

export function isFull(drafts: readonly DraftChange[]) {
  return drafts.length >= MAXIMUM_PLAN_CHANGES;
}

// A new change needs a free place in the list and a start month that the plan maths runs.
function canAdd(drafts: readonly DraftChange[], month: number) {
  return !isFull(drafts) && month >= 1 && month <= MAXIMUM_MONTHS;
}

// The changes that start in a month: the one that sets its total, and its one-time extra.
export function changesInMonth(drafts: readonly DraftChange[], month: number) {
  const starts = drafts.filter((draft) => draft.startMonth === month);
  return {
    rule: starts.find((draft) => draft.type !== "oneTimeExtra"),
    extra: starts.find((draft) => draft.type === "oneTimeExtra"),
  };
}

// Sets how a month pays. A new change lasts 1 month. A changed type keeps the change's place
// in the list, so the overlap rules of the plan maths keep their order.
export function setMonthRule(
  drafts: readonly DraftChange[],
  month: number,
  choice: MonthRuleChoice,
  newId: string,
): DraftChange[] {
  const { rule } = changesInMonth(drafts, month);
  if (choice === "plan") return rule ? removeChange(drafts, rule.id) : [...drafts];
  if (rule) return drafts.map((draft) => (draft === rule ? { ...draft, type: choice } : draft));
  if (!canAdd(drafts, month)) return [...drafts];
  return [...drafts, { id: newId, type: choice, startMonth: month, length: 1, amountText: "" }];
}

// Sets the one-time extra of a month. An empty amount removes it.
export function setMonthExtra(
  drafts: readonly DraftChange[],
  month: number,
  amountText: string,
  newId: string,
): DraftChange[] {
  const { extra } = changesInMonth(drafts, month);
  if (amountText.trim() === "") return extra ? removeChange(drafts, extra.id) : [...drafts];
  if (extra) return updateChange(drafts, extra.id, { amountText });
  if (!canAdd(drafts, month)) return [...drafts];
  return [...drafts, { id: newId, type: "oneTimeExtra", startMonth: month, length: 1, amountText }];
}

// Sets the amount or the number of months of a change. The change ends by month 600.
export function updateChange(
  drafts: readonly DraftChange[],
  id: string,
  values: Partial<Pick<DraftChange, "amountText" | "length">>,
): DraftChange[] {
  return drafts.map((draft) => {
    if (draft.id !== id) return draft;
    const length = values.length ?? draft.length;
    return {
      ...draft,
      ...values,
      length: Math.min(Math.max(1, length), MAXIMUM_MONTHS - draft.startMonth + 1),
    };
  });
}

export function removeChange(drafts: readonly DraftChange[], id: string): DraftChange[] {
  return drafts.filter((draft) => draft.id !== id);
}

// Removes the changes with no usable amount, when the reader closes a month.
export function dropUnfinished(drafts: readonly DraftChange[]): DraftChange[] {
  const usable = new Set(toPlanChanges(drafts).map(({ id }) => id));
  return drafts.filter((draft) => usable.has(draft.id));
}
