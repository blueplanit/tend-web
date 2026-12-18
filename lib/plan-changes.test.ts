import { describe, expect, it } from "vitest";
import {
  changesInMonth,
  draftsFromExample,
  dropUnfinished,
  isFull,
  removeChange,
  setMonthExtra,
  setMonthRule,
  toPlanChanges,
  updateChange,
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
  it("finds the change that sets the month's total and the one-time extra that start in a month", () => {
    const drafts = [tight(3, "a", 2), extra(3, "500", "b"), extra(4, "200", "c")];

    expect(changesInMonth(drafts, 3)).toEqual({ rule: drafts[0], extra: drafts[1] });
    // Month 4 is in change "a", but "a" starts in month 3. The strip opens the start month.
    expect(changesInMonth(drafts, 4)).toEqual({ rule: undefined, extra: drafts[2] });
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

describe("dropUnfinished", () => {
  it("removes the changes with no usable amount, such as a different amount that the reader left empty", () => {
    const empty: DraftChange = { id: "b", type: "differentAmount", startMonth: 4, length: 1, amountText: "" };

    expect(dropUnfinished([tight(3, "a"), empty, extra(6, "abc", "c"), extra(7, "50", "d")])).toEqual([
      tight(3, "a"),
      extra(7, "50", "d"),
    ]);
  });
});
