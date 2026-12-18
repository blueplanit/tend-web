import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEBT_PAYOFF_COPY as COPY,
  DEBT_SNOWBALL_COPY as SNOWBALL,
  DEBT_SNOWBALL_PAGE_FIELDS as SNOWBALL_PAGE,
  TOOL_PAGE_FIELDS as PUBLISHED,
} from "./test-utils/tool-page-entry";
import { getToolPage, getToolPageSummaries } from "./tool-pages";

// The reader runs outside Next.js here, so the cache functions do nothing.
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

type Answer = { items: unknown[] };

// The Delivery API is faked at the HTTP level. Each answer serves one call, in order.
// The fake records each URL, so a test can count the calls and read their queries.
function deliveryApiServes(...answers: (Answer | number)[]) {
  const urls: URL[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL) => {
      urls.push(url);
      const answer = answers.shift();
      if (answer === undefined) throw new Error(`Unexpected Delivery API call: ${url}`);
      if (typeof answer === "number") return Response.json({}, { status: answer });
      return Response.json(answer);
    }),
  );
  return urls;
}

function pageEntry(fields: Record<string, unknown>) {
  return { sys: { id: `id-${String(fields.slug)}`, updatedAt: "2026-12-11T10:00:00Z" }, fields };
}

const [firstDebt, secondDebt, thirdDebt] = COPY.example.debts;

function withLabels(part: "fields" | "messages", change: Record<string, unknown>) {
  return { ...COPY, labels: { ...COPY.labels, [part]: { ...COPY.labels[part], ...change } } };
}

function withDebts(...debts: unknown[]) {
  return { ...COPY, example: { ...COPY.example, debts } };
}

beforeEach(() => {
  vi.stubEnv("CONTENTFUL_SPACE_ID", "space");
  vi.stubEnv("CONTENTFUL_DELIVERY_TOKEN", "token");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("getToolPage", () => {
  it("includes the intro heading in published summaries, without using the SEO title", async () => {
    deliveryApiServes({ items: [pageEntry({ ...PUBLISHED, copy: { ...COPY, meta: { ...COPY.meta, title: "SEO title | Tend" } } })] });
    expect(await getToolPageSummaries()).toEqual([
      expect.objectContaining({ slug: "debt-payoff-calculator", heading: "Debt payoff calculator" }),
    ]);
  });

  it("returns the tool, copy, slug and dates of a valid Tool Page", async () => {
    const urls = deliveryApiServes({ items: [pageEntry(PUBLISHED)] }, { items: [pageEntry(PUBLISHED)] });

    const page = await getToolPage("debt-payoff-calculator");

    expect(page).toEqual({
      id: "id-debt-payoff-calculator",
      updatedAt: "2026-12-11T10:00:00Z",
      slug: "debt-payoff-calculator",
      tool: "debt-payoff",
      publishDate: "2026-12-10",
      lastReviewed: "2026-12-12",
      copy: COPY,
    });
    expect(urls[0].searchParams.get("content_type")).toBe("toolPage");
    expect(urls[1].searchParams.get("fields.slug")).toBe("debt-payoff-calculator");
  });

  it.each([
    ["an unknown tool key", { ...PUBLISHED, tool: "mortgage" }],
    ["no tool key", { ...PUBLISHED, tool: undefined }],
    ["no FAQ", { ...PUBLISHED, copy: { ...COPY, faq: undefined } }],
    ["an unknown copy key", { ...PUBLISHED, copy: { ...COPY, byline: "Tend" } }],
    ["two example debts", { ...PUBLISHED, copy: withDebts(firstDebt, secondDebt) }],
    ["an example balance of 0", { ...PUBLISHED, copy: withDebts(firstDebt, secondDebt, { ...thirdDebt, balance: 0 }) }],
    ["an example APR above 100", { ...PUBLISHED, copy: withDebts(firstDebt, secondDebt, { ...thirdDebt, apr: 101 }) }],
    [
      "an unknown interest type",
      { ...PUBLISHED, copy: withDebts(firstDebt, secondDebt, { ...thirdDebt, interestType: "none" }) },
    ],
    [
      "a difference message with no {amount}",
      { ...PUBLISHED, copy: withLabels("messages", { lessInterest: "Less interest" }) },
    ],
    [
      "no note for the results of the example",
      {
        ...PUBLISHED,
        copy: { ...COPY, labels: { ...COPY.labels, results: { ...COPY.labels.results, exampleNote: undefined } } },
      },
    ],
    ["no secondary call to action", { ...PUBLISHED, copy: { ...COPY, secondaryCta: undefined } }],
    [
      "no label for the button that opens the form",
      { ...PUBLISHED, copy: withLabels("fields", { enterOwnDebts: undefined }) },
    ],
    [
      "one of two placeholders missing",
      { ...PUBLISHED, copy: withLabels("fields", { minimumsAndExtra: "{minimums} minimums" }) },
    ],
    ["no label for a field", { ...PUBLISHED, copy: withLabels("fields", { name: undefined }) }],
    ["a debt label with no {number}", { ...PUBLISHED, copy: withLabels("fields", { debt: "Debt" }) }],
    ["a remove label with no {name}", { ...PUBLISHED, copy: withLabels("fields", { removeDebt: "Remove" }) }],
    ["an empty message for a wrong APR", { ...PUBLISHED, copy: withLabels("messages", { invalidApr: " " }) }],
  ])("throws for an entry with %s, when the page read serves a version newer than the listing", async (_label, fields) => {
    deliveryApiServes({ items: [pageEntry(PUBLISHED)] }, { items: [pageEntry(fields)] });

    await expect(getToolPage("debt-payoff-calculator")).rejects.toThrow("invalid");
  });

  // A throw keeps the last good page in Next.js. A null is a 404, which replaces that page.
  it("throws for an invalid entry in the listing, and leaves it out of the summaries that the build renders", async () => {
    const listing = {
      items: [pageEntry({ ...PUBLISHED, tool: "mortgage" }), pageEntry({ ...PUBLISHED, slug: "snowball-calculator" })],
    };
    // Outside Next.js nothing caches the listing, so each read is one call.
    const urls = deliveryApiServes(listing, listing);

    expect((await getToolPageSummaries()).map((summary) => summary.slug)).toEqual(["snowball-calculator"]);
    await expect(getToolPage("debt-payoff-calculator")).rejects.toThrow("invalid");
    expect(urls).toHaveLength(2); // two listing reads, no page read
    expect(console.error).toHaveBeenCalled();
  });

  it("returns null for an unknown slug while another entry is invalid", async () => {
    deliveryApiServes({ items: [pageEntry({ ...PUBLISHED, tool: "mortgage" })] });

    expect(await getToolPage("made-up-slug")).toBeNull();
  });

  it("returns null for an unknown slug, and reads only the listing", async () => {
    const urls = deliveryApiServes({ items: [pageEntry(PUBLISHED)] });

    expect(await getToolPage("made-up-slug")).toBeNull();
    // One call: the listing. In Next.js the listing is cached, so the check costs no call.
    expect(urls).toHaveLength(1);
    expect(urls[0].searchParams.get("fields.slug")).toBeNull();
  });

  it("throws when the listing read fails", async () => {
    deliveryApiServes(500);

    await expect(getToolPage("debt-payoff-calculator")).rejects.toThrow("HTTP 500");
  });

  it("throws when the page read fails after the listing read", async () => {
    deliveryApiServes({ items: [pageEntry(PUBLISHED)] }, 503);

    await expect(getToolPage("debt-payoff-calculator")).rejects.toThrow("HTTP 503");
  });
});

describe("the debt snowball calculator copy", () => {
  it("returns a valid debt-snowball Tool Page with its copy", async () => {
    deliveryApiServes({ items: [pageEntry(SNOWBALL_PAGE)] }, { items: [pageEntry(SNOWBALL_PAGE)] });

    const page = await getToolPage("debt-snowball-calculator");

    expect(page).toMatchObject({ slug: "debt-snowball-calculator", tool: "debt-snowball", copy: SNOWBALL });
  });

  const [cardA] = SNOWBALL.example.debts;
  const snowballWith = (copy: Record<string, unknown>) => ({ ...SNOWBALL_PAGE, copy: { ...SNOWBALL, ...copy } });
  const snowballResults = (results: Record<string, unknown>) =>
    snowballWith({ labels: { ...SNOWBALL.labels, results: { ...SNOWBALL.labels.results, ...results } } });
  const snowballDebts = (...debts: unknown[]) => snowballWith({ example: { ...SNOWBALL.example, debts } });
  const snowballAdjust = (adjustMonths: Record<string, unknown>) =>
    snowballWith({ labels: { ...SNOWBALL.labels, adjustMonths: { ...SNOWBALL.labels.adjustMonths, ...adjustMonths } } });
  const [minimumsOnly, oneTimeExtra] = SNOWBALL.example.changes;
  const snowballChanges = (...changes: unknown[]) => snowballWith({ example: { ...SNOWBALL.example, changes } });
  const snowballCharts = (charts: Record<string, unknown>) =>
    snowballWith({ labels: { ...SNOWBALL.labels, charts: { ...SNOWBALL.labels.charts, ...charts } } });
  const balanceChart = (balance: Record<string, unknown>) =>
    snowballCharts({ balance: { ...SNOWBALL.labels.charts.balance, ...balance } });
  const paymentsChart = (payments: Record<string, unknown>) =>
    snowballCharts({ payments: { ...SNOWBALL.labels.charts.payments, ...payments } });
  const snowballFields = (fields: Record<string, unknown>) =>
    snowballWith({ labels: { ...SNOWBALL.labels, fields: { ...SNOWBALL.labels.fields, ...fields } } });
  const { debtTypes, interestNotes } = SNOWBALL.labels.fields;
  const keepPlan = SNOWBALL.labels.keepPlan;
  const snowballKeepPlan = (labels: Record<string, unknown>) =>
    snowballWith({ labels: { ...SNOWBALL.labels, keepPlan: { ...keepPlan, ...labels } } });

  it("accepts an example of one debt and an example of ten debts", async () => {
    for (const debts of [[cardA], Array.from({ length: 10 }, (_, index) => ({ ...cardA, name: `Card ${index}` }))]) {
      const fields = snowballDebts(...debts);
      deliveryApiServes({ items: [pageEntry(fields)] }, { items: [pageEntry(fields)] });

      expect((await getToolPage("debt-snowball-calculator"))?.copy.example.debts).toHaveLength(debts.length);
    }
  });

  it("accepts an example with no plan changes and an example with each type of plan change", async () => {
    const differentAmount = { type: "differentAmount", startMonth: 10, length: 3, amount: 400 };
    for (const changes of [[], [differentAmount, { ...minimumsOnly, startMonth: 600, length: 1 }]]) {
      const fields = snowballWith({ example: { ...SNOWBALL.example, changes } });
      deliveryApiServes({ items: [pageEntry(fields)] }, { items: [pageEntry(fields)] });

      expect((await getToolPage("debt-snowball-calculator"))?.copy).toMatchObject({ example: { changes } });
    }
  });

  it("uses a default results summary heading and accepts an edited heading", async () => {
    for (const [summaryHeading, expected] of [[undefined, "Summary"], ["Plan summary", "Plan summary"]]) {
      const fields = snowballResults({ summaryHeading });
      deliveryApiServes({ items: [pageEntry(fields)] }, { items: [pageEntry(fields)] });

      expect((await getToolPage("debt-snowball-calculator"))?.copy.labels.results).toMatchObject({ summaryHeading: expected });
    }
  });

  it("accepts older copy and copy without the former adjusted-month comparison", async () => {
    for (const result of [SNOWBALL.labels.adjustMonths.result, undefined]) {
      const fields = snowballWith({
        labels: {
          ...SNOWBALL.labels,
          adjustMonths: { ...SNOWBALL.labels.adjustMonths, result },
          results: { ...SNOWBALL.labels.results, summaryMonthsAndInterest: undefined, summaryAdjustedMonthsNote: undefined },
        },
      });
      deliveryApiServes({ items: [pageEntry(fields)] }, { items: [pageEntry(fields)] });

      expect((await getToolPage("debt-snowball-calculator"))?.copy.labels.results).toMatchObject({
        summaryMonthsAndInterest: "{months} · {interest} total interest paid",
        summaryAdjustedMonthsNote: "This estimate accounts for the adjusted months.",
      });
    }
  });

  it.each([
    ["no example", snowballWith({ example: undefined })],
    ["no summary labels", snowballWith({ labels: { ...SNOWBALL.labels, summary: undefined } })],
    ["an empty results summary heading", snowballResults({ summaryHeading: " " })],
    ["a results summary with no {interest}", snowballResults({ summaryMonthsAndInterest: "{months}" })],
    ["no minimums-only labels", snowballResults({ minimumsOnly: undefined })],
    ["the debt payoff calculator's labels", snowballWith({ labels: COPY.labels })],
    ["an example with no debt", snowballDebts()],
    ["an example of eleven debts", snowballDebts(...Array.from({ length: 11 }, () => cardA))],
    ["an example balance of 0", snowballDebts({ ...cardA, balance: 0 })],
    ["an example with no monthly amount", snowballWith({ example: { ...SNOWBALL.example, monthlyAmount: undefined } })],
    ["an example with three plan changes", snowballChanges(minimumsOnly, minimumsOnly, minimumsOnly)],
    ["a plan change that starts after month 600", snowballChanges({ ...minimumsOnly, startMonth: 601 })],
    ["a plan change that starts in month 0", snowballChanges({ ...minimumsOnly, startMonth: 0 })],
    ["a plan change of 0 months", snowballChanges({ ...minimumsOnly, length: 0 })],
    ["a plan change in part of a month", snowballChanges({ ...minimumsOnly, startMonth: 2.5 })],
    ["a one-time extra with no amount", snowballChanges({ type: "oneTimeExtra", startMonth: 6 })],
    ["a one-time extra with a length", snowballChanges({ ...oneTimeExtra, length: 2 })],
    ["a different amount of $0", snowballChanges({ type: "differentAmount", startMonth: 2, length: 1, amount: 0 })],
    ["minimums only with an amount", snowballChanges({ ...minimumsOnly, amount: 100 })],
    ["a plan change of an unknown type", snowballChanges({ ...minimumsOnly, type: "skip" })],
    ["no labels to adjust months", snowballWith({ labels: { ...SNOWBALL.labels, adjustMonths: undefined } })],
    [
      "an adjusted-months result with no {date}",
      snowballAdjust({ result: { ...SNOWBALL.labels.adjustMonths.result, result: "With your adjusted months: {interest}." } }),
    ],
    [
      "no adjusted-months result for a plan without them that does not finish",
      snowballAdjust({ result: { ...SNOWBALL.labels.adjustMonths.result, baseNeverFinishes: undefined } }),
    ],
    [
      "a usual-plan note below the minimums with no {amount}",
      snowballAdjust({ sheet: { ...SNOWBALL.labels.adjustMonths.sheet, planMinimumsNote: "The plan pays the minimums." } }),
    ],
    [
      "a minimums help line with no {month}",
      snowballAdjust({ sheet: { ...SNOWBALL.labels.adjustMonths.sheet, minimumsHelp: "Minimums: {amount}" } }),
    ],
    [
      "a below-minimums note with no {minimums}",
      snowballAdjust({ sheet: { ...SNOWBALL.labels.adjustMonths.sheet, belowMinimums: "{amount} is below the minimums." } }),
    ],
    [
      "no button to change to minimums only",
      snowballAdjust({ sheet: { ...SNOWBALL.labels.adjustMonths.sheet, useMinimumsOnly: undefined } }),
    ],
    [
      "a different-amount chip with no {amount}",
      snowballAdjust({ chips: { ...SNOWBALL.labels.adjustMonths.chips, differentAmount: "{months}: a different amount" } }),
    ],
    ["a payoff line with no {month}", snowballResults({ paidOff: "{name} paid off" })],
    [
      "a minimums-only result with no {interest}",
      snowballResults({ minimumsOnly: { ...SNOWBALL.labels.results.minimumsOnly, detail: "Debt-free in {months} months." } }),
    ],
    [
      "a highest-rate-first line with no {date} when only that plan finishes",
      snowballResults({
        highestRateFirst: {
          ...SNOWBALL.labels.results.highestRateFirst,
          onlyHighestFinishes: "Paying the highest rate first pays off the debts.",
        },
      }),
    ],
    [
      "a highest-rate-first link to another site",
      snowballResults({
        highestRateFirst: {
          ...SNOWBALL.labels.results.highestRateFirst,
          link: { label: "Compare", href: "https://example.com/" },
        },
      }),
    ],
    ["no chart labels", snowballWith({ labels: { ...SNOWBALL.labels, charts: undefined } })],
    ["no month axis label", snowballCharts({ monthAxis: undefined })],
    ["a balance chart title with no {months}", balanceChart({ sooner: "Debt-free sooner than with minimums only" })],
    ["no balance axis label", balanceChart({ axis: undefined })],
    ["no adjusted months legend", balanceChart({ adjustedMonths: undefined })],
    ["a minimums-only line end with no {month}", balanceChart({ minimumsLineEnd: "The end" })],
    ["a screen-reader start balance with no {amount}", balanceChart({ start: "Total balance now." })],
    ["a payments chart title with no {next}", paymentsChart({ rollover: "When {first} is paid off, its payment moves on" })],
    ["no payments axis label", paymentsChart({ axis: undefined })],
    ["a screen-reader stage with no {payments}", paymentsChart({ stage: "{months}" })],
    ["a month range with no {last}", snowballCharts({ monthRange: "Months {first} on" })],
    ["no name for a one-time extra", snowballCharts({ changes: { ...SNOWBALL.labels.charts.changes, oneTimeExtra: undefined } })],
    ["no label for the personal loan type", snowballFields({ debtTypes: { ...debtTypes, personalLoan: undefined } })],
    ["an unknown type of debt", snowballFields({ debtTypes: { ...debtTypes, boatLoan: "Boat loan" } })],
    ["an empty label for the mortgage type", snowballFields({ debtTypes: { ...debtTypes, mortgage: " " } })],
    ["no line for simple interest", snowballFields({ interestNotes: { ...interestNotes, simpleDaily: undefined } })],
    ["no help note for the type of debt", snowballFields({ interestHelp: undefined })],
    // The menu takes the place of the two interest choices of the debt payoff calculator.
    ["the labels of the two interest choices", snowballFields({ compoundsDaily: "Credit card", simpleDaily: "Loan" })],
    ["no print and CSV labels", snowballWith({ labels: { ...SNOWBALL.labels, keepPlan: undefined } })],
    ["no label for the print button", snowballKeepPlan({ print: " " })],
    ["no name for a raised month", snowballKeepPlan({ changes: { ...keepPlan.changes, raised: undefined } })],
    ["a printout method with no {amount}", snowballKeepPlan({ printout: { ...keepPlan.printout, method: "Smallest balance first." } })],
    [
      "a printout note with no {mark}",
      snowballKeepPlan({ printout: { ...keepPlan.printout, adjustedNote: "Shaded rows are adjusted months." } }),
    ],
    [
      "a printout one-time extra with no {amount}",
      snowballKeepPlan({ printout: { ...keepPlan.printout, oneTimeExtra: "One-time extra" } }),
    ],
    [
      "a printout different amount with no {amount}",
      snowballKeepPlan({ printout: { ...keepPlan.printout, differentAmount: "Different amount" } }),
    ],
    ["no CSV header for the balance", snowballKeepPlan({ csv: { ...keepPlan.csv, balance: undefined } })],
    ["a CSV file name with no {month}", snowballKeepPlan({ csv: { ...keepPlan.csv, fileName: "debt-snowball-plan" } })],
    ["the debt-snowball tool with the debt payoff calculator's copy", { ...SNOWBALL_PAGE, copy: COPY }],
    ["the debt-payoff tool with the snowball copy", { ...SNOWBALL_PAGE, tool: "debt-payoff" }],
  ])("throws for an entry with %s", async (_label, fields) => {
    deliveryApiServes({ items: [pageEntry(SNOWBALL_PAGE)] }, { items: [pageEntry(fields)] });

    await expect(getToolPage("debt-snowball-calculator")).rejects.toThrow("invalid");
  });
});
