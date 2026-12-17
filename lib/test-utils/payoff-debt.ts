import type { PayoffDebt } from "../debt-payoff";

// One debt for a test of the payoff maths. The APR is a fraction: 0.24 is 24%.
export function debt(
  id: string,
  balance: number,
  apr: number,
  minimumPayment: number,
  interestType: PayoffDebt["interestType"] = "compounds-daily",
): PayoffDebt {
  return { id, balance, apr, minimumPayment, interestType };
}
