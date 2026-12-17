import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEBT_PAYOFF_COPY as COPY, TOOL_PAGE_FIELDS as PUBLISHED } from "./test-utils/tool-page-entry";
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
