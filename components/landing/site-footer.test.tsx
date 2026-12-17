import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_LANDING_COPY } from "@/lib/content";
import { deliveryApiServes, publishedEntry, stubContentful } from "@/lib/test-utils/delivery-api";
import { DEBT_PAYOFF_COPY, TOOL_PAGE_FIELDS } from "@/lib/test-utils/tool-page-entry";
import { SiteFooter } from "./sections";

vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

function entry(slug: string, heading: string) {
  const copy = { ...DEBT_PAYOFF_COPY, intro: { ...DEBT_PAYOFF_COPY.intro, heading } };
  return publishedEntry(slug, { ...TOOL_PAGE_FIELDS, slug, copy });
}

const BLOG_POST_FIELDS = {
  title: "How to make a debt payoff plan",
  slug: "debt-payoff-plan",
  excerpt: "A plan in four steps.",
  publishDate: "2026-12-17",
  authorName: "The Tend team",
  body: "List your debts.",
};

stubContentful();

describe("SiteFooter", () => {
  it.each([{ items: [] }, 500])("omits Tools and preserves legal/contact content for an empty or failed listing (%s)", async (answer) => {
    deliveryApiServes({ toolPage: answer, blogPost: answer });
    const html = renderToStaticMarkup(await SiteFooter({ footer: DEFAULT_LANDING_COPY.footer }));
    expect(html).not.toContain('aria-label="Tools"');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="mailto:');
    expect(html).toContain(DEFAULT_LANDING_COPY.footer.disclaimer);
    if (answer === 500) expect(console.error).toHaveBeenCalled();
  });

  it("leaves invalid entries out of the navigation", async () => {
    const invalid = entry("broken", "Broken calculator");
    deliveryApiServes({
      toolPage: {
        items: [
          { ...invalid, fields: { ...invalid.fields, tool: "unknown" } },
          entry("debt-payoff-calculator", "Debt payoff calculator"),
        ],
      },
    });
    const html = renderToStaticMarkup(await SiteFooter({ footer: DEFAULT_LANDING_COPY.footer }));
    expect(html).not.toContain("Broken calculator");
    expect(html).toContain("Debt payoff calculator</a>");
  });

  it("sorts by heading rather than slug and uses the editable group heading", async () => {
    deliveryApiServes({ toolPage: { items: [entry("a-page", "Zebra calculator"), entry("z-page", "Apple calculator")] } });
    const html = renderToStaticMarkup(await SiteFooter({ footer: { ...DEFAULT_LANDING_COPY.footer, toolsHeading: "Calculators" } }));
    expect(html).toContain('aria-label="Calculators"');
    expect(html).toContain(">Calculators</h2>");
    expect(html.indexOf("Apple calculator</a>")).toBeLessThan(html.indexOf("Zebra calculator</a>"));
  });

  it("renders a calculator link in a named Tools group above the legal row", async () => {
    deliveryApiServes({ toolPage: { items: [entry("debt-payoff-calculator", "Debt payoff calculator")] } });
    const html = renderToStaticMarkup(await SiteFooter({ footer: DEFAULT_LANDING_COPY.footer }));
    expect(html).toContain('aria-label="Tools"');
    expect(html).toContain('href="/tools/debt-payoff-calculator"');
    expect(html).toContain("Debt payoff calculator</a>");
    expect(html.indexOf("Debt payoff calculator</a>")).toBeLessThan(html.indexOf("Legal and contact"));
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
  });
});

describe("the link to the Blog index", () => {
  const post = publishedEntry("post", BLOG_POST_FIELDS);
  const invalidPost = publishedEntry("invalid", { ...BLOG_POST_FIELDS, slug: "Has Spaces" });
  // The webhook refuses this version, so /blog can still answer 404.
  const refusedPost = publishedEntry("refused", {
    ...BLOG_POST_FIELDS,
    body: "![A chart](https://example.com/chart.png)",
  });

  it("shows in the legal row, and in its name, when a valid Blog Post is live", async () => {
    deliveryApiServes({ blogPost: { items: [invalidPost, refusedPost, post] } });
    const html = renderToStaticMarkup(await SiteFooter({ footer: DEFAULT_LANDING_COPY.footer }));
    const legalRow = html.slice(html.indexOf('aria-label="Blog, legal and contact"'));
    expect(legalRow).toMatch(/^aria-label.*href="\/blog">Blog<\/a>.*href="\/privacy"/);
  });

  it.each([
    ["no Blog Post is live", { items: [] }],
    ["each live Blog Post is invalid", { items: [invalidPost] }],
    ["the webhook refused the only Blog Post", { items: [refusedPost] }],
    ["the listing read fails", 500],
  ])("does not show when %s", async (_, answer) => {
    deliveryApiServes({ blogPost: answer });
    const html = renderToStaticMarkup(await SiteFooter({ footer: DEFAULT_LANDING_COPY.footer }));
    expect(html).not.toContain('href="/blog"');
    expect(html).toContain('aria-label="Legal and contact"');
    expect(html).toContain('href="/privacy"');
  });
});
