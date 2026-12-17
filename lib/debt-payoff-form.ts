import type { InterestType, PayoffDebt } from "./debt-payoff";

// Reads what the reader typed into the debt payoff calculator. Pure, so it needs no browser.

export const MAXIMUM_DEBTS = 10;

const NUMBER_FIELDS = ["balance", "apr", "minimumPayment"] as const;
export type DebtNumberField = (typeof NUMBER_FIELDS)[number];

// One debt as typed. The APR is a percentage: "24" is 24%.
export type TypedDebt = { id: string; name: string; interestType: InterestType } & Record<
  DebtNumberField,
  string
>;

// "incomplete" is an empty field, or a number that the reader can still finish, such as "3,1".
// "invalid" is a value that the calculator cannot use.
export type ValueError = "incomplete" | "invalid";

export type DebtErrors = Partial<Record<DebtNumberField, ValueError>>;

export type FormReading = {
  // The errors of each debt, by debt id. A debt with no errors has no key.
  debtErrors: Record<string, DebtErrors>;
  monthlyAmountError?: ValueError;
  // The numbers for the payoff maths, or null until every value is usable.
  input: { debts: PayoffDebt[]; monthlyAmount: number } | null;
};

// 3180, 3180.50, .5 or 12. with no commas.
const PLAIN_NUMBER = /^(\d+\.?\d*|\.\d+)$/;
// 3,180 or 3,180.50. A comma only separates thousands, so "3,50" is never read as 350.
const GROUPED_NUMBER = /^\d{1,3}(,\d{3})+(\.\d*)?$/;
// An empty field, a lone point, or a comma group that still needs digits.
const UNFINISHED_NUMBER = /^(\.?|\d{1,3}(,\d{3})*,\d{0,2})$/;

// What one kind of field accepts: its own sign, which the reader can leave out, and its range.
type NumberRule = { sign: RegExp; isInRange: (value: number) => boolean };

const DOLLARS: NumberRule = { sign: /^\$\s*/, isInRange: (value) => value > 0 };
const PERCENT: NumberRule = { sign: /\s*%$/, isInRange: (value) => value <= 100 };

const RULES: Record<DebtNumberField, NumberRule> = {
  balance: DOLLARS,
  apr: PERCENT,
  minimumPayment: DOLLARS,
};

// Reads one number, with or without the sign of its field. Any other sign is invalid.
function readNumber(text: string, { sign, isInRange }: NumberRule): number | ValueError {
  const digits = text.trim().replace(sign, "");
  if (UNFINISHED_NUMBER.test(digits)) return "incomplete";
  if (!PLAIN_NUMBER.test(digits) && !GROUPED_NUMBER.test(digits)) return "invalid";
  const value = Number(digits.replaceAll(",", ""));
  return Number.isFinite(value) && isInRange(value) ? value : "invalid";
}

// A debt with no name and no numbers yet, such as a new one. The calculator leaves it out.
function isBlank(debt: TypedDebt) {
  return debt.name.trim() === "" && NUMBER_FIELDS.every((field) => debt[field].trim() === "");
}

// The monthly amount: the reader's own, or the one that they try with the example.
export function readMonthlyAmount(text: string) {
  return readNumber(text, DOLLARS);
}

export function readForm(typedDebts: readonly TypedDebt[], monthlyAmountText: string): FormReading {
  const debtErrors: Record<string, DebtErrors> = {};
  const debts: PayoffDebt[] = [];

  for (const typed of typedDebts) {
    if (isBlank(typed)) continue;
    const { id, interestType } = typed;
    const numbers = { balance: 0, apr: 0, minimumPayment: 0 };
    const errors: DebtErrors = {};
    for (const field of NUMBER_FIELDS) {
      const result = readNumber(typed[field], RULES[field]);
      if (typeof result === "number") numbers[field] = result;
      else errors[field] = result;
    }
    if (Object.keys(errors).length > 0) debtErrors[id] = errors;
    else debts.push({ id, interestType, ...numbers, apr: numbers.apr / 100 });
  }

  const monthlyAmount = readMonthlyAmount(monthlyAmountText);
  if (typeof monthlyAmount === "string") {
    return { debtErrors, monthlyAmountError: monthlyAmount, input: null };
  }
  const isReady = debts.length > 0 && Object.keys(debtErrors).length === 0;
  return { debtErrors, input: isReady ? { debts, monthlyAmount } : null };
}
