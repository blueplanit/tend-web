import { describe, expect, it } from "vitest";
import { readForm, type TypedDebt } from "./debt-payoff-form";

const VISA: TypedDebt = {
  id: "visa",
  name: "Visa",
  balance: "$3,180.50",
  apr: "24%",
  minimumPayment: "95",
  interestType: "compounds-daily",
};

describe("readForm", () => {
  it("gives the payoff maths the numbers, with the APR as a fraction", () => {
    expect(readForm([VISA], "520")).toEqual({
      debtErrors: {},
      input: {
        debts: [
          { id: "visa", balance: 3180.5, apr: 0.24, minimumPayment: 95, interestType: "compounds-daily" },
        ],
        monthlyAmount: 520,
      },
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
  ])("names the field for %s, and gives no numbers", (_label, change, errors) => {
    const reading = readForm([{ ...VISA, ...change }, { ...VISA, id: "loan" }], "520");

    expect(reading.debtErrors).toEqual({ visa: errors });
    expect(reading.input).toBeNull();
  });

  it.each(["0", "-1", "lots", "24%"])("names the monthly amount %j as invalid, and gives no numbers", (amount) => {
    expect(readForm([VISA], amount)).toEqual({
      debtErrors: {},
      monthlyAmountError: "invalid",
      input: null,
    });
  });

  it.each([
    ["0", 0],
    ["100", 1],
  ])("accepts an APR of %s", (apr, fraction) => {
    expect(readForm([{ ...VISA, apr }], "520").input?.debts[0].apr).toBe(fraction);
  });

  it.each([
    ["1234567.89", 1234567.89],
    ["1,234,567", 1234567],
    [" $ 40 ", 40],
    [".5", 0.5],
    ["12.", 12],
  ])("reads the amount %j", (text, value) => {
    expect(readForm([{ ...VISA, balance: text }], text).input).toMatchObject({
      debts: [{ balance: value }],
      monthlyAmount: value,
    });
  });

  // The page shows no message for these until the reader leaves the field.
  it.each(["", "  ", "$", ".", "3,", "3,1", "3,18", "1,234,5"])(
    "names the unfinished amount %j as incomplete",
    (text) => {
      expect(readForm([{ ...VISA, balance: text }], text)).toEqual({
        debtErrors: { visa: { balance: "incomplete" } },
        monthlyAmountError: "incomplete",
        input: null,
      });
    },
  );

  it("leaves out a wholly blank debt, so a new debt does not hide the results", () => {
    const blank: TypedDebt = { ...VISA, id: "new", name: " ", balance: "", apr: " ", minimumPayment: "" };

    const reading = readForm([VISA, blank], "520");

    expect(reading.debtErrors).toEqual({});
    expect(reading.input?.debts.map(({ id }) => id)).toEqual(["visa"]);
  });

  it("names the empty fields of a debt with a name and no numbers, and gives no numbers", () => {
    const named: TypedDebt = { ...VISA, id: "loan", name: "Loan", balance: "", apr: "", minimumPayment: "" };

    expect(readForm([VISA, named], "520")).toEqual({
      debtErrors: { loan: { balance: "incomplete", apr: "incomplete", minimumPayment: "incomplete" } },
      input: null,
    });
  });

  it("gives no numbers when every debt is blank", () => {
    const blank: TypedDebt = { ...VISA, name: "", balance: "", apr: "", minimumPayment: "" };

    expect(readForm([blank], "520")).toEqual({ debtErrors: {}, input: null });
  });
});
