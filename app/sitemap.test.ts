import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LANDING_COPY } from "@/lib/content";
import { TOOL_PAGE_FIELDS } from "@/lib/test-utils/tool-page-entry";
import { deploymentEnv, importWithEnv } from "@/lib/test-utils/import-with-env";

// The sitemap reads the Blog Post listing. Outside Next.js the cache functions and
// connection() do nothing.
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

// The Delivery API is faked at the HTTP level. It answers by content type.
function deliveryApiServes(
  items: unknown[],
  status = 200,
  { keywordPages = [] as unknown[], toolPages = [] as unknown[] } = {},
) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL) => {
      const contentType = url.searchParams.get("content_type");
      if (contentType === "keywordPage") return Response.json({ items: keywordPages });
      if (contentType === "toolPage") return Response.json({ items: toolPages });
      return Response.json({ items }, { status });
    }),
  );
}

function loadSitemap() {
  return importWithEnv(
    {
      ...deploymentEnv("production", "https://example.com"),
      CONTENTFUL_SPACE_ID: "space",
      CONTENTFUL_DELIVERY_TOKEN: "token",
    },
    () => import("./sitemap"),
  );
}

function postEntry(slug: string, updatedAt: string) {
  return {
    sys: { id: slug, updatedAt },
    fields: { title: slug, slug, excerpt: "An excerpt.", publishDate: "2026-12-01", authorName: "The Tend team" },
  };
}

// The listing checks the copy, so each entry needs valid copy.
const KEYWORD_PAGE_COPY = {
  meta: { title: "A debt tracker app", description: "Track each debt as a weed." },
  hero: DEFAULT_LANDING_COPY.hero,
  faq: DEFAULT_LANDING_COPY.faq,
};

function keywordPageEntry(slug: string, updatedAt: string) {
  return { sys: { id: slug, updatedAt }, fields: { slug, publishDate: "2026-12-01", copy: KEYWORD_PAGE_COPY } };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sitemap", () => {
  it("lists every page on the domain from NEXT_PUBLIC_SITE_URL, and no blog, with no Blog Posts", async () => {
    deliveryApiServes([]);
    const sitemap = await loadSitemap();

    expect((await sitemap.default()).map(({ url }) => url)).toEqual([
      "https://example.com",
      "https://example.com/privacy",
      "https://example.com/terms",
    ]);
  });

  it("adds the Blog index and each Blog Post when Blog Posts are published", async () => {
    deliveryApiServes([
      postEntry("how-interest-grows", "2026-12-03T09:00:00Z"),
      postEntry("minimum-payment", "2026-11-20T09:00:00Z"),
    ]);
    const sitemap = await loadSitemap();

    const entries = await sitemap.default();

    expect(entries.map(({ url }) => url)).toEqual([
      "https://example.com",
      "https://example.com/privacy",
      "https://example.com/terms",
      "https://example.com/blog",
      "https://example.com/blog/how-interest-grows",
      "https://example.com/blog/minimum-payment",
    ]);
    expect(entries.at(-2)?.lastModified).toEqual(new Date("2026-12-03T09:00:00Z"));
  });

  it("adds each published Keyword Page at /app/<slug>", async () => {
    deliveryApiServes([], 200, {
      keywordPages: [
        keywordPageEntry("debt-tracker", "2026-12-03T09:00:00Z"),
        keywordPageEntry("debt-payoff-app", "2026-11-20T09:00:00Z"),
      ],
    });
    const sitemap = await loadSitemap();

    const entries = await sitemap.default();

    expect(entries.map(({ url }) => url)).toEqual([
      "https://example.com",
      "https://example.com/privacy",
      "https://example.com/terms",
      "https://example.com/app/debt-tracker",
      "https://example.com/app/debt-payoff-app",
    ]);
    expect(entries[3].lastModified).toEqual(new Date("2026-12-03T09:00:00Z"));
  });

  it("adds each published Tool Page at /tools/<slug>", async () => {
    deliveryApiServes([], 200, {
      toolPages: [{ sys: { id: "tool-1", updatedAt: "2026-12-11T09:00:00Z" }, fields: TOOL_PAGE_FIELDS }],
    });
    const sitemap = await loadSitemap();

    const entries = await sitemap.default();

    expect(entries.map(({ url }) => url)).toEqual([
      "https://example.com",
      "https://example.com/privacy",
      "https://example.com/terms",
      "https://example.com/tools/debt-payoff-calculator",
    ]);
    expect(entries[3].lastModified).toEqual(new Date("2026-12-11T09:00:00Z"));
  });

  it("throws when the listing read fails, so no empty sitemap is served", async () => {
    deliveryApiServes([], 500);
    const sitemap = await loadSitemap();

    await expect(sitemap.default()).rejects.toThrow("HTTP 500");
  });
});
