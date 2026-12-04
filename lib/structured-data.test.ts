import { describe, expect, it } from "vitest";
import type { BlogPost } from "./blog-posts";
import { importWithEnv } from "./test-utils/import-with-env";

const SITE = "https://tend.example";

async function build(post: BlogPost) {
  const { blogPostingJsonLd } = await importWithEnv({ NEXT_PUBLIC_SITE_URL: SITE }, () =>
    import("./structured-data"),
  );
  return blogPostingJsonLd(post);
}

const POST: BlogPost = {
  id: "post-1",
  updatedAt: "2026-12-04T10:00:00Z",
  title: "How interest grows",
  slug: "how-interest-grows",
  excerpt: "What daily interest is.",
  publishDate: "2026-11-20",
  authorName: "The Tend team",
  body: "## Interest",
};

describe("blogPostingJsonLd", () => {
  it("describes the post at its URL, published by the Tend organization", async () => {
    expect(await build(POST)).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "How interest grows",
      description: "What daily interest is.",
      datePublished: "2026-11-20",
      dateModified: "2026-11-20",
      author: { "@id": "https://tend.example/#organization" },
      url: "https://tend.example/blog/how-interest-grows",
      mainEntityOfPage: { "@type": "WebPage", "@id": "https://tend.example/blog/how-interest-grows" },
      publisher: { "@id": "https://tend.example/#organization" },
    });
  });

  it("names The Tend team as the Tend organization, not as a person", async () => {
    expect((await build(POST)).author).toEqual({ "@id": "https://tend.example/#organization" });
  });

  it("names any other Author as a person", async () => {
    // The allowed list holds only "The Tend team" today. A Founder's name joins it later.
    const post = { ...POST, authorName: "Alice" } as unknown as BlogPost;

    expect((await build(post)).author).toEqual({ "@type": "Person", name: "Alice" });
  });

  it("uses the review date as dateModified", async () => {
    const data = await build({ ...POST, lastReviewed: "2026-12-03" });

    expect(data.datePublished).toBe("2026-11-20");
    expect(data.dateModified).toBe("2026-12-03");
  });

  it("uses the publish date as dateModified when the post has no review date", async () => {
    expect((await build(POST)).dateModified).toBe("2026-11-20");
  });

  it("lists the cover image", async () => {
    const post = {
      ...POST,
      coverImage: { url: "https://images.example/garden.png", alt: "Garden", width: 1200, height: 800 },
    };

    expect((await build(post)).image).toEqual(["https://images.example/garden.png"]);
  });
});
