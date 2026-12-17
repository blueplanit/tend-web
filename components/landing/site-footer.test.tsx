import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LANDING_COPY } from "@/lib/content";
import { DEBT_PAYOFF_COPY, TOOL_PAGE_FIELDS } from "@/lib/test-utils/tool-page-entry";
import { SiteFooter } from "./sections";

vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

function entry(slug: string, heading: string) {
  return {
    sys: { id: slug, updatedAt: "2026-12-17T12:00:00Z" },
    fields: { ...TOOL_PAGE_FIELDS, slug, copy: { ...DEBT_PAYOFF_COPY, intro: { ...DEBT_PAYOFF_COPY.intro, heading } } },
  };
}

function deliveryApiServes(items: unknown[], status = 200) {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items }, { status })));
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

describe("SiteFooter", () => {
  it.each([200, 500])("omits Tools and preserves legal/contact content for an empty or failed listing (%s)", async (status) => {
    deliveryApiServes([], status);
    const html = renderToStaticMarkup(await SiteFooter({ footer: DEFAULT_LANDING_COPY.footer }));
    expect(html).not.toContain('aria-label="Tools"');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="mailto:');
    expect(html).toContain(DEFAULT_LANDING_COPY.footer.disclaimer);
    if (status === 500) expect(console.error).toHaveBeenCalled();
  });

  it("leaves invalid entries out of the navigation", async () => {
    const invalid = entry("broken", "Broken calculator");
    deliveryApiServes([{ ...invalid, fields: { ...invalid.fields, tool: "unknown" } }, entry("debt-payoff-calculator", "Debt payoff calculator")]);
    const html = renderToStaticMarkup(await SiteFooter({ footer: DEFAULT_LANDING_COPY.footer }));
    expect(html).not.toContain("Broken calculator");
    expect(html).toContain("Debt payoff calculator</a>");
  });

  it("sorts by heading rather than slug and uses the editable group heading", async () => {
    deliveryApiServes([entry("a-page", "Zebra calculator"), entry("z-page", "Apple calculator")]);
    const html = renderToStaticMarkup(await SiteFooter({ footer: { ...DEFAULT_LANDING_COPY.footer, toolsHeading: "Calculators" } }));
    expect(html).toContain('aria-label="Calculators"');
    expect(html).toContain(">Calculators</h2>");
    expect(html.indexOf("Apple calculator</a>")).toBeLessThan(html.indexOf("Zebra calculator</a>"));
  });

  it("renders a calculator link in a named Tools group above the legal row", async () => {
    deliveryApiServes([entry("debt-payoff-calculator", "Debt payoff calculator")]);
    const html = renderToStaticMarkup(await SiteFooter({ footer: DEFAULT_LANDING_COPY.footer }));
    expect(html).toContain('aria-label="Tools"');
    expect(html).toContain('href="/tools/debt-payoff-calculator"');
    expect(html).toContain("Debt payoff calculator</a>");
    expect(html.indexOf("Debt payoff calculator</a>")).toBeLessThan(html.indexOf("Legal and contact"));
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
  });
});
