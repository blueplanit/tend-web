import { renderToReadableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { deliveryApiServes, publishedEntry, stubContentful } from "@/lib/test-utils/delivery-api";
import BlogIndexPage, { generateMetadata } from "./page";

// The page runs outside Next.js here, so the cache functions do nothing.
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

const post = publishedEntry("post-1", {
  title: "How to make a debt payoff plan",
  slug: "debt-payoff-plan",
  excerpt: "A plan in four steps.",
  publishDate: "2026-12-17",
  authorName: "The Tend team",
});

const COMING_SOON = "Our first post is on the way.";

async function pageHtml() {
  const stream = await renderToReadableStream(await BlogIndexPage());
  return new Response(stream).text();
}

stubContentful();

describe("the Blog index", () => {
  it("says that the first post is on the way, with no Blog Posts", async () => {
    deliveryApiServes({});
    const html = await pageHtml();
    expect(html).toContain(">Blog</h1>");
    expect(html).toContain(COMING_SOON);
  });

  it("asks search engines not to index the page, with no Blog Posts", async () => {
    deliveryApiServes({});
    expect((await generateMetadata()).robots).toMatchObject({ index: false });
  });

  it("lists the Blog Posts, and search engines can index the page", async () => {
    deliveryApiServes({ blogPost: { items: [post] } });
    const html = await pageHtml();
    expect(html).toContain('href="/blog/debt-payoff-plan"');
    expect(html).not.toContain(COMING_SOON);
    // The page sets no robots field, so the value of the root layout stays.
    expect(await generateMetadata()).not.toHaveProperty("robots");
  });
});
