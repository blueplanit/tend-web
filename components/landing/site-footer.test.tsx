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

stubContentful();

describe("SiteFooter", () => {
  it.each([{ items: [] }, 500])("omits Tools and preserves legal/contact content for an empty or failed listing (%s)", async (answer) => {
    deliveryApiServes({ toolPage: answer });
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
    expect(html.indexOf("Debt payoff calculator</a>")).toBeLessThan(html.indexOf("Blog, legal and contact"));
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
  });
});

describe("the link to the Blog index", () => {
  it.each([
    ["nothing is published", {}],
    ["each Contentful read fails", { toolPage: 500, blogPost: 500 }],
  ])("shows in the legal row, and in its name, when %s", async (_, answers) => {
    deliveryApiServes(answers);
    const html = renderToStaticMarkup(await SiteFooter({ footer: DEFAULT_LANDING_COPY.footer }));
    const legalRow = html.slice(html.indexOf('aria-label="Blog, legal and contact"'));
    expect(legalRow).toMatch(/^aria-label.*href="\/blog">Blog<\/a>.*href="\/privacy"/);
  });
});
