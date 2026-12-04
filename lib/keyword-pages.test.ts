import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getKeywordPage, getKeywordPageSummaries } from "./keyword-pages";

// The reader runs outside Next.js here, so the cache functions do nothing.
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

type Answer = { items: unknown[] };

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

function pageEntry(fields: Record<string, unknown>, id = `id-${String(fields.slug)}`) {
  return { sys: { id, updatedAt: "2026-12-01T10:00:00Z" }, fields };
}

const COPY = {
  meta: { title: "A debt tracker app with a calm garden", description: "Track each debt as a weed." },
  hero: {
    eyebrow: "Debt tracker app",
    headline: "Track every debt in one calm garden.",
    subhead: "Tend shows each debt as a weed.",
    mediaLabel: "Pippy in its garden",
  },
  insideTheApp: {
    heading: "Inside the app",
    screens: [{ key: "garden", title: "Your garden", body: "Your weeds.", alt: "The Tend home screen." }],
    note: "The screens show sample data.",
  },
  faq: {
    heading: "Questions",
    items: [{ question: "Is Tend a debt tracker?", answer: "Yes. Tend tracks each debt and payment." }],
  },
};

const PUBLISHED = { slug: "debt-tracker", publishDate: "2026-12-02", lastReviewed: "2026-12-03", copy: COPY };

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

describe("getKeywordPage", () => {
  it("returns the copy, slug and dates of a valid Keyword Page", async () => {
    const urls = deliveryApiServes({ items: [pageEntry(PUBLISHED)] }, { items: [pageEntry(PUBLISHED)] });

    const page = await getKeywordPage("debt-tracker");

    expect(page).toEqual({
      id: "id-debt-tracker",
      updatedAt: "2026-12-01T10:00:00Z",
      slug: "debt-tracker",
      publishDate: "2026-12-02",
      lastReviewed: "2026-12-03",
      copy: COPY,
    });
    expect(urls[0].searchParams.get("content_type")).toBe("keywordPage");
    // The listing reads the copy, so it can leave out a page with invalid copy.
    expect(urls[0].searchParams.get("select")?.split(",")).toContain("fields.copy");
    expect(urls[1].searchParams.get("fields.slug")).toBe("debt-tracker");
  });

  it("leaves the review date empty when the page has none", async () => {
    const unreviewed: Record<string, unknown> = { ...PUBLISHED };
    delete unreviewed.lastReviewed;
    deliveryApiServes({ items: [pageEntry(PUBLISHED)] }, { items: [pageEntry(unreviewed)] });

    const page = await getKeywordPage("debt-tracker");

    expect(page?.publishDate).toBe("2026-12-02");
    expect(page).not.toHaveProperty("lastReviewed");
  });

  it.each([
    ["no hero", { ...COPY, hero: undefined }],
    ["no FAQ", { ...COPY, faq: undefined }],
    ["an unknown section", { ...COPY, pricing: { heading: "Pricing" } }],
    ["a nav, which the site gives", { ...COPY, nav: [{ label: "FAQ", href: "/#faq" }] }],
  ])("throws for copy with %s, when the page read serves a version newer than the listing", async (_label, copy) => {
    deliveryApiServes({ items: [pageEntry(PUBLISHED)] }, { items: [pageEntry({ ...PUBLISHED, copy })] });

    await expect(getKeywordPage("debt-tracker")).rejects.toThrow("invalid");
  });

  it("leaves a page with invalid copy out of the listing, so its URL returns 404 and the build never reads it", async () => {
    const noFaq: Record<string, unknown> = { ...COPY };
    delete noFaq.faq;
    const listing = {
      items: [pageEntry({ ...PUBLISHED, copy: noFaq }), pageEntry({ ...PUBLISHED, slug: "debt-payoff-app" })],
    };
    // Outside Next.js nothing caches the listing, so each read is one call.
    const urls = deliveryApiServes(listing, listing);

    expect((await getKeywordPageSummaries()).map((summary) => summary.slug)).toEqual(["debt-payoff-app"]);
    expect(await getKeywordPage("debt-tracker")).toBeNull();
    expect(urls).toHaveLength(2); // two listing reads, no page read
    expect(console.error).toHaveBeenCalled();
  });

  it("returns null for an unknown slug, and reads only the listing", async () => {
    const urls = deliveryApiServes({ items: [pageEntry(PUBLISHED)] });

    const page = await getKeywordPage("made-up-slug");

    expect(page).toBeNull();
    // One call: the listing. In Next.js the listing is cached, so the check costs no call.
    expect(urls).toHaveLength(1);
    expect(urls[0].searchParams.get("select")).not.toBeNull();
  });

  it("throws when the listing read fails", async () => {
    deliveryApiServes(500);

    await expect(getKeywordPage("debt-tracker")).rejects.toThrow("HTTP 500");
  });

  it("throws when the page read fails after the listing read", async () => {
    deliveryApiServes({ items: [pageEntry(PUBLISHED)] }, 503);

    await expect(getKeywordPage("debt-tracker")).rejects.toThrow("HTTP 503");
  });
});
