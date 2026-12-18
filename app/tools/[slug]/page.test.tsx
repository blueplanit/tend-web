import { renderToReadableStream } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deliveryApiServes, publishedEntry, stubContentful } from "@/lib/test-utils/delivery-api";
import {
  DEBT_PAYOFF_COPY,
  DEBT_SNOWBALL_COPY,
  DEBT_SNOWBALL_PAGE_FIELDS,
  TOOL_PAGE_FIELDS,
} from "@/lib/test-utils/tool-page-entry";
import ToolPagePage from "./page";

// The page runs outside Next.js here, so the cache functions do nothing.
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

const SLUG = TOOL_PAGE_FIELDS.slug;
const props = { params: Promise.resolve({ slug: SLUG }), searchParams: Promise.resolve({}) };

async function pageHtml(copy: Record<string, unknown>) {
  const entry = publishedEntry("tool-1", { ...TOOL_PAGE_FIELDS, copy });
  // The listing and the page read share the content type, so both get this answer.
  deliveryApiServes({ toolPage: { items: [entry] } });
  const stream = await renderToReadableStream(await ToolPagePage(props));
  return new Response(stream).text();
}

stubContentful();

describe("the Read more link of a Tool Page", () => {
  it("shows the label as a link to its site path, below the intro", async () => {
    const html = await pageHtml({
      ...DEBT_PAYOFF_COPY,
      readMore: { label: "How to make a debt payoff plan", href: "/blog/debt-payoff-plan" },
    });

    const link = html.match(/<a[^>]*href="\/blog\/debt-payoff-plan"[^>]*>([^<]*)<\/a>/);
    expect(link?.[1]).toBe("How to make a debt payoff plan");
    // Below the intro, above the calculator.
    const intro = html.indexOf(DEBT_PAYOFF_COPY.intro.body);
    const calculator = html.indexOf(DEBT_PAYOFF_COPY.example.label);
    expect(intro).toBeGreaterThan(-1);
    expect(html.indexOf(link![0])).toBeGreaterThan(intro);
    expect(html.indexOf(link![0])).toBeLessThan(calculator);
  });

  it("leaves the page as it was when the copy has no link", async () => {
    const html = await pageHtml(DEBT_PAYOFF_COPY);

    // Between the intro and the calculator there is no link.
    const intro = html.indexOf(DEBT_PAYOFF_COPY.intro.body);
    const calculator = html.indexOf(DEBT_PAYOFF_COPY.example.label);
    expect(intro).toBeGreaterThan(-1);
    expect(html.slice(intro, calculator)).not.toContain("<a");
  });
});

describe("the debt snowball calculator Tool Page", () => {
  // The example's dates count from the month of the server render.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-18T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function snowballHtml() {
    const entry = publishedEntry("tool-2", DEBT_SNOWBALL_PAGE_FIELDS);
    deliveryApiServes({ toolPage: { items: [entry] } });
    const props = { params: Promise.resolve({ slug: DEBT_SNOWBALL_PAGE_FIELDS.slug }), searchParams: Promise.resolve({}) };
    const stream = await renderToReadableStream(await ToolPagePage(props));
    return new Response(stream).text();
  }

  // The page text with no tags, so that a sentence reads as one string.
  const textOf = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

  it("renders the snowball plan of the example for the debt-snowball key", async () => {
    const html = await snowballHtml();
    const text = textOf(html);

    // The example debts, as text.
    expect(text).toContain(DEBT_SNOWBALL_COPY.example.label);
    // The Brief's test T1: Card A in month 5, Card B in month 15, Card C in month 25. Month 1 is
    // January 2027.
    expect(text).toContain("Example Debt-free in January 2029");
    expect(text).toContain("25 months · $2,081.66 interest");
    expect(text).toContain("The example plan These results are estimates. Your real numbers can differ.");
    expect(text).toContain("Card A paid off: month 5 May 2027");
    expect(text).toContain("Card B paid off: month 15 March 2028");
    expect(text).toContain("Card C paid off: month 25 January 2029");
    // The Brief's test T2: minimums only, paid off in month 50.
    expect(text).toContain(
      "Paying only the minimums, the payoff date is February 2031, with $4,249.61 in total interest. " +
        "That is 25 months later than the snowball, and $2,167.95 more in interest.",
    );
    // The smallest balance has the highest rate, so the two orders are the same.
    expect(text).toContain("Paying the highest rate first gives the same order for these debts. Compare both orders");
    expect(html).toMatch(/<a[^>]*href="\/tools\/debt-payoff-calculator"[^>]*>Compare both orders<\/a>/);
  });

  it("puts the calculator in no form element", async () => {
    expect(await snowballHtml()).not.toMatch(/<form[\s>]/);
  });
});
