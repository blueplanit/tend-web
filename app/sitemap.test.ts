import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deploymentEnv, importWithEnv } from "@/lib/test-utils/import-with-env";

// The sitemap reads the Blog Post listing. Outside Next.js the cache functions and
// connection() do nothing.
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

// The Delivery API is faked at the HTTP level.
function deliveryApiServes(items: unknown[], status = 200) {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items }, { status })));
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

  it("throws when the listing read fails, so no empty sitemap is served", async () => {
    deliveryApiServes([], 500);
    const sitemap = await loadSitemap();

    await expect(sitemap.default()).rejects.toThrow("HTTP 500");
  });
});
