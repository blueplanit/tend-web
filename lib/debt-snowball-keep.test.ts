import { describe, expect, it } from "vitest";
import { planSnowball, type PlanChange } from "./debt-snowball";
import { csvFile, printRows } from "./debt-snowball-keep";
import { debt } from "./test-utils/payoff-debt";
import { DEBT_SNOWBALL_COPY } from "./test-utils/tool-page-entry";

const labels = DEBT_SNOWBALL_COPY.labels.keepPlan;

// Plan month 1 is January 2027.
const MONTH = "2026-12";

// 0% APR, so each payment is easy to check by hand. With $200 a month, A is paid off in
// month 1 and B in month 2.
const twoDebts = [debt("A", 100, 0, 50), debt("B", 300, 0, 50)];
const rowsOf = (changes: PlanChange[] = []) => printRows(planSnowball(twoDebts, 200, changes), MONTH, labels);

describe("printRows", () => {
  it("has one row for each month, with a payment to tick for each open debt", () => {
    expect(rowsOf()).toEqual([
      {
        month: 1,
        date: "January 2027",
        total: 200,
        note: "",
        cells: [
          { id: "A", payment: 100, status: "paidOff" },
          { id: "B", payment: 100, status: "open" },
        ],
      },
      {
        month: 2,
        date: "February 2027",
        total: 200,
        note: "",
        cells: [
          { id: "A", payment: 0, status: "done" },
          { id: "B", payment: 200, status: "paidOff" },
        ],
      },
    ]);
  });

  it("names the plan changes of each adjusted month", () => {
    const rows = rowsOf([
      { id: "tight", type: "minimumsOnly", startMonth: 1, length: 1 },
      { id: "refund", type: "oneTimeExtra", startMonth: 2, amount: 10 },
    ]);

    // Month 1: the minimums. Month 2: $200 and the $10 extra. Month 3: the rest of B.
    expect(rows.map(({ month, total, note }) => ({ month, total, note }))).toEqual([
      { month: 1, total: 100, note: "Minimums only" },
      { month: 2, total: 210, note: "One-time extra of $10" },
      { month: 3, total: 90, note: "" },
    ]);
  });

  it("names a one-time extra in a month of minimums only", () => {
    const [first] = rowsOf([
      { id: "tight", type: "minimumsOnly", startMonth: 1, length: 1 },
      { id: "refund", type: "oneTimeExtra", startMonth: 1, amount: 10.5 },
    ]);

    expect(first).toMatchObject({ total: 110.5, note: "Minimums only; One-time extra of $10.50" });
  });

  it("marks a different amount that the tool raised to the minimums", () => {
    const [raised] = rowsOf([{ id: "low", type: "differentAmount", startMonth: 1, length: 1, amount: 50 }]);
    const [different] = rowsOf([{ id: "high", type: "differentAmount", startMonth: 1, length: 1, amount: 150 }]);

    expect(raised).toMatchObject({ total: 100, note: "Different amount: $50 (raised to the minimums)" });
    expect(different).toMatchObject({ total: 150, note: "Different amount: $150" });
  });

  it("marks only the adjusted months of the example: minimums only in months 3 and 4, $1,000 extra in month 6", () => {
    const { debts, monthlyAmount } = DEBT_SNOWBALL_COPY.example;
    const cards = debts.map(({ name, balance, apr, minimumPayment }) => debt(name, balance, apr / 100, minimumPayment));
    const plan = planSnowball(cards, monthlyAmount, [
      { id: "tight", type: "minimumsOnly", startMonth: 3, length: 2 },
      { id: "bonus", type: "oneTimeExtra", startMonth: 6, amount: 1000 },
    ]);

    const adjusted = printRows(plan, MONTH, labels).filter(({ note }) => note);

    expect(adjusted.map(({ date, note }) => [date, note])).toEqual([
      ["March 2027", "Minimums only"],
      ["April 2027", "Minimums only"],
      ["June 2027", "One-time extra of $1,000"],
    ]);
  });
});

describe("csvFile", () => {
  const names = new Map([
    ["A", "Card A"],
    ["B", "Card B"],
  ]);
  const fileOf = (changes: PlanChange[], fileLabels = labels) =>
    csvFile(planSnowball(twoDebts, 200, changes), names, MONTH, fileLabels);

  it("has the copy's headers, the debt names, the calendar months and the plan changes", () => {
    const { text } = fileOf([
      { id: "low", type: "differentAmount", startMonth: 1, length: 1, amount: 50 },
      { id: "refund", type: "oneTimeExtra", startMonth: 2, amount: 10 },
    ]);

    // Month 1: the minimums, $50 each. Month 2: $210 pays off A and puts $160 on B.
    expect(text.split("\r\n").slice(0, 5)).toEqual([
      "Month,Calendar month,Debt,Payment,Balance after,Plan change",
      "1,January 2027,Card A,50.00,50.00,Different amount: $50 (raised to the minimums)",
      "1,January 2027,Card B,50.00,250.00,Different amount: $50 (raised to the minimums)",
      "2,February 2027,Card A,50.00,0.00,One-time extra of $10",
      "2,February 2027,Card B,160.00,90.00,One-time extra of $10",
    ]);
  });

  it("gives the plan change of each month as the printout does", () => {
    const changes: PlanChange[] = [
      { id: "tight", type: "minimumsOnly", startMonth: 1, length: 1 },
      { id: "bonus", type: "oneTimeExtra", startMonth: 1, amount: 1000 },
    ];
    const pay: PlanChange[] = [{ id: "pay", type: "differentAmount", startMonth: 1, length: 1, amount: 150 }];

    expect(fileOf(changes).text.split("\r\n")[1]).toBe(
      '1,January 2027,Card A,100.00,0.00,"Minimums only; One-time extra of $1,000"',
    );
    expect(rowsOf(changes)[0].note).toBe("Minimums only; One-time extra of $1,000");
    expect(fileOf(pay).text.split("\r\n")[1]).toBe("1,January 2027,Card A,100.00,0.00,Different amount: $150");
  });

  it("names the file with the month of the download", () => {
    expect(fileOf([]).name).toBe("debt-snowball-plan-2026-12.csv");
  });

  it("adds no second .csv when the copy has one", () => {
    const copy = { ...labels, csv: { ...labels.csv, fileName: "my-plan-{month}.CSV" } };

    expect(fileOf([], copy).name).toBe("my-plan-2026-12.CSV");
  });
});
