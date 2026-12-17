import { describe, expect, it } from "vitest";
import { readDebts, readMonthlyAmount, type TypedDebt } from "./debt-payoff-form";

const VISA: TypedDebt = {
  id: "visa",
  name: "Visa",
  balance: "$3,180.50",
  apr: "24%",
  minimumPayment: "95",
  interestType: "compounds-daily",
};

describe("readDebts", () => {
  it("gives the payoff maths the numbers, with the APR as a fraction", () => {
    expect(readDebts([VISA])).toEqual({
      debtErrors: {},
      debts: [{ id: "visa", balance: 3180.5, apr: 0.24, minimumPayment: 95, interestType: "compounds-daily" }],
    });
  });

  it.each([
    ["a negative balance", { balance: "-5" }, { balance: "invalid" }],
    ["a zero balance", { balance: "0" }, { balance: "invalid" }],
    ["a balance in words", { balance: "about 500" }, { balance: "invalid" }],
    ["a balance with two decimal points", { balance: "1.2.3" }, { balance: "invalid" }],
    ["a balance in scientific notation", { balance: "1e5" }, { balance: "invalid" }],
    ["a balance too long for a number", { balance: "9".repeat(400) }, { balance: "invalid" }],
    ["a comma as the decimal point", { balance: "3.180,50" }, { balance: "invalid" }],
    ["a balance with a percent sign", { balance: "24%" }, { balance: "invalid" }],
    ["an APR with a dollar sign", { apr: "$5" }, { apr: "invalid" }],
    ["a negative APR", { apr: "-1" }, { apr: "invalid" }],
    ["an APR above 100", { apr: "100.01" }, { apr: "invalid" }],
    ["a zero minimum payment", { minimumPayment: "0" }, { minimumPayment: "invalid" }],
    ["two wrong fields", { balance: "-5", apr: "101" }, { balance: "invalid", apr: "invalid" }],
  ])("names the field for %s, and leaves out that debt only", (_label, change, errors) => {
    const reading = readDebts([{ ...VISA, ...change }, { ...VISA, id: "loan" }]);

    expect(reading.debtErrors).toEqual({ visa: errors });
    expect(reading.debts.map(({ id }) => id)).toEqual(["loan"]);
  });

  it.each([
    ["0", 0],
    ["100", 1],
  ])("accepts an APR of %s", (apr, fraction) => {
    expect(readDebts([{ ...VISA, apr }]).debts[0].apr).toBe(fraction);
  });

  it.each([
    ["1234567.89", 1234567.89],
    ["1,234,567", 1234567],
    [" $ 40 ", 40],
    [".5", 0.5],
    ["12.", 12],
  ])("reads the amount %j", (text, value) => {
    expect(readDebts([{ ...VISA, balance: text }]).debts).toMatchObject([{ balance: value }]);
    expect(readMonthlyAmount(text)).toBe(value);
  });

  // The page shows no message for these until the reader leaves the field.
  it.each(["", "  ", "$", ".", "3,", "3,1", "3,18", "1,234,5"])(
    "names the unfinished amount %j as incomplete",
    (text) => {
      expect(readDebts([{ ...VISA, balance: text }])).toEqual({
        debtErrors: { visa: { balance: "incomplete" } },
        debts: [],
      });
      expect(readMonthlyAmount(text)).toBe("incomplete");
    },
  );

  it("leaves out a wholly blank debt with no error, so a new debt shows no message", () => {
    const blank: TypedDebt = { ...VISA, id: "new", name: " ", balance: "", apr: " ", minimumPayment: "" };

    const reading = readDebts([VISA, blank]);

    expect(reading.debtErrors).toEqual({});
    expect(reading.debts.map(({ id }) => id)).toEqual(["visa"]);
  });

  it("names the empty fields of a debt with a name and no numbers, and keeps the other debt", () => {
    const named: TypedDebt = { ...VISA, id: "loan", name: "Loan", balance: "", apr: "", minimumPayment: "" };

    const reading = readDebts([VISA, named]);

    expect(reading.debtErrors).toEqual({
      loan: { balance: "incomplete", apr: "incomplete", minimumPayment: "incomplete" },
    });
    expect(reading.debts.map(({ id }) => id)).toEqual(["visa"]);
  });
});

describe("readMonthlyAmount", () => {
  it.each(["0", "-1", "lots", "24%"])("names %j as invalid", (text) => {
    expect(readMonthlyAmount(text)).toBe("invalid");
  });
});
