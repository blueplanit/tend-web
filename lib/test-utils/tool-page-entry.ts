import type { DebtPayoffCopy } from "../tool-pages";

// A valid Tool Page for the tests. The copy is test copy. tend-marketing owns the page copy.
export const DEBT_PAYOFF_COPY: DebtPayoffCopy = {
  meta: {
    title: "Debt payoff calculator",
    description: "Compare two payoff orders: smallest balance first and highest rate first.",
  },
  intro: {
    heading: "Debt payoff calculator",
    body: "Compare two ways to order your extra payments. See the debt-free date and the total interest of each one.",
  },
  example: {
    label: "Example: three debts",
    debts: [
      { name: "Credit card", balance: 3200, apr: 24, minimumPayment: 95, interestType: "compounds-daily" },
      { name: "Store card", balance: 900, apr: 19, minimumPayment: 35, interestType: "compounds-daily" },
      { name: "Car loan", balance: 6500, apr: 7.2, minimumPayment: 180, interestType: "simple-daily" },
    ],
    monthlyAmount: 450,
  },
  labels: {
    fields: {
      debts: "Your debts",
      debt: "Debt {number}",
      name: "Name (optional)",
      balance: "Balance",
      apr: "APR",
      minimumPayment: "Minimum payment",
      interestType: "Interest",
      compoundsDaily: "Compounds daily (most credit cards)",
      simpleDaily: "Simple daily (most loans)",
      monthlyAmount: "Monthly amount for all debts",
      monthlyAmountHelp: "The total you can pay each month, minimum payments included.",
      addDebt: "Add a debt",
      removeDebt: "Remove {name}",
      enterOwnDebts: "Enter my own debts",
      returnToOwnDebts: "Back to my debts",
      seeExample: "See the example again",
    },
    results: {
      heading: "Results",
      smallestFirst: "Smallest balance first",
      smallestFirstNote: "Also called the snowball method.",
      highestRateFirst: "Highest rate first",
      highestRateFirstNote: "Also called the avalanche method.",
      debtFreeDate: "Debt-free in",
      months: "Months",
      totalInterest: "Total interest",
      neverFinishes: "Not within 600 months",
      exampleNote: "These are the results of the example.",
    },
    betaPrompt: {
      text: "Keep this plan up to date as you pay.",
      link: "Get the Tend beta",
    },
    messages: {
      incomplete: "Fill in each debt and the monthly amount to see the results.",
      invalidBalance: "Enter a balance above 0, such as 1,200.",
      invalidApr: "Enter an APR from 0 to 100, such as 19.9.",
      invalidMinimumPayment: "Enter a minimum payment above 0, such as 35.",
      invalidMonthlyAmount: "Enter a monthly amount above 0, such as 450.",
      debtLimit: "The calculator takes up to 10 debts.",
      belowMinimums: "This monthly amount is below the minimum payments. The results use the minimums: {minimums} a month.",
      neverFinishes: "In at least one order, these payments do not clear the debts within 600 months. The interest adds up faster than the payments, or close to it.",
      sameOrder: "Both orders are the same for these debts, so the results are the same.",
      sameInterest: "Both orders cost the same interest.",
      highestRateCostsLess: "Highest rate first costs {amount} less interest.",
      smallestCostsLess: "Smallest balance first costs {amount} less interest.",
    },
  },
  assumptions: {
    heading: "How we calculate this",
    items: [
      "We add interest once a month, from the daily rate.",
      "Each minimum payment stays the same as entered.",
      "There are no new charges and no fees.",
      "Each month pays every minimum first. The rest goes to the first debt in the order, then to the next one.",
      "The calculation stops after 600 months.",
    ],
  },
  faq: {
    heading: "Questions",
    items: [
      { question: "What is the snowball method?", answer: "You pay extra on the smallest balance first." },
      { question: "What is the avalanche method?", answer: "You pay extra on the highest rate first." },
    ],
  },
  cta: {
    heading: "Run this on your own debts",
    body: "Tend compares the same two orders on the debts in your garden.",
  },
};

export const TOOL_PAGE_FIELDS = {
  slug: "debt-payoff-calculator",
  tool: "debt-payoff",
  publishDate: "2026-12-10",
  lastReviewed: "2026-12-12",
  copy: DEBT_PAYOFF_COPY,
};
