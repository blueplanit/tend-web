import { renderToReadableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { deliveryApiServes, publishedEntry, stubContentful } from "@/lib/test-utils/delivery-api";
import { DEBT_PAYOFF_COPY, TOOL_PAGE_FIELDS } from "@/lib/test-utils/tool-page-entry";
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
