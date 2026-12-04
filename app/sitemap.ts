import type { MetadataRoute } from "next";
import { blogPostPath, getBlogPostSummaries } from "@/lib/blog-posts";
import { SITE_URL } from "@/lib/site";

// Add each new page here. The Blog index and the Blog Posts come from the cached
// listing. The webhook refreshes /sitemap.xml by path when a Blog Post changes.
// A failed read throws, so Next.js keeps the last good sitemap.xml.
// See docs/adr/0002-blog-posts.md.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getBlogPostSummaries();

  const pages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];

  // The blog stays hidden until the first Blog Post is published.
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
