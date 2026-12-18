import { MAXIMUM_MONTHS } from "./debt-payoff";
import { readMonthlyAmount } from "./debt-payoff-form";
import {
  changeInEffect,
  covers,
  lastMonthOf,
  MAXIMUM_PLAN_CHANGES,
  setsTotal,
  type PlanChange,
  type PlanChangeType,
} from "./debt-snowball";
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

// The changes of a month: the change in effect that sets its total, by the precedence rule of
// the plan maths (changeInEffect), and its one-time extra.
export function changesInMonth(drafts: readonly DraftChange[], month: number) {
  return {
    rule: changeInEffect(drafts, month),
    extra: drafts.find((draft) => !setsTotal(draft) && covers(draft, month)),
  };
}

// The number of months of a change from a month inside it to its end.
export function monthsFrom(draft: DraftChange, month: number) {
  return lastMonthOf(draft) - month + 1;
}

// Sets how many months the change in effect lasts from a month inside it.
export function setMonthLength(drafts: readonly DraftChange[], month: number, length: number): DraftChange[] {
  return setSheetLength(drafts, { month }, length);
}

// A part of a change after an edit, with the start month and the place in the list of the change
// that it comes from.
type Part = { draft: DraftChange; parentStart: number; parentIndex: number };

function asParts(drafts: readonly DraftChange[], edit: (draft: DraftChange) => DraftChange[]): Part[] {
  return drafts.flatMap((draft, index) =>
    edit(draft).map((part) => ({ draft: part, parentStart: draft.startMonth, parentIndex: index })),
  );
}

// The parts as a list. A part of a split change keeps the precedence of the change that it
// comes from, so each month keeps its change in effect. Precedence goes by the start month,
// then by the place in the list. So, of the changes with the same start month, each part goes
// to the place that its parent's precedence gives it. The other changes keep their places.
function inPrecedenceOrder(parts: readonly Part[]): DraftChange[] {
  const slotsByStart = new Map<number, number[]>();
  parts.forEach(({ draft }, slot) => {
    if (setsTotal(draft)) slotsByStart.set(draft.startMonth, [...(slotsByStart.get(draft.startMonth) ?? []), slot]);
  });
  const list = parts.map(({ draft }) => draft);
  for (const slots of slotsByStart.values()) {
    const ranked = slots
      .map((slot) => parts[slot])
      .sort((a, b) => a.parentStart - b.parentStart || a.parentIndex - b.parentIndex);
    slots.forEach((slot, index) => (list[slot] = ranked[index].draft));
  }
  return list;
}

// The months from `first` to `last` of a change, as a change with the id `id`.
function monthsOf(draft: DraftChange, first: number, last: number, id: string): DraftChange {
  return { ...draft, id, startMonth: first, length: last - first + 1 };
}

// The ids of the second parts of split changes, in turn: `newId`, then `newId-2`, `newId-3` and
// so on. The first part of a split change keeps its id.
function splitIds(newId: string) {
  let splits = 0;
  return () => (splits++ === 0 ? newId : `${newId}-${splits}`);
}

// Takes the months from `first` to `last` out of each change that sets the total. A change
// inside them goes. A change that covers them on both sides splits in two: the second part has
// a new id (splitIds), and it comes right after the first in the list. Each part keeps the
// precedence of its change (inPrecedenceOrder).
function withoutMonths(drafts: readonly DraftChange[], first: number, last: number, newId: string) {
  const nextId = splitIds(newId);
  const parts = asParts(drafts, (draft) => {
    const end = lastMonthOf(draft);
    if (!setsTotal(draft) || end < first || draft.startMonth > last) return [draft];
    const kept: DraftChange[] = [];
    if (draft.startMonth < first) kept.push(monthsOf(draft, draft.startMonth, first - 1, draft.id));
    if (end > last) kept.push(monthsOf(draft, last + 1, end, draft.startMonth < first ? nextId() : draft.id));
    return kept;
  });
  return inPrecedenceOrder(parts);
}

// Gives the usual plan to the months from `first` to `last` (withoutMonths). The list holds up to
// 10 changes, so a result with more changes nothing.
function withUsualPlan(drafts: readonly DraftChange[], first: number, last: number, newId: string) {
  const changed = withoutMonths(drafts, first, last, newId);
  return changed.length > MAXIMUM_PLAN_CHANGES ? [...drafts] : changed;
}

// Sets how a month pays.
// - The usual plan: from a change's start month, for each month of the change. From a month
//   inside a change, for that month only. Each change that covers these months is shortened,
//   split or removed.
// - Another rule from a change's start month: the change gets the new type, and it keeps its
//   place in the list and its length.
// - Another rule from any other month: a new change of 1 month. It starts later than the change
//   that it is inside, so it wins in its month by the precedence rule of the plan maths.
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
    return withUsualPlan(drafts, month, rule.startMonth === month ? lastMonthOf(rule) : month, newId);
  }
  if (rule?.type === choice) return [...drafts];
  if (rule?.startMonth === month) return drafts.map((draft) => (draft === rule ? { ...draft, type: choice } : draft));
  if (!canAdd(drafts, month)) return [...drafts];
  return [...drafts, { id: newId, type: choice, startMonth: month, length: 1, amountText: "" }];
}

// The id of a change that a check makes and then drops. It never goes into the list.
const CHECK_ID = "check";

// Whether a month can take a rule. It cannot when the list of changes would be too long.
export function canSetMonthRule(drafts: readonly DraftChange[], month: number, choice: MonthRuleChoice) {
  const changed = setMonthRule(drafts, month, choice, CHECK_ID);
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

// Sets how the sheet's month pays (see setMonthRule). For a chip's change, another type keeps
// the change's place and length. The usual plan is for each month of the change, as from the
// change's start month in the strip: each change that covers these months is shortened, split
// or removed, by the same precedence rule.
export function setSheetRule(
  drafts: readonly DraftChange[],
  target: SheetTarget,
  choice: MonthRuleChoice,
  newId: string,
): DraftChange[] {
  const { edits, rule } = sheetChanges(drafts, target);
  if (edits !== "rule" || !rule) return setMonthRule(drafts, target.month, choice, newId);
  if (choice === "plan") return withUsualPlan(drafts, rule.startMonth, lastMonthOf(rule), newId);
  return drafts.map((draft) => (draft.id === rule.id ? { ...draft, type: choice } : draft));
}

// Whether the sheet can take a rule. A chip's change can always take another type, as it adds no
// change. The usual plan can split changes, so the list can be too long for it.
export function canSetSheetRule(drafts: readonly DraftChange[], target: SheetTarget, choice: MonthRuleChoice) {
  const { edits, rule } = sheetChanges(drafts, target);
  if (edits !== "rule" || !rule) return canSetMonthRule(drafts, target.month, choice);
  return choice !== "plan" || setSheetRule(drafts, target, choice, CHECK_ID).every(({ id }) => id !== rule.id);
}

// Sets how many months the sheet's change lasts from the sheet's month.
export function setSheetLength(drafts: readonly DraftChange[], target: SheetTarget, length: number): DraftChange[] {
  const { rule } = sheetChanges(drafts, target);
  if (!rule) return [...drafts];
  return updateChange(drafts, rule.id, { length: target.month - rule.startMonth + Math.max(1, length) });
}

// The change whose amount the sheet's amount field sets. A chip's sheet, or a month's sheet in the
// change's start month, sets the amount of the whole change. In a later month of the change, the
// change splits at that month, as the number of months also counts from it. `split` is false
// when the list has no room for the second part.
function amountTarget(drafts: readonly DraftChange[], target: SheetTarget) {
  const { edits, rule } = sheetChanges(drafts, target);
  if (!rule) return undefined;
  const split = edits === "month" && rule.startMonth < target.month;
  return { rule, split, canSet: !split || !isFull(drafts) };
}

// Whether the sheet's amount field can change the amount.
export function canSetSheetAmount(drafts: readonly DraftChange[], target: SheetTarget) {
  return amountTarget(drafts, target)?.canSet ?? false;
}

// Sets the amount of the sheet's change from the sheet's month to the end of the change. In a
// later month of a month's sheet, the change splits there: the second part has a new id
// (splitIds) and the new amount, and it keeps the precedence of the change (inPrecedenceOrder).
export function setSheetAmount(
  drafts: readonly DraftChange[],
  target: SheetTarget,
  amountText: string,
  newId: string,
): DraftChange[] {
  const found = amountTarget(drafts, target);
  if (!found?.canSet) return [...drafts];
  const { rule, split } = found;
  if (!split) return updateChange(drafts, rule.id, { amountText });
  const nextId = splitIds(newId);
  const parts = asParts(drafts, (draft) =>
    draft !== rule
      ? [draft]
      : [
          monthsOf(draft, draft.startMonth, target.month - 1, draft.id),
          { ...monthsOf(draft, target.month, lastMonthOf(draft), nextId()), amountText },
        ],
  );
  return inPrecedenceOrder(parts);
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

// Finishes the edits of a sheet when the reader closes it. `opened` holds the changes as they
// were when the sheet opened.
// - A change that sets the total with no usable amount is an unfinished edit, such as a new type
//   with no amount yet, or an amount cleared after a split. Then each change that sets the total
//   goes back to how it was in `opened`. So the reader loses no months.
// - A one-time extra with no usable amount goes. The other one-time extras keep their edits.
export function dropUnfinished(drafts: readonly DraftChange[], opened: readonly DraftChange[]): DraftChange[] {
  const usable = new Set(toPlanChanges(drafts).map(({ id }) => id));
  const isUnfinished = drafts.some((draft) => setsTotal(draft) && !usable.has(draft.id));
  if (!isUnfinished) return drafts.filter(({ id }) => usable.has(id));
  const extras = drafts.filter((draft) => !setsTotal(draft) && usable.has(draft.id));
  return [
    ...opened.flatMap((draft) => (setsTotal(draft) ? [draft] : extras.filter(({ id }) => id === draft.id))),
    ...extras.filter(({ id }) => !opened.some((draft) => draft.id === id)),
  ];
}
