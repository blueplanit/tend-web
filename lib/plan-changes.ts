import { MAXIMUM_MONTHS } from "./debt-payoff";
import { readMonthlyAmount } from "./debt-payoff-form";
import { MAXIMUM_PLAN_CHANGES, type PlanChange, type PlanChangeType } from "./debt-snowball";
import type { DebtSnowballCopy } from "./tool-pages";

// The plan changes of the debt snowball calculator as the reader edits them. Pure, so it needs
// no browser. The reader adjusts one calendar month at a time: the change in effect that sets
// its total (minimums only or a different amount) and a one-time extra. The month can be inside
// a change that starts in an earlier month. The reader can also edit one change from its chip.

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

// The last month of a change.
function lastMonth(draft: DraftChange) {
  return draft.startMonth + draft.length - 1;
}

function setsTotal(draft: DraftChange) {
  return draft.type !== "oneTimeExtra";
}

// The change in effect in a month: of the changes that set the total and cover the month, the
// one with the later start month. On the same start month, the change added later. These are
// the overlap rules of the plan maths (monthTotal).
function ruleInMonth(drafts: readonly DraftChange[], month: number) {
  let rule: DraftChange | undefined;
  for (const draft of drafts) {
    if (!setsTotal(draft) || month < draft.startMonth || month > lastMonth(draft)) continue;
    if (!rule || draft.startMonth >= rule.startMonth) rule = draft;
  }
  return rule;
}

// The changes of a month: the change in effect that sets its total, and its one-time extra.
export function changesInMonth(drafts: readonly DraftChange[], month: number) {
  return {
    rule: ruleInMonth(drafts, month),
    extra: drafts.find((draft) => draft.type === "oneTimeExtra" && draft.startMonth === month),
  };
}

// The number of months of a change from a month inside it to its end.
export function monthsFrom(draft: DraftChange, month: number) {
  return lastMonth(draft) - month + 1;
}

// Sets how many months the change in effect lasts from a month inside it.
export function setMonthLength(drafts: readonly DraftChange[], month: number, length: number): DraftChange[] {
  return setSheetLength(drafts, { month }, length);
}

// Takes the months from `first` to `last` out of each change that sets the total. A change
// inside them goes. A change that covers them on both sides splits in two: the second part has
// a new id, and it comes right after the first in the list, so it keeps the place of the first.
function withoutMonths(drafts: readonly DraftChange[], first: number, last: number, newId: string) {
  let splits = 0;
  return drafts.flatMap((draft): DraftChange[] => {
    if (!setsTotal(draft) || draft.startMonth > last || lastMonth(draft) < first) return [draft];
    const parts: DraftChange[] = [];
    if (draft.startMonth < first) parts.push({ ...draft, length: first - draft.startMonth });
    if (lastMonth(draft) > last) {
      const id = draft.startMonth < first ? (splits++ === 0 ? newId : `${newId}-${splits}`) : draft.id;
      parts.push({ ...draft, id, startMonth: last + 1, length: lastMonth(draft) - last });
    }
    return parts;
  });
}

// Sets how a month pays.
// - The usual plan: from a change's start month, for each month of the change. From a month
//   inside a change, for that month only. Each change that covers these months is shortened,
//   split or removed.
// - Another rule from a change's start month: the change gets the new type, and it keeps its
//   place in the list and its length.
// - Another rule from any other month: a new change of 1 month. It starts later than the change
//   that it is inside, so it wins in its month by the overlap rules of the plan maths.
// The list holds up to 10 changes. A choice that needs more changes nothing.
export function setMonthRule(
  drafts: readonly DraftChange[],
  month: number,
  choice: MonthRuleChoice,
  newId: string,
): DraftChange[] {
  const { rule } = changesInMonth(drafts, month);
  if (choice === "plan") {
    if (!rule) return [...drafts];
    const last = rule.startMonth === month ? lastMonth(rule) : month;
    const changed = withoutMonths(drafts, month, last, newId);
    return changed.length > MAXIMUM_PLAN_CHANGES ? [...drafts] : changed;
  }
  if (rule?.type === choice) return [...drafts];
  if (rule?.startMonth === month) return drafts.map((draft) => (draft === rule ? { ...draft, type: choice } : draft));
  if (!canAdd(drafts, month)) return [...drafts];
  return [...drafts, { id: newId, type: choice, startMonth: month, length: 1, amountText: "" }];
}

// Whether a month can take a rule. It cannot when the list of changes would be too long.
export function canSetMonthRule(drafts: readonly DraftChange[], month: number, choice: MonthRuleChoice) {
  const changed = setMonthRule(drafts, month, choice, "check");
  return (changesInMonth(changed, month).rule?.type ?? "plan") === choice;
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

// What a sheet edits. A tap on a calendar month edits that month: the change in effect and its
// first one-time extra. A tap on a chip edits that one change, also where a later change is in
// effect. A chip's sheet shows the change's start month.
export type SheetTarget = { month: number; changeId?: string };

// The changes that a sheet shows. `edits` says what the sheet edits: the month, the rule of one
// change, or one one-time extra. When the chip's change is gone, the sheet edits its month.
export function sheetChanges(
  drafts: readonly DraftChange[],
  target: SheetTarget,
): { edits: "month" | "rule" | "extra"; rule: DraftChange | undefined; extra: DraftChange | undefined } {
  const change = target.changeId === undefined ? undefined : drafts.find(({ id }) => id === target.changeId);
  if (!change) return { edits: "month", ...changesInMonth(drafts, target.month) };
  return setsTotal(change)
    ? { edits: "rule", rule: change, extra: undefined }
    : { edits: "extra", rule: undefined, extra: change };
}

// Sets how the sheet's month pays (see setMonthRule). For a chip's change, the change gets the
// new type and keeps its place and length. The usual plan removes the change.
export function setSheetRule(
  drafts: readonly DraftChange[],
  target: SheetTarget,
  choice: MonthRuleChoice,
  newId: string,
): DraftChange[] {
  const { edits, rule } = sheetChanges(drafts, target);
  if (edits !== "rule" || !rule) return setMonthRule(drafts, target.month, choice, newId);
  if (choice === "plan") return removeChange(drafts, rule.id);
  return drafts.map((draft) => (draft.id === rule.id ? { ...draft, type: choice } : draft));
}

// Whether the sheet can take a rule. A chip's change can always take one, as it adds no change.
export function canSetSheetRule(drafts: readonly DraftChange[], target: SheetTarget, choice: MonthRuleChoice) {
  return sheetChanges(drafts, target).edits === "rule" || canSetMonthRule(drafts, target.month, choice);
}

// Sets how many months the sheet's change lasts from the sheet's month.
export function setSheetLength(drafts: readonly DraftChange[], target: SheetTarget, length: number): DraftChange[] {
  const { rule } = sheetChanges(drafts, target);
  if (!rule) return [...drafts];
  return updateChange(drafts, rule.id, { length: target.month - rule.startMonth + Math.max(1, length) });
}

// Sets the sheet's one-time extra (see setMonthExtra). A chip's extra keeps an empty amount, so
// the reader can type a new one. It goes when the sheet closes (dropUnfinished).
export function setSheetExtra(
  drafts: readonly DraftChange[],
  target: SheetTarget,
  amountText: string,
  newId: string,
): DraftChange[] {
  const { edits, extra } = sheetChanges(drafts, target);
  if (edits !== "extra" || !extra) return setMonthExtra(drafts, target.month, amountText, newId);
  return updateChange(drafts, extra.id, { amountText });
}

// Removes the changes with no usable amount, when the reader closes a month.
export function dropUnfinished(drafts: readonly DraftChange[]): DraftChange[] {
  const usable = new Set(toPlanChanges(drafts).map(({ id }) => id));
  return drafts.filter((draft) => usable.has(draft.id));
}
