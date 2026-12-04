import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getBlogPost, getBlogPostSummaries } from "./blog-posts";

// The reader runs outside Next.js here, so the cache functions do nothing.
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

type Answer = { items: unknown[]; includes?: { Asset?: unknown[] } };

// The Delivery API is faked at the HTTP level. Each answer serves one call, in order.
// The fake records each URL, so a test can count the calls and read their queries.
function deliveryApiServes(...answers: (Answer | number)[]) {
  const urls: URL[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL) => {
      urls.push(url);
      const answer = answers.shift();
      if (answer === undefined) throw new Error(`Unexpected Delivery API call: ${url}`);
      if (typeof answer === "number") return Response.json({}, { status: answer });
      return Response.json(answer);
    }),
  );
  return urls;
}

function postEntry(fields: Record<string, unknown>, id = `id-${String(fields.slug)}`) {
  return { sys: { id, updatedAt: "2026-12-01T10:00:00Z" }, fields };
}

const coverAsset = {
  sys: { id: "cover-1" },
  fields: {
    title: "Garden screen",
    description: "The garden screen with three weeds",
    file: {
      url: "//images.ctfassets.net/space/cover-1/garden.png",
      contentType: "image/png",
      details: { image: { width: 1200, height: 800 } },
    },
  },
};

const assetLink = { sys: { type: "Link", linkType: "Asset", id: "cover-1" } };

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

describe("getBlogPostSummaries", () => {
  it("returns the summaries newest first, reads no body, and resolves the cover image", async () => {
    // The Delivery API sorts by the order parameter. The fake serves the sorted answer.
    const urls = deliveryApiServes({
      items: [
        postEntry({
          title: "How interest grows",
          slug: "how-interest-grows",
          excerpt: "What daily interest is.",
          publishDate: "2026-12-02",
          authorName: "The Tend team",
          lastReviewed: "2026-12-03",
          coverImage: assetLink,
        }),
        postEntry({
          title: "What a minimum payment is",
          seoTitle: "Minimum payment, explained",
          slug: "minimum-payment",
          excerpt: "The least you can pay.",
          publishDate: "2026-11-20",
          authorName: "The Tend team",
        }),
      ],
      includes: { Asset: [coverAsset] },
    });

    const summaries = await getBlogPostSummaries();

    expect(summaries).toEqual([
      {
        id: "id-how-interest-grows",
        updatedAt: "2026-12-01T10:00:00Z",
        title: "How interest grows",
        slug: "how-interest-grows",
        excerpt: "What daily interest is.",
        publishDate: "2026-12-02",
        authorName: "The Tend team",
        lastReviewed: "2026-12-03",
        coverImage: {
          url: "https://images.ctfassets.net/space/cover-1/garden.png",
          alt: "The garden screen with three weeds",
          width: 1200,
          height: 800,
        },
      },
      {
        id: "id-minimum-payment",
        updatedAt: "2026-12-01T10:00:00Z",
        title: "What a minimum payment is",
        seoTitle: "Minimum payment, explained",
        slug: "minimum-payment",
        excerpt: "The least you can pay.",
        publishDate: "2026-11-20",
        authorName: "The Tend team",
      },
    ]);
    // A post with no review date leaves it empty.
    expect(summaries[1].lastReviewed).toBeUndefined();

    const query = urls[0].searchParams;
    expect(query.get("content_type")).toBe("blogPost");
    expect(query.get("order")).toBe("-fields.publishDate");
    expect(query.get("select")?.split(",")).not.toContain("fields.body");
    expect(query.get("select")?.split(",")).toEqual(
      expect.arrayContaining(["fields.authorName", "fields.lastReviewed"]),
    );
  });
});

const PUBLISHED_POST = {
  title: "How interest grows",
  slug: "how-interest-grows",
  excerpt: "What daily interest is.",
  publishDate: "2026-12-02",
  authorName: "The Tend team",
  lastReviewed: "2026-12-03",
};

describe("getBlogPostSummaries with an invalid entry", () => {
  it("leaves the invalid entry out and keeps the valid ones", async () => {
    deliveryApiServes({
      items: [
        postEntry({ ...PUBLISHED_POST, slug: "Has Spaces" }, "bad"),
        postEntry({ ...PUBLISHED_POST, slug: "minimum-payment" }),
      ],
    });

    const summaries = await getBlogPostSummaries();

    expect(summaries.map((summary) => summary.slug)).toEqual(["minimum-payment"]);
    expect(console.error).toHaveBeenCalled();
  });
});

describe("getBlogPost", () => {
  it("returns null for an unknown slug, and reads only the listing", async () => {
    const urls = deliveryApiServes({ items: [postEntry(PUBLISHED_POST)] });

    const post = await getBlogPost("made-up-slug");

    expect(post).toBeNull();
    // One call: the listing. In Next.js the listing is cached, so the check costs no call.
    expect(urls).toHaveLength(1);
    expect(urls[0].searchParams.get("select")).not.toBeNull();
  });

  it("returns the full post, with its body and cover image, for a known slug", async () => {
    const full = { ...PUBLISHED_POST, body: "## Interest\n\nIt adds up every day.", coverImage: assetLink };
    const urls = deliveryApiServes(
      { items: [postEntry(PUBLISHED_POST)] },
      { items: [postEntry(full)], includes: { Asset: [coverAsset] } },
    );

    const post = await getBlogPost("how-interest-grows");

    expect(post).toEqual({
      id: "id-how-interest-grows",
      updatedAt: "2026-12-01T10:00:00Z",
      ...PUBLISHED_POST,
      body: "## Interest\n\nIt adds up every day.",
      coverImage: {
        url: "https://images.ctfassets.net/space/cover-1/garden.png",
        alt: "The garden screen with three weeds",
        width: 1200,
        height: 800,
      },
    });
    expect(urls[1].searchParams.get("fields.slug")).toBe("how-interest-grows");
  });

  it("throws when the Delivery API answers an HTTP error", async () => {
    deliveryApiServes(500);

    await expect(getBlogPost("how-interest-grows")).rejects.toThrow("HTTP 500");
  });

  it("throws when the post read fails after the listing read", async () => {
    deliveryApiServes({ items: [postEntry(PUBLISHED_POST)] }, 503);

    await expect(getBlogPost("how-interest-grows")).rejects.toThrow("HTTP 503");
  });
});
