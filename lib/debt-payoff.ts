// The payoff maths of the debt payoff calculator. Pure: no browser, no network, no clock.
//
// This is a port of the Tend app's payoff maths. The source is
// tend/TendShared/src/commonMain/kotlin/com/blueplanit/tend/core/PaymentPlan.kt:
// PlanOrder.ordered, PaymentPlan.allocate, OrderAdvisor.simulate and OrderAdvisor.compare.
// Change both together, so a reader who installs Tend sees the same numbers.
//
// Tend also recommends an order. This module does not: the page gives education, not advice.

export const INTEREST_TYPES = ["compounds-daily", "simple-daily"] as const;
export type InterestType = (typeof INTEREST_TYPES)[number];

export type PayoffDebt = {
  id: string;
  balance: number;
  // A fraction: 0.24 is 24%.
  apr: number;
  minimumPayment: number;
  interestType: InterestType;
};

export type PayoffOutcome = {
  // Months until every debt is cleared, or MAXIMUM_MONTHS when the plan never finishes.
  months: number;
  // Total interest, rounded to cents.
  interest: number;
  // False when the plan does not clear every debt within MAXIMUM_MONTHS.
  finishes: boolean;
  // The month that clears each debt, or null. The debts are in payoff order, so the first
  // month is Tend's firstClearMonth.
  clearMonths: ClearMonth[];
};

export type ClearMonth = { id: string; month: number | null };

export const PAYOFF_ORDERS = ["smallestFirst", "highestRateFirst"] as const;
export type PayoffOrder = (typeof PAYOFF_ORDERS)[number];

export type PayoffComparison = Record<PayoffOrder, PayoffOutcome> & {
  // Interest that highest rate first saves. Negative when smallest balance first costs less.
  interestDifference: number;
  sameOrder: boolean;
  // The minimums as Tend totals them, before the first month's interest.
  minimumsTotal: number;
  // How the first month splits the monthly amount, after its interest. The two make up the
  // amount. An amount below the minimums all goes to them, so its extra is 0.
  firstMonth: { minimums: number; extra: number };
  // The monthly amount does not cover the minimums. The plan pays the minimums anyway.
  isBelowMinimums: boolean;
};

export const MAXIMUM_MONTHS = 600;

// A balance this small counts as cleared.
export const CLEARED = 0.005;

// Tend compares exact decimals. A binary sum can be a little too high: 0.1 + 0.2 is
// above 0.3. This share of the sum is more than that error, and far less than a cent.
export const BINARY_ERROR = 1e-14;

// Rounds half a cent up, as Tend's decimal type does. value * 100 alone can fall just
// below the half: 1.005 * 100 is 100.49999999999999. Fifteen digits remove that error.
export function toCents(value: number) {
  return Math.round(Number((value * 100).toPrecision(15))) / 100;
}

// Smallest balance first. On a tie, the higher APR first.
export function smallestBalanceOrder(debts: readonly PayoffDebt[]): PayoffDebt[] {
  return [...debts].sort((a, b) => a.balance - b.balance || b.apr - a.apr);
}

// Highest APR first. On a tie, the smaller balance first.
export function highestRateOrder(debts: readonly PayoffDebt[]): PayoffDebt[] {
  return [...debts].sort((a, b) => b.apr - a.apr || a.balance - b.balance);
}

// Splits one month's amount. `debts` is in payoff order. The result holds one payment per
// debt, in the same order. Each debt gets its minimum, or its balance if that is smaller.
// The rest goes to the first debt. What that debt cannot use spills to the next one.
export function allocateMonth(
  debts: readonly Pick<PayoffDebt, "balance" | "minimumPayment">[],
  monthlyAmount: number,
): number[] {
  const payments = debts.map((debt) => Math.min(debt.minimumPayment, debt.balance));
  let extra = monthlyAmount - payments.reduce((total, payment) => total + payment, 0);
  for (const [index, debt] of debts.entries()) {
    if (extra <= 0) break;
    const give = Math.min(debt.balance - payments[index], extra);
    payments[index] += give;
    extra -= give;
  }
  return payments;
}

export function monthlyInterest(balance: number, { apr, interestType }: PayoffDebt) {
  return interestType === "compounds-daily"
    ? balance * ((1 + apr / 365) ** (365 / 12) - 1)
    : (balance * apr) / 12;
}

// What the first month's payments can go to: the balance and its first interest.
export function firstMonthBalance(debt: PayoffDebt) {
  return debt.balance + monthlyInterest(debt.balance, debt);
}

// The first month's minimum. A minimum above the balance also pays the first interest.
export function firstMonthMinimum(debt: PayoffDebt) {
  return Math.min(debt.minimumPayment, firstMonthBalance(debt));
}

// Runs the plan month by month. `order` holds the debts in payoff order.
// Each month, interest is added first. Then the plan pays.
export function simulatePayoff(order: readonly PayoffDebt[], monthlyAmount: number): PayoffOutcome {
  const balances = order.map((debt) => debt.balance);
  let interest = 0;
  const clearMonths: ClearMonth[] = order.map(({ id }) => ({ id, month: null }));

  for (let month = 1; month <= MAXIMUM_MONTHS; month++) {
    for (const [index, debt] of order.entries()) {
      if (balances[index] <= 0) continue;
      const accrued = monthlyInterest(balances[index], debt);
      balances[index] += accrued;
      interest += accrued;
    }

    const open = order.flatMap((debt, index) =>
      balances[index] > CLEARED
        ? [{ index, balance: balances[index], minimumPayment: debt.minimumPayment }]
        : [],
    );
    for (const [position, payment] of allocateMonth(open, monthlyAmount).entries()) {
      const { index } = open[position];
      balances[index] = Math.max(0, balances[index] - payment);
    }

    for (const [index, clear] of clearMonths.entries()) {
      if (clear.month === null && balances[index] <= CLEARED) clear.month = month;
    }
    if (balances.every((balance) => balance <= CLEARED)) {
      return { months: month, interest: toCents(interest), finishes: true, clearMonths };
    }
  }
  return { months: MAXIMUM_MONTHS, interest: toCents(interest), finishes: false, clearMonths };
}

// Runs both orders on the same debts and the same monthly amount.
export function comparePayoffOrders(
  debts: readonly PayoffDebt[],
  monthlyAmount: number,
): PayoffComparison {
  const open = debts.filter((debt) => debt.balance > 0);
  const smallest = smallestBalanceOrder(open);
  const highest = highestRateOrder(open);
  const smallestFirst = simulatePayoff(smallest, monthlyAmount);
  const highestRateFirst = simulatePayoff(highest, monthlyAmount);
  const minimums = open.reduce((total, debt) => total + Math.min(debt.minimumPayment, debt.balance), 0);
  const minimumsWithInterest = open.reduce((total, debt) => total + firstMonthMinimum(debt), 0);
  const extra = toCents(Math.max(0, monthlyAmount - minimumsWithInterest));
  return {
    smallestFirst,
    highestRateFirst,
    interestDifference: toCents(smallestFirst.interest - highestRateFirst.interest),
    sameOrder: smallest.every((debt, index) => debt.id === highest[index].id),
    minimumsTotal: toCents(minimums),
    firstMonth: { minimums: toCents(monthlyAmount - extra), extra },
    isBelowMinimums: minimums - monthlyAmount > minimums * BINARY_ERROR,
  };
}

// The amount that the calculator offers to add to the monthly amount.
const ADDED_AMOUNT = 50;

// A higher monthly amount to offer, and how much more it is. Below the minimums, the plan
// pays the minimums. So ADDED_AMOUNT goes on top of them, and the reader adds more than that.
export function raiseMonthlyAmount(monthlyAmount: number, minimumsTotal: number) {
  const raised = toCents(Math.max(monthlyAmount, minimumsTotal) + ADDED_AMOUNT);
  return { monthlyAmount: raised, added: toCents(raised - monthlyAmount) };
}
