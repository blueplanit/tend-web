import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { blogPostPath, getBlogPostSummaries } from "@/lib/blog-posts";
import { getKeywordPageSummaries, keywordPagePath } from "@/lib/keyword-pages";
import { SITE_URL } from "@/lib/site";
import { getToolPageSummaries, toolPagePath } from "@/lib/tool-pages";

// Add each new page here. The Keyword Pages, the Tool Pages, the Blog index and the Blog Posts
// come from the cached listings. The sitemap renders on each request, so it shows the listing
// the webhook last expired. On Vercel, a prerendered sitemap ignored the webhook (issue #27).
// A request costs no Contentful call while the listing is cached.
// A failed read throws, so the request fails and no empty sitemap is served.
// See docs/adr/0002-blog-posts.md.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [posts, keywordPages, toolPages] = await Promise.all([
    getBlogPostSummaries(),
    getKeywordPageSummaries(),
    getToolPageSummaries(),
  ]);

  const pages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.3 },
    ...keywordPages.map((page) => ({
      url: `${SITE_URL}${keywordPagePath(page.slug)}`,
      lastModified: new Date(page.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...toolPages.map((page) => ({
      url: `${SITE_URL}${toolPagePath(page.slug)}`,
      lastModified: new Date(page.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];

  // Search engines must not index the Blog index until the first Blog Post is published.
  if (posts.length === 0) return pages;

  return [
    ...pages,
    { url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.7 },
    ...posts.map((post) => ({
      url: `${SITE_URL}${blogPostPath(post.slug)}`,
      lastModified: new Date(post.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
