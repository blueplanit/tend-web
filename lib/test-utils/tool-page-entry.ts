import type { DebtPayoffCopy, DebtSnowballCopy } from "../tool-pages";

// A valid Tool Page for the tests. The copy is test copy. tend-marketing owns the page copy.
export const DEBT_PAYOFF_COPY: DebtPayoffCopy = {
  meta: {
    title: "Debt payoff calculator",
    description: "Compare two payoff orders: smallest balance first and highest rate first.",
  },
  intro: {
    heading: "Debt payoff calculator",
    body: "Compare two ways to pay off your debts.",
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
      name: "Debt name (optional)",
      balance: "Balance",
      apr: "APR",
      minimumPayment: "Min. a month",
      interestType: "Type of debt",
      compoundsDaily: "Credit card",
      simpleDaily: "Loan",
      interestHelp: {
        button: "How credit card and loan interest differ",
        note: "Most credit cards add interest to interest every day. Most loans do not.",
      },
      monthlyAmount: "Monthly payment for all debts combined",
      monthlyAmountSlider: "Monthly payment for all debts combined, slider",
      monthlyAmountHelp: {
        button: "What to include in the monthly payment",
        note: "The total you plan to pay toward all your debts each month, including minimum payments.",
        exampleNote: "What this example pays on all three debts each month, including minimum payments.",
      },
      monthlyAmountHint: "Include your minimum payments.",
      minimumsAndExtra: "{minimums} minimums + {extra} extra",
      minimumsOnly: "{minimums} minimums, nothing extra",
      belowMinimums: "Below the {minimums} minimums. While the minimums are higher, the results use them instead.",
      addDebt: "Add a debt",
      removeDebt: "Remove {name}",
      exampleDebt: "{apr} APR, {minimum} minimum",
      enterOwnDebts: "Use my own debts",
      returnToOwnDebts: "Back to my debts",
      seeExample: "See example",
      privacyNote: "Your numbers stay in this browser.",
    },
    results: {
      heading: "Results",
      exampleNote: "Example, not your numbers",
      leftOut: "Not in these results yet: {debts}.",
      orders: "Payoff order to show",
      smallestFirst: "Smallest balance first",
      smallestFirstNote: "Snowball",
      highestRateFirst: "Highest rate first",
      highestRateFirstNote: "Avalanche",
      debtFreeDate: "Debt-free date",
      totalInterest: "Total interest",
      neverFinishes: "Not within 600 months",
      extraGoesTo: "Your extra {extra} goes to {debt} first.",
      exampleExtraGoesTo: "The extra {extra} goes to {debt} first.",
      noExtra: "Every payment goes to the minimums until a debt clears.",
      oneDebtAmount: "Up to {amount} a month goes to this debt.",
      cleared: "Cleared",
      clearedList: "When each debt clears",
      moreEachMonth: "{more} more a month finishes {months} sooner.",
      moreEachMonthSameDate: "{more} more a month finishes in the same month.",
      addMore: "Add {more}",
    },
    messages: {
      incomplete: {
        heading: "Your results show here as you type",
        body: "Add a balance, an APR and a minimum payment for one debt, and your monthly payment for all debts.",
      },
      invalidBalance: "Enter a balance above 0, such as 1,200.",
      invalidApr: "Enter an APR from 0 to 100, such as 19.9.",
      invalidMinimumPayment: "Enter a minimum payment above 0, such as 35.",
      invalidMonthlyAmount: "Enter a monthly payment above 0, such as 450.",
      debtLimit: "The calculator takes up to 10 debts.",
      neverFinishes: {
        heading: "These payments do not clear the debts within 600 months",
        body: "Interest adds up as fast as the payments, or close to it. Try a higher monthly payment.",
      },
      oneOrderFinishes: "Only one order clears the debts within 600 months",
      oneDebt: {
        heading: "Debt-free in {date}",
        body: "That is {months}, with {interest} total interest. Add another debt to compare two orders.",
      },
      sameOrder: {
        heading: "Both orders are the same for these debts",
        body: "Debt-free in {date} ({months}), with {interest} total interest.",
      },
      sameInterest: "Same interest either way",
      lessInterest: "{amount} less interest",
      highestRateCostsLess: "Paying highest rate first vs. smallest balance first",
      smallestCostsLess: "Paying smallest balance first vs. highest rate first",
    },
  },
  secondaryCta: {
    heading: "Keep this plan up to date as you pay",
    body: "Join the waitlist to beta test the Tend app.",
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
    heading: "See your debts as a garden",
    body: "In Tend, each debt is a weed in Pippy's garden. Each payment cuts it back, because you then owe less.",
  },
};

export const TOOL_PAGE_FIELDS = {
  slug: "debt-payoff-calculator",
  tool: "debt-payoff",
  publishDate: "2026-12-10",
  lastReviewed: "2026-12-12",
  copy: DEBT_PAYOFF_COPY,
};

// The debt fields of the debt snowball calculator: the shared labels, with a "Type of debt" menu in
// place of the two interest choices. The type names, the two interest lines and the help note are
// from issue #47.
// The two labels are taken out only, so they have no use.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const { compoundsDaily, simpleDaily, ...sharedFields } = DEBT_PAYOFF_COPY.labels.fields;
const DEBT_SNOWBALL_FIELDS: DebtSnowballCopy["labels"]["fields"] = {
  ...sharedFields,
  interestType: "Type of debt",
  debtTypes: {
    creditCard: "Credit card",
    storeCard: "Store card",
    carLoan: "Car loan",
    studentLoan: "Student loan",
    personalLoan: "Personal loan",
    mortgage: "Mortgage",
    otherLoan: "Other loan",
  },
  interestNotes: {
    compoundsDaily: "Interest is added every day, and it earns interest too.",
    simpleDaily: "Interest on the balance only, not on past interest.",
  },
  interestHelp: {
    button: "How interest works for each type of debt",
    note: "Credit cards and store cards add interest every day, and that interest earns interest too. Car loans, student loans and mortgages usually charge interest on the balance only.",
  },
};

// A valid debt snowball calculator page for the tests. The example is the Brief's
// (tend-marketing seo-aeo/content/debt-snowball-calculator/brief.md). The copy is test copy.
export const DEBT_SNOWBALL_COPY: DebtSnowballCopy = {
  meta: {
    title: "Debt snowball calculator",
    description: "See the month each debt is paid off with the snowball method, smallest balance first.",
  },
  intro: {
    heading: "Debt snowball calculator",
    body: "The snowball pays off the smallest balance first, then moves its payment to the next debt.",
  },
  readMore: { label: "How to make a debt payoff plan", href: "/blog/debt-payoff-plan" },
  example: {
    label: "Example: three credit cards",
    debts: [
      { name: "Card A", balance: 1000, apr: 24, minimumPayment: 40, interestType: "compounds-daily" },
      { name: "Card B", balance: 3000, apr: 20, minimumPayment: 90, interestType: "compounds-daily" },
      { name: "Card C", balance: 6000, apr: 18, minimumPayment: 180, interestType: "compounds-daily" },
    ],
    monthlyAmount: 500,
    changes: [
      { type: "minimumsOnly", startMonth: 3, length: 2 },
      { type: "oneTimeExtra", startMonth: 6, amount: 1000 },
    ],
  },
  labels: {
    fields: DEBT_SNOWBALL_FIELDS,
    summary: {
      exampleTag: "Example",
      debtFreeDate: "Debt-free in {date}",
      monthsAndInterest: "{months} · {interest} interest",
      neverFinishes: "Not paid off within 600 months",
    },
    results: {
      heading: "Your snowball plan",
      exampleHeading: "The example plan",
      summaryHeading: "Summary",
      summaryMonthsAndInterest: "{months} · {interest} total interest paid",
      summaryAdjustedMonthsNote: "This estimate accounts for the adjusted months.",
      estimateNote: "These results are estimates. Your real numbers can differ.",
      leftOut: "Not in these results yet: {debts}.",
      paidOffList: "When each debt is paid off",
      paidOff: "{name} paid off: month {month}",
      notPaidOff: "{name}: not paid off within 600 months",
      minimumsOnly: {
        heading: "If you paid only the minimums",
        detail: "{months} · {interest} total interest paid",
        comparison: "Compared with your snowball: {months} longer · {amount} more interest",
        later: "That is {months} later than the snowball, and {amount} more in interest.",
        sameMonth: "Compared with your snowball: same payoff month · {amount} more interest",
        same: "Compared with your snowball: same payoff month and interest.",
        neverFinishes: "The debts are not paid off within 600 months.",
      },
      highestRateFirst: {
        result: "Paying the highest rate first would cost {interest} and finish {finish}.",
        lessInterest: "{amount} less",
        moreInterest: "{amount} more",
        sameInterest: "the same",
        sooner: "{months} sooner",
        later: "{months} later",
        sameMonth: "in the same month",
        sameOrder: "Paying the highest rate first gives the same order for these debts.",
        onlyHighestFinishes:
          "Paying the highest rate first, the payoff date is {date}. The snowball does not pay off the debts within 600 months.",
        onlySnowballFinishes:
          "Paying the highest rate first, the debts are not paid off within 600 months. The snowball's payoff date is {date}.",
        neitherFinishes: "Paying the highest rate first, the debts are not paid off within 600 months either.",
        link: { label: "Compare both orders", href: "/tools/debt-payoff-calculator" },
      },
    },
    adjustMonths: {
      heading: "Adjust specific months",
      body: "Pay only the minimums, pay a different amount, or add a one-time extra in any month.",
      optional: "Optional",
      hint: "Choose a month to change it.",
      months: "Months of the plan",
      payment: "{amount} in all",
      afterPlan: "After the last payment",
      paidOff: "{debts} paid off",
      paidOffKey: "A dot marks a month that pays off a debt.",
      usualPlan: "The usual plan",
      chips: {
        span: "{from} to {to}",
        minimumsOnly: "{months}: minimums only",
        differentAmount: "{months}: {amount} a month",
        oneTimeExtra: "{month}: {amount} extra",
        remove: "Remove {change}",
      },
      limit: "You can make up to 10 plan changes. Remove one to add another.",
      sheet: {
        choice: "How this month pays",
        planNote: "{amount} for all debts",
        planMinimumsNote: "About {amount}, the minimums, because the amount you set is below them.",
        minimumsOnlyNote: "About {amount}, the minimums. The usual plan starts again after.",
        differentAmountNote: "When your pay is lower or higher.",
        amount: "Amount each month",
        length: "Number of months",
        fewerMonths: "One month less",
        moreMonths: "One month more",
        extraNote: "Such as a tax refund or a bonus. It goes to the smallest balance.",
        invalidAmount: "Enter an amount, such as 300.",
        minimumsHelp: "Minimums in {month}: {amount}",
        belowMinimums: "{amount} is below the minimums of {minimums}, so the plan pays the minimums.",
        useMinimumsOnly: "Pay only the minimums instead",
        close: "Close",
        done: "Done",
      },
      notes: {
        raisedOne: "{month} uses the minimums, because the amount you set is below them.",
        raisedMany: "{count} months use the minimums, because the amount you set is below them.",
        lateFees: "Paying less than the minimum can add late fees and a higher rate. This tool doesn't show them.",
        noEffect: "These adjusted months come after the last payment, so they change nothing: {months}.",
      },
      result: {
        result: "With your adjusted months, the payoff date is {date}, with {interest} in total interest.",
        comparison: "That is {finish} the plan without them, and {interest}.",
        sooner: "{months} sooner than",
        later: "{months} later than",
        sameMonth: "the same payoff month as",
        lessInterest: "{amount} less in interest",
        moreInterest: "{amount} more in interest",
        sameInterest: "the same interest",
        same: "That is the same as the plan without them.",
        baseNeverFinishes: "The plan without them does not pay off the debts within 600 months.",
        neverFinishes: "With your adjusted months, the debts are not paid off within 600 months.",
      },
    },
    charts: {
      monthAxis: "Months from now",
      now: "Now",
      balance: {
        sooner: "Debt-free {months} sooner than with minimums only",
        sameMonth: "Debt-free in the same month as with minimums only",
        minimumsNeverFinish: "Minimums only do not pay off these debts within 600 months",
        neverFinishes: "These payments do not pay off the debts within 600 months",
        axis: "Total balance",
        snowball: "Snowball",
        minimumsOnly: "Minimums only",
        adjustedMonths: "Adjusted months",
        minimumsLineEnd: "Month {month}",
        minimumsLineNoEnd: "Not $0 in 600 months",
        start: "Total balance now: {amount}.",
        snowballEnd: "With the snowball, the total balance is $0 in month {month}.",
        snowballNoEnd: "With the snowball, the total balance is not $0 within 600 months.",
        minimumsEnd: "With minimums only, the total balance is $0 in month {month}.",
        minimumsNoEnd: "With minimums only, the total balance is not $0 within 600 months.",
      },
      payments: {
        rollover: "When {first} is paid off, its payment moves to {next}",
        title: "What the plan pays each month, by debt",
        axis: "Paid each month",
        stage: "{months}: {payments}",
        adjustedStage: "{months}, {change}: {payments}",
      },
      monthRange: "Months {first} to {last}",
      oneMonth: "Month {month}",
      adjustedMonth: "{months}: {change}",
      changes: {
        minimumsOnly: "minimums only",
        differentAmount: "a different amount",
        oneTimeExtra: "a one-time extra",
      },
    },
    messages: {
      incomplete: DEBT_PAYOFF_COPY.labels.messages.incomplete,
      invalidBalance: DEBT_PAYOFF_COPY.labels.messages.invalidBalance,
      invalidApr: DEBT_PAYOFF_COPY.labels.messages.invalidApr,
      invalidMinimumPayment: DEBT_PAYOFF_COPY.labels.messages.invalidMinimumPayment,
      invalidMonthlyAmount: DEBT_PAYOFF_COPY.labels.messages.invalidMonthlyAmount,
      debtLimit: DEBT_PAYOFF_COPY.labels.messages.debtLimit,
      neverFinishes: {
        heading: "These payments do not pay off the debts within 600 months",
        body: "Interest adds up as fast as the payments, or close to it.",
      },
    },
    keepPlan: {
      print: "Print a checklist",
      download: "Download CSV",
      changes: {
        minimumsOnly: "Minimums only",
        differentAmount: "Different amount",
        oneTimeExtra: "One-time extra",
        raised: "(raised to the minimums)",
      },
      printout: {
        method: "{amount} a month, smallest balance first (snowball).",
        adjustedNote: "{mark} marks an adjusted month.",
        month: "Month",
        total: "Total",
        note: "Note",
        paidOff: "paid off",
        differentAmount: "Different amount: {amount}",
        oneTimeExtra: "One-time extra of {amount}",
        footer: "Interest is added monthly from the daily rate. Minimums stay as entered. No new charges or fees.",
      },
      csv: {
        month: "Month",
        calendarMonth: "Calendar month",
        debt: "Debt",
        payment: "Payment",
        balance: "Balance after",
        change: "Plan change",
        fileName: "debt-snowball-plan-{month}",
      },
    },
  },
  secondaryCta: {
    heading: "Keep this plan up to date as you pay",
    body: "Tend works out the plan again each time you log a payment. Join the waitlist to beta test Tend.",
  },
  assumptions: {
    heading: "How we calculate this",
    items: [
      "We add interest monthly, from the daily rate.",
      "Minimum payments stay as entered. Real minimums may drop as a balance drops.",
      "There are no new charges and no fees.",
      "The payoff order is smallest balance first. On a tie, the higher APR goes first.",
      "0% promo rates are not modeled.",
      "The calculation stops after 600 months.",
      "Each payment is made on time and in full.",
    ],
  },
  faq: {
    heading: "Questions",
    items: [
      {
        question: "How does the debt snowball work?",
        answer: "The snowball pays the minimums on every debt and puts the rest on the smallest balance.",
      },
    ],
  },
  cta: {
    heading: "Keep your plan in Tend",
    body: "Tend keeps the plan up to date as you log payments.",
  },
};

export const DEBT_SNOWBALL_PAGE_FIELDS = {
  slug: "debt-snowball-calculator",
  tool: "debt-snowball",
  publishDate: "2026-12-20",
  copy: DEBT_SNOWBALL_COPY,
};
