import type { InterestType } from "./debt-payoff";

// The types of debt in the "Type of debt" menu of the debt snowball calculator, in menu order.
// The reader picks the type that they know. The type sets the interest type of the plan.
// The debt payoff calculator has no types of debt. Its reader picks the interest type.
export const DEBT_TYPES = [
  "creditCard",
  "storeCard",
  "carLoan",
  "studentLoan",
  "personalLoan",
  "mortgage",
  "otherLoan",
] as const;
export type DebtType = (typeof DEBT_TYPES)[number];

// A new debt in the form compounds daily (components/tools/debt-payoff-form.tsx). So does this type.
export const DEFAULT_DEBT_TYPE: DebtType = "creditCard";

// Sources: CFPB (car loans, mortgages), studentaid.gov (federal student loans). The CFPB has no
// page that says how personal loans add interest. Most add simple interest, and some use
// precomputed interest, which the plan does not model. "Other loan" has no source.
const INTEREST_TYPES_BY_DEBT_TYPE: Record<DebtType, InterestType> = {
  creditCard: "compounds-daily",
  storeCard: "compounds-daily",
  carLoan: "simple-daily",
  studentLoan: "simple-daily",
  personalLoan: "simple-daily",
  mortgage: "simple-daily",
  otherLoan: "simple-daily",
};

export function interestTypeOf(type: DebtType): InterestType {
  return INTEREST_TYPES_BY_DEBT_TYPE[type];
}
