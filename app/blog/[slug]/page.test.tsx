import { renderToReadableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SITE_CARD_IMAGE } from "@/lib/metadata";
import { deliveryApiServes, publishedEntry, stubContentful } from "@/lib/test-utils/delivery-api";
import BlogPostPage, { generateMetadata } from "./page";

// The page runs outside Next.js here, so the cache functions do nothing.
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

const SLUG = "debt-payoff-plan";
const CHART = "images.ctfassets.net/space/asset/version/chart.png";

const COVER_ASSET = {
  sys: { id: "cover-1" },
  fields: {
    description: "The garden screen with three weeds",
    file: {
      url: "//images.ctfassets.net/space/cover-1/version/garden.png",
      contentType: "image/png",
      details: { image: { width: 1200, height: 800 } },
    },
  },
};

function serveBlogPost(fields: Record<string, unknown>) {
  const post = publishedEntry("post-1", {
    title: "How to make a debt payoff plan",
    slug: SLUG,
    excerpt: "A plan in four steps.",
    publishDate: "2026-12-17",
    authorName: "The Tend team",
    body: "List your debts.",
    ...fields,
  });
  deliveryApiServes({ blogPost: { items: [post], includes: { Asset: [COVER_ASSET] } } });
}

const props = { params: Promise.resolve({ slug: SLUG }), searchParams: Promise.resolve({}) };

async function pageHtml(body: string) {
  serveBlogPost({ body });
  const stream = await renderToReadableStream(await BlogPostPage(props));
  return new Response(stream).text();
}

stubContentful();

describe("an image in a Blog Post body", () => {
  it.each([`https://${CHART}`, `//${CHART}`])("shows with its alt text and its smaller files (%s)", async (address) => {
    const html = await pageHtml(`Before.\n\n![Two lines fall to zero.](${address})\n\nAfter.`);

    const image = html.match(/<img[^>]*alt="Two lines fall to zero\."[^>]*>/)?.[0];
    expect(image).toContain('loading="lazy"');
    expect(image).toContain(`src="https://${CHART}?fm=webp&amp;q=90&amp;w=1400"`);
    expect(image).toContain(`https://${CHART}?fm=webp&amp;q=90&amp;w=400 400w`);
    expect(image).toContain(`https://${CHART}?fm=webp&amp;q=90&amp;w=800 800w`);
    // The text column, without the padding of the page and the article.
    expect(image).toContain(
      'sizes="(min-width: 816px) 688px, (min-width: 640px) calc(100vw - 128px), calc(100vw - 80px)"',
    );
  });

  it.each([
    ["another host", "https://example.com/space/asset/version/chart.png"],
    ["another host with //", "//example.com/space/asset/version/chart.png"],
    ["a host that starts like Contentful's", "https://images.ctfassets.net.example.com/space/asset/version/chart.png"],
    ["http", `http://${CHART}`],
    ["a site path", "/space/asset/version/chart.png"],
    ["an address that is cut short", "https://images.ctfassets.net/space/asset/version"],
    ["an address that ends with a slash", `https://${CHART}/`],
    ["no URL", "chart.png"],
  ])("shows the alt text only for %s", async (_, address) => {
    const html = await pageHtml(`![Two lines fall to zero.](${address})`);

    expect(html).toContain(">Two lines fall to zero.</p>");
    expect(html).not.toContain("chart.png");
    expect(html).not.toContain('alt="Two lines');
  });
});

describe("the social preview image of a Blog Post", () => {
  it("is the cover image", async () => {
    serveBlogPost({ coverImage: { sys: { type: "Link", linkType: "Asset", id: "cover-1" } } });

    const metadata = await generateMetadata(props);

    const cover = {
      url: "https://images.ctfassets.net/space/cover-1/version/garden.png",
      alt: "The garden screen with three weeds",
      width: 1200,
      height: 800,
    };
    expect(metadata.openGraph?.images).toEqual([cover]);
    expect(metadata.twitter?.images).toEqual([cover]);
  });

  it("is the site card without a cover image", async () => {
    serveBlogPost({});

    const metadata = await generateMetadata(props);

    expect(metadata.openGraph?.images).toEqual([SITE_CARD_IMAGE]);
    // The X card then uses the Open Graph image.
    expect(metadata.twitter).toBeUndefined();
  });
});
