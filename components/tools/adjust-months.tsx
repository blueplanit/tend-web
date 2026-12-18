"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  adjustedMonthsNotes,
  differentAmountFloor,
  type AdjustedMonthsNote,
  changeChipText,
  minimumsOnlyNote,
  planNote,
  ruleName,
  stripMonthLabel,
  stripMonths,
  type StripMonth,
} from "@/lib/adjust-months";
import { formatMonthAfter, shortMonthAfter } from "@/lib/dates";
import { wholeDollars } from "@/lib/money";
import { MAXIMUM_MONTHS, type PayoffDebt } from "@/lib/debt-payoff";
import { formatMonths } from "@/lib/debt-payoff-results";
import { readMonthlyAmount } from "@/lib/debt-payoff-form";
import { lastMonthOf, type SnowballPlan } from "@/lib/debt-snowball";
import { summaryLine } from "@/lib/debt-snowball-results";
import { fillText } from "@/lib/fill-text";
import {
  canSetSheetAmount,
  canSetSheetRule,
  draftsFromExample,
  dropUnfinished,
  isFull,
  removeChange,
  monthsFrom,
  setSheetAmount,
  setSheetExtra,
  setSheetLength,
  setSheetRule,
  sheetChanges,
  toPlanChanges,
  type DraftChange,
  type MonthRuleChoice,
  type SheetTarget,
} from "@/lib/plan-changes";
import type { DebtSnowballCopy } from "@/lib/tool-pages";
import { FieldError, labelClass, NumberInput } from "./number-field";

// The optional "Adjust specific months" section of the debt snowball calculator. The reader
// taps a calendar month in a strip. A sheet then sets that month: the usual plan, minimums only
// or a different amount, for a number of months, and a one-time extra. Each plan change shows
// as a chip, also while the section is collapsed, because it changes the results. A tap on a
// chip opens the sheet on that one change.
// The plan changes stay in the browser tab, as the rest of the reader's numbers do.

type Labels = DebtSnowballCopy["labels"];
type AdjustLabels = Labels["adjustMonths"];
type SetDrafts = (update: (drafts: DraftChange[]) => DraftChange[]) => void;

// The plan changes of the example and of the reader's own plan. The reader's plan starts empty.
// Each plan keeps its changes when the reader switches between them.
export function usePlanChanges(example: DebtSnowballCopy["example"]["changes"], showsExample: boolean) {
  const [exampleDrafts, setExampleDrafts] = useState(() => draftsFromExample(example));
  const [ownDrafts, setOwnDrafts] = useState<DraftChange[]>([]);
  const lastId = useRef(0);

  function newId() {
    lastId.current += 1;
    return `change-${lastId.current}`;
  }

  return {
    drafts: showsExample ? exampleDrafts : ownDrafts,
    setDrafts: (showsExample ? setExampleDrafts : setOwnDrafts) as SetDrafts,
    newId,
  };
}

const RULE_COLORS: Record<StripMonth["rule"], string> = {
  plan: "bg-leaf",
  minimumsOnly: "bg-apricot",
  differentAmount: "bg-sky ring-1 ring-ink/30 ring-inset",
};

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf";

export function AdjustMonths({
  plan,
  debts,
  names,
  monthlyAmount,
  month,
  drafts,
  setDrafts,
  newId,
  onEdit,
  labels,
}: {
  plan: SnowballPlan;
  debts: readonly PayoffDebt[];
  names: ReadonlyMap<string, string>;
  monthlyAmount: number;
  // The month that the plan starts from, as YYYY-MM.
  month: string;
  drafts: DraftChange[];
  setDrafts: SetDrafts;
  newId: () => string;
  // Runs on each change that the reader makes to the plan changes.
  onEdit: () => void;
  labels: Labels;
}) {
  const text = labels.adjustMonths;
  const edit: SetDrafts = (update) => {
    onEdit();
    setDrafts(update);
  };
  const [isOpen, setIsOpen] = useState(false);
  const [sheet, setSheet] = useState<SheetTarget | null>(null);
  // The plan changes as they were when the sheet opened. Closing the sheet with an unfinished
  // edit gives them back (dropUnfinished).
  const opened = useRef<DraftChange[]>([]);
  const openSheet = (target: SheetTarget) => {
    opened.current = drafts;
    setSheet(target);
  };
  const headingId = useId();
  const panelId = useId();
  const changes = toPlanChanges(drafts);
  const notes = adjustedMonthsNotes(plan, changes, month, text);

  return (
    <section aria-labelledby={headingId} className="rounded-[2rem] bg-white p-5 sm:p-6">
      <h2 className="font-display text-xl font-semibold">
        <button
          type="button"
          id={headingId}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen(!isOpen)}
          className={`-m-2 flex min-h-11 w-[calc(100%+1rem)] cursor-pointer items-center justify-between gap-3 rounded-2xl p-2 text-left ${focusRing}`}
        >
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {text.heading}
            <span className="rounded-full bg-mist px-2.5 py-0.5 font-sans text-xs font-bold text-muted">
              {text.optional}
            </span>
          </span>
          <span
            aria-hidden="true"
            className={`grid size-8 shrink-0 place-items-center rounded-full bg-mist font-sans text-2xl leading-none text-leaf transition-transform ${isOpen ? "rotate-45" : ""}`}
          >
            +
          </span>
        </button>
      </h2>
      <p className="mt-1 text-sm text-muted">{text.body}</p>

      <div id={panelId} hidden={!isOpen}>
        {isOpen && (
          <>
            <p className="mt-4 text-sm font-bold">{text.hint}</p>
            <MonthStrip
              strip={stripMonths(plan, changes)}
              month={month}
              names={names}
              labels={labels}
              onOpen={(planMonth) => openSheet({ month: planMonth })}
            />
            <p className="mt-1 flex items-center gap-2 text-sm text-muted">
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-ink" />
              {text.paidOffKey}
            </p>
          </>
        )}
      </div>

      {changes.length > 0 && (
        <ul aria-label={text.heading} className="mt-4 flex flex-wrap gap-2">
          {changes.map((change) => {
            const chip = changeChipText(change, month, text);
            return (
              <li key={change.id} className="flex max-w-full items-center rounded-full bg-warm text-sm font-bold">
                <button
                  type="button"
                  onClick={() => openSheet({ month: change.startMonth, changeId: change.id })}
                  className={`min-h-11 min-w-0 cursor-pointer rounded-full py-1 pr-1 pl-4 text-left ${focusRing}`}
                >
                  {chip}
                </button>
                <button
                  type="button"
                  aria-label={fillText(text.chips.remove, { change: chip })}
                  onClick={() => edit((current) => removeChange(current, change.id))}
                  className={`grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-xl leading-none hover:bg-white ${focusRing}`}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {isFull(drafts) && <p className="mt-3 text-sm">{text.limit}</p>}

      {/* Always on the page, so a screen reader announces a note when it appears. */}
      <div aria-live="polite" className="grid gap-2 text-sm">
        {notes.map((note) => (
          <Note key={note.text} note={note} className="first:mt-3" />
        ))}
      </div>

      {sheet !== null && (
        <MonthSheet
          target={sheet}
          plan={plan}
          debts={debts}
          monthlyAmount={monthlyAmount}
          month={month}
          drafts={drafts}
          setDrafts={edit}
          newId={newId}
          labels={labels}
          onClose={() => {
            // An unfinished edit gives back the plan changes as they were when the sheet opened.
            setDrafts((current) => dropUnfinished(current, opened.current));
            setSheet(null);
          }}
        />
      )}
    </section>
  );
}

// The strip of calendar months. It scrolls sideways. It is one stop for the Tab key: the arrow
// keys, Home and End move between the months.
function MonthStrip({
  strip,
  month,
  names,
  labels,
  onOpen,
}: {
  strip: StripMonth[];
  month: string;
  names: ReadonlyMap<string, string>;
  labels: Labels;
  onOpen: (month: number) => void;
}) {
  const changeNames = labels.keepPlan.changes;
  const [current, setCurrent] = useState(1);
  const list = useRef<HTMLOListElement>(null);
  const tabStop = Math.min(current, strip.length);
  // The bars share one scale. A one-time extra can make a month much higher, so its bar stops
  // at the top.
  const highest = Math.max(1, ...strip.map(({ total, hasExtra }) => (hasExtra ? 0 : total)));

  function moveTo(target: number) {
    const next = Math.min(Math.max(1, target), strip.length);
    setCurrent(next);
    list.current?.querySelectorAll("button")[next - 1]?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent, planMonth: number) {
    const moves: Record<string, number> = {
      ArrowLeft: planMonth - 1,
      ArrowRight: planMonth + 1,
      Home: 1,
      End: strip.length,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    moveTo(moves[event.key]);
  }

  return (
    <div className="-mx-5 mt-2 overflow-x-auto px-5 pt-1 pb-2 sm:-mx-6 sm:px-6">
      <ol ref={list} aria-label={labels.adjustMonths.months} className="flex gap-1.5">
        {strip.map((item) => {
          const short = shortMonthAfter(month, item.month);
          const isChanged = item.rule !== "plan" || item.hasExtra;
          const tags = [item.rule !== "plan" && changeNames[item.rule], item.hasExtra && changeNames.oneTimeExtra];
          return (
            <li key={item.month} className="flex">
              <button
                type="button"
                tabIndex={item.month === tabStop ? 0 : -1}
                aria-label={stripMonthLabel(item, month, names, labels.adjustMonths, changeNames)}
                onClick={() => onOpen(item.month)}
                onKeyDown={(event) => onKeyDown(event, item.month)}
                onFocus={() => setCurrent(item.month)}
                className={`flex w-16 cursor-pointer flex-col items-center gap-1 rounded-2xl px-1 pt-2 pb-2 text-xs hover:bg-mist ${focusRing} ${isChanged ? "bg-warm hover:bg-belly" : ""}`}
              >
                <span aria-hidden="true" className="flex h-2.5 gap-0.5">
                  {item.paidOff.map((id) => (
                    <span key={id} className="size-2.5 rounded-full bg-ink" />
                  ))}
                </span>
                <span aria-hidden="true" className="h-4 tabular-nums">
                  {item.isAfterPlan ? "" : wholeDollars(item.total)}
                </span>
                <span aria-hidden="true" className="flex h-16 items-end">
                  <span
                    className={`block w-7 rounded-md ${item.hasExtra && item.rule === "plan" ? "bg-sprout" : RULE_COLORS[item.rule]}`}
                    style={{
                      height: `${Math.max(3, Math.min(1, item.total / highest) * 64)}px`,
                      opacity: item.isAfterPlan ? 0.2 : 1,
                    }}
                  />
                </span>
                <span aria-hidden="true" className="flex min-h-7 flex-col text-[10px] leading-tight font-bold text-ink">
                  {tags.filter(Boolean).map((tag) => (
                    <span key={String(tag)}>{tag}</span>
                  ))}
                </span>
                <span aria-hidden="true" className="font-bold">
                  {short.month}
                </span>
                <span aria-hidden="true" className="text-[10px] text-muted">
                  {short.year}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// One month of the plan. A bottom sheet on a phone, a card in the middle on a wider screen.
// The native dialog keeps the focus inside, closes with Escape and gives the focus back.
function MonthSheet({
  target,
  plan,
  debts,
  monthlyAmount,
  month,
  drafts,
  setDrafts,
  newId,
  labels,
  onClose,
}: {
  target: SheetTarget;
  plan: SnowballPlan;
  debts: readonly PayoffDebt[];
  monthlyAmount: number;
  month: string;
  drafts: DraftChange[];
  setDrafts: SetDrafts;
  newId: () => string;
  labels: Labels;
  onClose: () => void;
}) {
  const text = labels.adjustMonths;
  const sheet = text.sheet;
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const choiceName = useId();
  const amountId = useId();
  const extraId = useId();
  const lengthId = useId();
  const [visited, setVisited] = useState({ amount: false, extra: false });
  const planMonth = target.month;
  // A month's sheet shows its rule and its one-time extra. A chip's sheet shows its change only.
  const { edits, rule, extra } = sheetChanges(drafts, target);
  const isListFull = isFull(drafts);
  const calendarMonth = formatMonthAfter(month, planMonth);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    // The choice of the month takes the focus, so the arrow keys pick a rule at once. A chip's
    // one-time extra has no choice, so its amount takes the focus.
    const choice = element.querySelector<HTMLInputElement>("input[type=radio]:checked");
    (choice ?? element.querySelector("input"))?.focus();
  }, []);

  const choices: { choice: MonthRuleChoice; note: string }[] = [
    { choice: "plan", note: planNote(plan, debts, monthlyAmount, planMonth, text) },
    {
      choice: "minimumsOnly",
      note: minimumsOnlyNote(plan, debts, planMonth, month, text),
    },
    { choice: "differentAmount", note: sheet.differentAmountNote },
  ];
  const current: MonthRuleChoice = rule ? (rule.type as MonthRuleChoice) : "plan";
  // A full list adds no new change and splits no change. The reader can still remove one.
  const disabled = new Set(
    choices.map(({ choice }) => choice).filter((choice) => !canSetSheetRule(drafts, target, choice)),
  );

  // The notes on this month's change only.
  const lastRuleMonth = rule ? lastMonthOf(rule) : 0;
  const notes = adjustedMonthsNotes(
    {
      raisedMonths: plan.raisedMonths.filter((raised) => raised >= planMonth && raised <= lastRuleMonth),
      noEffectChangeIds: plan.noEffectChangeIds,
    },
    toPlanChanges([rule, extra].filter((draft) => draft !== undefined)),
    month,
    text,
  );
  const { date, detail } = summaryLine(plan, month, labels.summary);

  const amountError = (value: string, isVisited: boolean) => {
    const amount = readMonthlyAmount(value);
    return amount === "invalid" || (amount === "incomplete" && isVisited) ? sheet.invalidAmount : undefined;
  };
  const ruleAmountError = rule?.type === "differentAmount" ? amountError(rule.amountText, visited.amount) : undefined;
  // The minimums of this month, the least a different amount can be. Below them, a caution offers
  // minimums only, and it takes the place of the sheet's own note on the raised months.
  const typedAmount = rule?.type === "differentAmount" ? readMonthlyAmount(rule.amountText) : null;
  const floor =
    rule?.type === "differentAmount"
      ? differentAmountFloor(plan, debts, planMonth, month, typeof typedAmount === "number" ? typedAmount : null, text)
      : null;
  const shownNotes = floor?.below ? notes.filter(({ kind }) => kind !== "caution") : notes;
  // In a later month of a change, an amount splits the change. A full list has no room for the
  // second part, so the amount field is disabled, and the limit message next to it says why.
  const isAmountLocked = rule?.type === "differentAmount" && !canSetSheetAmount(drafts, target);
  const extraError = extra ? amountError(extra.amountText, visited.extra) : undefined;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={headingId}
      onClose={onClose}
      // A press on the dim area around the sheet closes it.
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current.close();
      }}
      className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[2rem] bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/40 sm:my-auto sm:max-w-md sm:rounded-[2rem]"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id={headingId} className="font-display text-2xl font-semibold">
            {calendarMonth}
          </h2>
          <button
            type="button"
            aria-label={sheet.close}
            onClick={() => dialog.current?.close()}
            className={`-mr-2 grid size-11 cursor-pointer place-items-center rounded-full text-2xl text-muted hover:bg-mist ${focusRing}`}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        {edits !== "extra" && (
          <fieldset className="mt-3">
            <legend className="sr-only">{sheet.choice}</legend>
            <div className="grid gap-2">
              {choices.map(({ choice, note }) => {
                const isDisabled = disabled.has(choice);
                return (
                  <label
                    key={choice}
                    className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-transparent bg-mist p-3 has-checked:border-leaf has-checked:bg-white has-disabled:cursor-not-allowed has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-leaf"
                  >
                    <input
                      type="radio"
                      name={choiceName}
                      checked={current === choice}
                      disabled={isDisabled}
                      onChange={() => setDrafts((list) => setSheetRule(list, target, choice, newId()))}
                      className="mt-0.5 size-5 shrink-0 accent-leaf"
                    />
                    <span>
                      <span className="block font-bold">{ruleName(choice, text, labels.keepPlan.changes)}</span>
                      <span className="block text-sm text-muted">{note}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {rule && (
          <div className="mt-3 flex flex-wrap items-start gap-x-4 gap-y-3">
            {rule.type === "differentAmount" && (
              <div className="w-36">
                <label htmlFor={amountId} className={labelClass}>
                  {sheet.amount}
                </label>
                <div className="mt-1">
                  <NumberInput
                    id={amountId}
                    unit="$"
                    value={rule.amountText}
                    hasError={Boolean(ruleAmountError)}
                    describedBy={[
                      isAmountLocked && `${amountId}-limit`,
                      floor && `${amountId}-floor`,
                      floor?.below && `${amountId}-below`,
                      `${amountId}-error`,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    disabled={isAmountLocked}
                    // From this month to the end of the change, as the number of months.
                    onChange={(amountText) => setDrafts((list) => setSheetAmount(list, target, amountText, newId()))}
                    onLeave={() => setVisited((current) => ({ ...current, amount: true }))}
                  />
                </div>
                <FieldError id={`${amountId}-error`} message={ruleAmountError} />
                {floor && (
                  <p id={`${amountId}-floor`} className="mt-1 text-xs text-muted">
                    {floor.help}
                  </p>
                )}
              </div>
            )}
            <div>
              <span id={lengthId} className={labelClass}>
                {sheet.length}
              </span>
              {/* The months from this month to the end of the change. */}
              <MonthStepper
                labelledBy={lengthId}
                value={monthsFrom(rule, planMonth)}
                max={MAXIMUM_MONTHS - planMonth + 1}
                labels={sheet}
                onChange={(length) => setDrafts((list) => setSheetLength(list, target, length))}
              />
            </div>
            {isAmountLocked && (
              <p id={`${amountId}-limit`} className="w-full text-sm">
                {text.limit}
              </p>
            )}
            {/* Always on the page, so a screen reader announces the caution when it appears. */}
            <div aria-live="polite" className="w-full empty:-mt-3">
              {floor?.below && (
                <Note
                  note={{ kind: "caution", text: floor.below }}
                  id={`${amountId}-below`}
                  action={
                    !disabled.has("minimumsOnly") && (
                      <button
                        type="button"
                        onClick={() => setDrafts((list) => setSheetRule(list, target, "minimumsOnly", newId()))}
                        className={`mt-2 min-h-11 cursor-pointer rounded-full border-2 border-ink bg-white px-4 py-2 text-sm font-bold transition-colors hover:bg-mist ${focusRing}`}
                      >
                        {sheet.useMinimumsOnly}
                      </button>
                    )
                  }
                />
              )}
            </div>
          </div>
        )}

        {edits !== "rule" && (
          <div className={edits === "extra" ? "mt-3" : "mt-4 border-t border-ink/10 pt-4"}>
            <label htmlFor={extraId} className="block font-bold">
              {labels.keepPlan.changes.oneTimeExtra}
            </label>
            <p id={`${extraId}-note`} className="text-sm text-muted">
              {sheet.extraNote}
            </p>
            <div className="mt-2 w-40">
              <NumberInput
                id={extraId}
                unit="$"
                value={extra?.amountText ?? ""}
                hasError={Boolean(extraError)}
                describedBy={`${extraId}-note ${extraId}-error`}
                onChange={(amountText) => setDrafts((list) => setSheetExtra(list, target, amountText, newId()))}
                onLeave={() => setVisited((current) => ({ ...current, extra: true }))}
              />
            </div>
            <FieldError id={`${extraId}-error`} message={extraError} />
          </div>
        )}

        {/* A chip's sheet adds no change. Only its usual plan can split changes beyond the limit.
            The limit message shows once: next to a disabled amount field, or here. */}
        {!isAmountLocked &&
          ((edits === "month" && isListFull && (disabled.size > 0 || !extra)) ||
            (edits === "rule" && disabled.size > 0)) && <p className="mt-3 text-sm">{text.limit}</p>}

        {/* The plan with this month as it is now. A screen reader announces each change. */}
        <div role="status" className="mt-4 grid gap-2 rounded-2xl bg-garden px-4 py-3 text-sm">
          <p className="font-bold">
            {date}
            {detail && <span className="font-normal"> · {detail}</span>}
          </p>
          {shownNotes.map((note) => (
            <Note key={note.text} note={note} />
          ))}
        </div>

        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className={`mt-4 min-h-12 w-full cursor-pointer rounded-full bg-leaf px-6 py-3 font-bold text-white transition-colors hover:bg-leaf-dark ${focusRing}`}
        >
          {sheet.done}
        </button>
      </div>
    </dialog>
  );
}

// The number of months of a change: a button for one month less and one for one month more.
function MonthStepper({
  labelledBy,
  value,
  max,
  labels,
  onChange,
}: {
  labelledBy: string;
  value: number;
  max: number;
  labels: AdjustLabels["sheet"];
  onChange: (value: number) => void;
}) {
  const button = `grid h-full w-11 cursor-pointer place-items-center text-xl text-leaf disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
  return (
    <div role="group" aria-labelledby={labelledBy} className="mt-1 flex h-12 items-center rounded-xl border border-ink/55">
      <button
        type="button"
        aria-label={labels.fewerMonths}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        className={`${button} rounded-l-xl`}
      >
        <span aria-hidden="true">−</span>
      </button>
      <span aria-live="polite" className="min-w-24 text-center tabular-nums">
        {formatMonths(value)}
      </span>
      <button
        type="button"
        aria-label={labels.moreMonths}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className={`${button} rounded-r-xl`}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}

// A caution has a warning sign and a warm, bordered box, so the reader sees it. An info note is
// plain. The sign is decorative: the text says the same.
// A caution can end with an action, such as a button.
function Note({
  note,
  className = "",
  id,
  action,
}: {
  note: AdjustedMonthsNote;
  className?: string;
  id?: string;
  action?: React.ReactNode;
}) {
  if (note.kind === "info")
    return (
      <p id={id} className={`rounded-2xl bg-mist px-3 py-2 ${className}`}>
        {note.text}
      </p>
    );
  return (
    <div className={`flex items-start gap-2.5 rounded-2xl border-2 border-feet bg-warm px-3 py-2.5 text-ink ${className}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-px size-5 shrink-0">
        <path d="M12 2.5 22.5 21h-21z" className="fill-apricot stroke-ink" strokeWidth="1.75" strokeLinejoin="round" />
        <path d="M12 9.5v5" className="stroke-ink" strokeWidth="2.25" strokeLinecap="round" />
        <circle cx="12" cy="17.6" r="1.25" className="fill-ink" />
      </svg>
      <div>
        <p id={id} className="font-semibold">
          {note.text}
        </p>
        {action}
      </div>
    </div>
  );
}
