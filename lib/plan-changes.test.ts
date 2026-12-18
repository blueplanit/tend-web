import { describe, expect, it } from "vitest";
import { planSnowball } from "./debt-snowball";
import { debt } from "./test-utils/payoff-debt";
import {
  canSetMonthRule,
  canSetSheetAmount,
  canSetSheetRule,
  changesInMonth,
  setSheetAmount,
  setSheetExtra,
  setSheetLength,
  setSheetRule,
  sheetChanges,
  draftsFromExample,
  dropUnfinished,
  isFull,
  removeChange,
  setMonthExtra,
  setMonthRule,
  toPlanChanges,
  setMonthLength,
  updateChange,
  monthsFrom,
  type DraftChange,
} from "./plan-changes";

const tight = (startMonth: number, id = `tight-${startMonth}`, length = 1): DraftChange => ({
  id,
  type: "minimumsOnly",
  startMonth,
  length,
  amountText: "",
});
const extra = (startMonth: number, amountText: string, id = `extra-${startMonth}`): DraftChange => ({
  id,
  type: "oneTimeExtra",
  startMonth,
  length: 1,
  amountText,
});
const different = (startMonth: number, id: string, length = 1, amountText = "400"): DraftChange => ({
  id,
  type: "differentAmount",
  startMonth,
  length,
  amountText,
});
const tenChanges = Array.from({ length: 10 }, (_, index) => tight(index + 1));

describe("draftsFromExample", () => {
  it("turns the example's plan changes into changes that the reader can edit", () => {
    expect(
      draftsFromExample([
        { type: "minimumsOnly", startMonth: 3, length: 2 },
        { type: "differentAmount", startMonth: 8, length: 3, amount: 400 },
        { type: "oneTimeExtra", startMonth: 6, amount: 1000 },
      ]),
    ).toEqual([
      { id: "example-change-0", type: "minimumsOnly", startMonth: 3, length: 2, amountText: "" },
      { id: "example-change-1", type: "differentAmount", startMonth: 8, length: 3, amountText: "400" },
      { id: "example-change-2", type: "oneTimeExtra", startMonth: 6, length: 1, amountText: "1000" },
    ]);
  });
});

describe("toPlanChanges", () => {
  it("gives the plan maths each change with a usable amount, and leaves out the others", () => {
    const drafts: DraftChange[] = [
      tight(3, "a", 2),
      { id: "b", type: "differentAmount", startMonth: 10, length: 3, amountText: "$1,200.50" },
      extra(6, "1000", "c"),
      { id: "d", type: "differentAmount", startMonth: 12, length: 1, amountText: "" },
      extra(7, "12x", "e"),
    ];

    expect(toPlanChanges(drafts)).toEqual([
      { id: "a", type: "minimumsOnly", startMonth: 3, length: 2 },
      { id: "b", type: "differentAmount", startMonth: 10, length: 3, amount: 1200.5 },
      { id: "c", type: "oneTimeExtra", startMonth: 6, amount: 1000 },
    ]);
  });
});

describe("the changes of one month", () => {
  it("finds the change that sets the month's total and the one-time extra of a month", () => {
    const drafts = [tight(3, "a", 2), extra(3, "500", "b"), extra(4, "200", "c")];

    expect(changesInMonth(drafts, 3)).toEqual({ rule: drafts[0], extra: drafts[1] });
    // Month 4 is the second month of change "a".
    expect(changesInMonth(drafts, 4)).toEqual({ rule: drafts[0], extra: drafts[2] });
    expect(changesInMonth(drafts, 5)).toEqual({ rule: undefined, extra: undefined });
  });

  it("finds the change in effect where changes overlap, by the precedence rule of the plan maths", () => {
    // The later start month wins. On the same start month, the change added later wins.
    const drafts = [tight(3, "a", 6), different(5, "b"), different(7, "c", 2), tight(7, "d", 1)];

    expect(changesInMonth(drafts, 4).rule?.id).toBe("a");
    expect(changesInMonth(drafts, 5).rule?.id).toBe("b");
    expect(changesInMonth(drafts, 6).rule?.id).toBe("a");
    expect(changesInMonth(drafts, 7).rule?.id).toBe("d");
    expect(changesInMonth(drafts, 8).rule?.id).toBe("c");
  });

  it("gives the number of months of a change from a month inside it", () => {
    expect(monthsFrom(tight(3, "a", 4), 3)).toBe(4);
    expect(monthsFrom(tight(3, "a", 4), 5)).toBe(2);
  });

  it("sets the number of months of the change in effect from a month inside it", () => {
    expect(setMonthLength([tight(3, "a", 4)], 5, 1)).toEqual([tight(3, "a", 3)]);
    expect(setMonthLength([tight(3, "a", 4)], 3, 2)).toEqual([tight(3, "a", 2)]);
    expect(setMonthLength([tight(3, "a", 1)], 4, 2)).toEqual([tight(3, "a", 1)]);
  });

  it("shortens a change for the usual plan in its last month", () => {
    // The example: minimums only in months 3 and 4. Month 4 goes back to the usual plan.
    expect(setMonthRule([tight(3, "a", 2), extra(6, "1000", "b")], 4, "plan", "new")).toEqual([
      tight(3, "a", 1),
      extra(6, "1000", "b"),
    ]);
  });

  it("splits a change for the usual plan in a month inside it", () => {
    expect(setMonthRule([tight(3, "a", 4), tight(9, "b")], 4, "plan", "new")).toEqual([
      tight(3, "a", 1),
      tight(5, "new", 2),
      tight(9, "b"),
    ]);
  });

  it("gives the usual plan to the months of the change, also where an older change covers them", () => {
    // Change "b" wins in month 4 over "a". The usual plan for month 4 takes it out of both.
    expect(setMonthRule([tight(3, "a", 4), different(4, "b")], 4, "plan", "new")).toEqual([
      tight(3, "a", 1),
      tight(5, "new", 2),
    ]);
    // From the start month of "b", the usual plan is for each month of "b".
    expect(setMonthRule([tight(1, "a", 10), different(3, "b", 2)], 3, "plan", "new")).toEqual([
      tight(1, "a", 2),
      tight(5, "new", 6),
    ]);
  });

  it("keeps the change in effect in each other month when the usual plan splits two changes", () => {
    // "b" wins in months 3 to 9 by its later start, though "a" comes later in the list.
    const drafts = [different(3, "b", 7, "700"), tight(2, "a", 8)];
    const changed = setMonthRule(drafts, 4, "plan", "new");
    const plan = planSnowball([debt("Loan", 50000, 0, 100)], 300, toPlanChanges(changed));
    const editorRules = [2, 3, 4, 5, 6, 7, 8, 9].map((month) => changesInMonth(changed, month).rule?.type ?? "plan");
    const planRules = plan.schedule.slice(1, 9).map(({ rule, total }) => `${rule} ${total}`);

    expect(editorRules).toEqual(["minimumsOnly", "differentAmount", "plan", ...Array(5).fill("differentAmount")]);
    expect(planRules).toEqual([
      "minimumsOnly 100",
      "differentAmount 700",
      "plan 300",
      ...Array(5).fill("differentAmount 700"),
    ]);
  });

  it("sets another rule for one month inside a change, and keeps the rest of the change", () => {
    const drafts = [tight(3, "a", 4)];
    const changed = setMonthRule(drafts, 4, "differentAmount", "new");

    expect(changed).toEqual([tight(3, "a", 4), different(4, "new", 1, "")]);
    expect(changesInMonth(changed, 3).rule?.id).toBe("a");
    expect(changesInMonth(changed, 4).rule?.id).toBe("new");
    expect(changesInMonth(changed, 5).rule?.id).toBe("a");
    // The same rule as the change in effect changes nothing.
    expect(setMonthRule(drafts, 4, "minimumsOnly", "new")).toEqual(drafts);
  });

  it("does not split a change beyond 10 changes, and says which rules the month can take", () => {
    const full = [tight(1, "long", 6), ...tenChanges.slice(1).map((draft) => ({ ...draft, startMonth: draft.startMonth + 10 }))];

    expect(setMonthRule(full, 3, "plan", "new")).toEqual(full);
    expect(canSetMonthRule(full, 3, "plan")).toBe(false);
    expect(canSetMonthRule(full, 3, "differentAmount")).toBe(false);
    expect(canSetMonthRule(full, 3, "minimumsOnly")).toBe(true);
    // In the last month of a change, the usual plan only shortens it.
    expect(canSetMonthRule(full, 6, "plan")).toBe(true);
    expect(setMonthRule(full, 6, "plan", "new")[0]).toEqual(tight(1, "long", 5));
    // A change that starts in the month can change its type.
    expect(canSetMonthRule(full, 1, "differentAmount")).toBe(true);
  });

  it("adds minimums only for one month", () => {
    expect(setMonthRule([], 3, "minimumsOnly", "new")).toEqual([tight(3, "new")]);
  });

  it("changes the type of the month's change, and keeps its place in the list and its length", () => {
    const drafts = [tight(3, "a", 4), tight(5, "b")];

    expect(setMonthRule(drafts, 3, "differentAmount", "new")).toEqual([
      { id: "a", type: "differentAmount", startMonth: 3, length: 4, amountText: "" },
      tight(5, "b"),
    ]);
  });

  it("removes the month's change for the usual plan, and keeps its one-time extra", () => {
    expect(setMonthRule([tight(3, "a"), extra(3, "500", "b")], 3, "plan", "new")).toEqual([extra(3, "500", "b")]);
  });

  it("adds, edits and removes a one-time extra", () => {
    const added = setMonthExtra([tight(6, "a")], 6, "1", "new");
    expect(added).toEqual([tight(6, "a"), extra(6, "1", "new")]);

    const edited = setMonthExtra(added, 6, "1000", "other");
    expect(edited).toEqual([tight(6, "a"), extra(6, "1000", "new")]);

    expect(setMonthExtra(edited, 6, " ", "other")).toEqual([tight(6, "a")]);
  });

  it("adds no change beyond 10, but still edits and removes the changes there are", () => {
    expect(isFull(tenChanges.slice(1))).toBe(false);
    expect(isFull(tenChanges)).toBe(true);
    expect(setMonthRule(tenChanges, 20, "minimumsOnly", "new")).toEqual(tenChanges);
    expect(setMonthExtra(tenChanges, 20, "100", "new")).toEqual(tenChanges);

    expect(setMonthRule(tenChanges, 1, "differentAmount", "new")[0].type).toBe("differentAmount");
    expect(setMonthRule(tenChanges, 1, "plan", "new")).toHaveLength(9);
  });

  it("adds no change that starts after month 600", () => {
    expect(setMonthRule([], 600, "minimumsOnly", "new")).toEqual([tight(600, "new")]);
    expect(setMonthRule([], 601, "minimumsOnly", "new")).toEqual([]);
    expect(setMonthExtra([], 601, "100", "new")).toEqual([]);
  });
});

describe("the sheet of a chip", () => {
  // Two changes on the same start month: "late" wins in months 3 and 4, so "early" is in effect
  // in no month. Two one-time extras share month 6.
  const drafts = [
    tight(3, "early", 2),
    different(3, "late", 2, "300"),
    extra(6, "50", "first-extra"),
    extra(6, "70", "second-extra"),
  ];
  const chip = (changeId: string) => ({ month: drafts.find(({ id }) => id === changeId)!.startMonth, changeId });

  it("edits its own change, also where a later change is in effect", () => {
    expect(sheetChanges(drafts, chip("early"))).toEqual({ edits: "rule", rule: drafts[0], extra: undefined });
    expect(sheetChanges(drafts, chip("late"))).toEqual({ edits: "rule", rule: drafts[1], extra: undefined });
  });

  it("edits each one-time extra of a month on its own", () => {
    expect(sheetChanges(drafts, chip("second-extra"))).toEqual({ edits: "extra", rule: undefined, extra: drafts[3] });

    const edited = setSheetExtra(drafts, chip("second-extra"), "90", "new");
    expect(edited).toEqual([drafts[0], drafts[1], drafts[2], extra(6, "90", "second-extra")]);
  });

  it("keeps an emptied one-time extra until the sheet closes, then removes only that one", () => {
    const emptied = setSheetExtra(drafts, chip("second-extra"), "", "new");

    expect(emptied[3]).toEqual(extra(6, "", "second-extra"));
    expect(dropUnfinished(emptied, drafts)).toEqual(drafts.slice(0, 3));
  });

  it("sets the type and the number of months of its own change", () => {
    const retyped = setSheetRule(drafts, chip("early"), "differentAmount", "new");
    expect(retyped[0]).toEqual({ ...drafts[0], type: "differentAmount" });
    expect(retyped.slice(1)).toEqual(drafts.slice(1));

    expect(setSheetLength(drafts, chip("early"), 5)[0]).toEqual(tight(3, "early", 5));
    expect(setSheetLength(drafts, chip("early"), 5)[1]).toEqual(drafts[1]);
  });

  it("gives the usual plan to the months of its own change, then edits the month", () => {
    // Months 3 and 4 pay the usual plan, so "late", which wins there, goes too.
    const removed = setSheetRule(drafts, chip("early"), "plan", "new");

    expect(removed).toEqual(drafts.slice(2));
    expect(sheetChanges(removed, chip("early"))).toEqual({ edits: "month", ...changesInMonth(removed, 3) });
  });

  it("gives the usual plan to its months as the strip does, not the older change that covers them", () => {
    // A: $300 for months 1 to 10. B: minimums only for months 3 to 5.
    const covered = [different(1, "a", 10, "300"), tight(3, "b", 3)];
    const fromChip = setSheetRule(covered, { month: 3, changeId: "b" }, "plan", "new");

    expect(fromChip).toEqual([different(1, "a", 2, "300"), different(6, "new", 5, "300")]);
    expect(fromChip).toEqual(setMonthRule(covered, 3, "plan", "new"));
    expect([3, 4, 5].map((month) => changesInMonth(fromChip, month).rule)).toEqual([undefined, undefined, undefined]);
  });

  it("gives the usual plan to no months beyond 10 changes", () => {
    // The usual plan for months 3 to 5 splits "a" and "c" and removes "b": 11 changes.
    const others = tenChanges.slice(0, 7).map((draft) => ({ ...draft, startMonth: draft.startMonth + 20 }));
    const full = [different(1, "a", 10, "300"), different(2, "c", 8, "350"), tight(3, "b", 3), ...others];
    const target = { month: 3, changeId: "b" };

    expect(setSheetRule(full, target, "plan", "new")).toEqual(full);
    expect(canSetSheetRule(full, target, "plan")).toBe(false);
    expect(canSetSheetRule(full, target, "differentAmount")).toBe(true);
  });

  it("can take another type, as it adds no change", () => {
    const full = [...tenChanges.slice(0, 9), different(20, "own")];

    expect(canSetSheetRule(full, { month: 20, changeId: "own" }, "minimumsOnly")).toBe(true);
  });

  it("edits the change in effect when the reader taps a month, as before", () => {
    expect(sheetChanges(drafts, { month: 3 })).toEqual({ edits: "month", rule: drafts[1], extra: undefined });
    expect(sheetChanges(drafts, { month: 6 })).toEqual({ edits: "month", rule: undefined, extra: drafts[2] });
    expect(setSheetLength(drafts, { month: 4 }, 3)).toEqual(setMonthLength(drafts, 4, 3));
    expect(setSheetRule(drafts, { month: 4 }, "plan", "new")).toEqual(setMonthRule(drafts, 4, "plan", "new"));
    expect(setSheetExtra(drafts, { month: 6 }, "", "new")).toEqual(setMonthExtra(drafts, 6, "", "new"));
  });
});

describe("the amount in a sheet", () => {
  const drafts = [different(2, "a", 3, "400")];

  it("applies from the tapped month to the end of the change, and keeps the months before", () => {
    const changed = setSheetAmount(drafts, { month: 3 }, "900", "new");

    expect(changed).toEqual([different(2, "a", 1, "400"), different(3, "new", 2, "900")]);
    // The next key press edits the new part, which now starts in the tapped month.
    expect(setSheetAmount(changed, { month: 3 }, "9000", "other")).toEqual([
      different(2, "a", 1, "400"),
      different(3, "new", 2, "9000"),
    ]);
  });

  it("edits the whole change from its start month, and from its chip", () => {
    expect(setSheetAmount(drafts, { month: 2 }, "900", "new")).toEqual([different(2, "a", 3, "900")]);
    expect(setSheetAmount(drafts, { month: 2, changeId: "a" }, "900", "new")).toEqual([different(2, "a", 3, "900")]);
  });

  it("keeps the change in effect in each month after the split", () => {
    // "b" wins in months 3 to 9 by its later start, though "a" comes later in the list.
    const changed = setSheetAmount([different(3, "b", 7, "700"), tight(2, "a", 8)], { month: 5 }, "800", "new");
    const rules = [2, 3, 4, 5, 9].map((month) => {
      const { rule } = changesInMonth(changed, month);
      return `${rule?.type} ${rule?.amountText}`;
    });

    expect(rules).toEqual(["minimumsOnly ", "differentAmount 700", "differentAmount 700", "differentAmount 800", "differentAmount 800"]);
  });

  it("splits no change beyond 10 changes, and says when the amount can change", () => {
    const full = [different(1, "long", 6), ...tenChanges.slice(1).map((draft) => ({ ...draft, startMonth: draft.startMonth + 10 }))];

    expect(setSheetAmount(full, { month: 3 }, "900", "new")).toEqual(full);
    expect(canSetSheetAmount(full, { month: 3 })).toBe(false);
    expect(canSetSheetAmount(full, { month: 1 })).toBe(true);
    expect(canSetSheetAmount(full, { month: 3, changeId: "long" })).toBe(true);
    expect(canSetSheetAmount(drafts, { month: 3 })).toBe(true);
  });
});

describe("updateChange", () => {
  it("sets the amount and the number of months of one change", () => {
    const drafts = [tight(3, "a"), { ...tight(5, "b"), type: "differentAmount" as const }];

    expect(updateChange(drafts, "b", { amountText: "300", length: 3 })).toEqual([
      tight(3, "a"),
      { ...tight(5, "b", 3), type: "differentAmount", amountText: "300" },
    ]);
  });

  it("keeps the number of months from 1 to the end of month 600", () => {
    expect(updateChange([tight(3, "a")], "a", { length: 0 })[0].length).toBe(1);
    expect(updateChange([tight(590, "a")], "a", { length: 20 })[0].length).toBe(11);
  });
});

describe("removeChange", () => {
  it("removes one change", () => {
    expect(removeChange([tight(3, "a"), tight(5, "b")], "a")).toEqual([tight(5, "b")]);
  });
});

describe("closing a sheet", () => {
  const opened = [tight(3, "a", 2), extra(6, "50", "b")];

  it("keeps a change as it was when the sheet opened, when the reader picks a new type and types no amount", () => {
    const fromMonth = setSheetRule(opened, { month: 3 }, "differentAmount", "new");
    const fromChip = setSheetRule(opened, { month: 3, changeId: "a" }, "differentAmount", "new");

    expect(dropUnfinished(fromMonth, opened)).toEqual(opened);
    expect(dropUnfinished(fromChip, opened)).toEqual(opened);
  });

  it("keeps the new type when the reader types its amount", () => {
    const retyped = setSheetAmount(setSheetRule(opened, { month: 3 }, "differentAmount", "new"), { month: 3 }, "700", "x");

    expect(dropUnfinished(retyped, opened)).toEqual([different(3, "a", 2, "700"), opened[1]]);
  });

  it("keeps every month of a change when the reader clears its amount in a later month", () => {
    // A $300 change for months 3 to 8. The first key press in month 5 splits it there.
    const longer = [different(3, "a", 6, "300")];
    const cleared = setSheetAmount(longer, { month: 5 }, "", "new");
    // A $400 change for months 2 to 5, cleared in month 4.
    const shorter = [different(2, "a", 4, "400"), extra(6, "50", "b")];
    const clearedInMonth4 = setSheetAmount(shorter, { month: 4 }, "", "new");

    expect(dropUnfinished(cleared, longer)).toEqual(longer);
    expect(dropUnfinished(clearedInMonth4, shorter)).toEqual(shorter);
  });

  it("keeps the split when the reader types a new amount in a later month", () => {
    const longer = [different(3, "a", 6, "300")];
    const changed = setSheetAmount(setSheetAmount(longer, { month: 5 }, "", "new"), { month: 5 }, "350", "x");

    expect(dropUnfinished(changed, longer)).toEqual([different(3, "a", 2, "300"), different(5, "new", 4, "350")]);
  });

  it("still removes a new change with no amount, and an emptied one-time extra", () => {
    const added = setMonthRule(opened, 5, "differentAmount", "new");
    const emptied = setSheetExtra(opened, { month: 6, changeId: "b" }, "", "x");

    expect(dropUnfinished(added, opened)).toEqual(opened);
    expect(dropUnfinished(emptied, opened)).toEqual([opened[0]]);
  });
});

describe("dropUnfinished", () => {
  it("removes the changes with no usable amount, such as a different amount that the reader left empty", () => {
    const empty: DraftChange = { id: "b", type: "differentAmount", startMonth: 4, length: 1, amountText: "" };

    const opened = [tight(3, "a"), extra(7, "50", "d")];

    expect(dropUnfinished([tight(3, "a"), empty, extra(6, "abc", "c"), extra(7, "50", "d")], opened)).toEqual([
      tight(3, "a"),
      extra(7, "50", "d"),
    ]);
  });
});
