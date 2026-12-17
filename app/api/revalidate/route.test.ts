import { revalidatePath, revalidateTag } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LANDING_COPY } from "@/lib/content";
import { DEBT_PAYOFF_COPY, TOOL_PAGE_FIELDS } from "@/lib/test-utils/tool-page-entry";
import { POST } from "./route";

vi.mock("next/cache", () => ({
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

const SECRET = "test-secret";
const PUBLISHED_AT = "2026-12-04T10:00:00.000Z";
const EARLIER = "2026-12-01T10:00:00.000Z";

// The Delivery API is faked at the HTTP level. `serve` answers each call from its URL.
// The fake records each URL, so a test can count the calls.
function deliveryApi(serve: (url: URL) => { items: unknown[] } | number) {
  const urls: URL[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL) => {
      urls.push(url);
      const answer = serve(url);
      return typeof answer === "number"
        ? Response.json({}, { status: answer })
        : Response.json(answer);
    }),
  );
  return urls;
}

const POST_FIELDS = {
  title: "How interest grows",
  slug: "how-interest-grows",
  excerpt: "What daily interest is.",
  publishDate: "2026-12-02",
  body: "## Interest\n\nIt adds up every day.",
  authorName: "The Tend team",
};

function servedEntry(fields: Record<string, unknown>, updatedAt = PUBLISHED_AT, id = "post-1") {
  return { sys: { id, updatedAt }, fields };
}

// A webhook payload holds one value per locale.
function localized(fields: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, { "en-US": value }]));
}

function webhook(
  action: string,
  body: Record<string, unknown>,
  { secret = SECRET, entity = "Entry" }: { secret?: string | null; entity?: string } = {},
) {
  return new Request("https://tend.example/api/revalidate", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-contentful-topic": `ContentManagement.${entity}.${action}`,
      ...(secret ? { "x-revalidate-secret": secret } : {}),
    },
    body: JSON.stringify(body),
  });
}

function entryPayload(
  contentType: string,
  fields: Record<string, unknown> | undefined,
  { id = "post-1", updatedAt = PUBLISHED_AT } = {},
) {
  return {
    sys: { id, updatedAt, contentType: { sys: { id: contentType } } },
    ...(fields ? { fields: localized(fields) } : {}),
  };
}

function expired() {
  return {
    tags: vi.mocked(revalidateTag).mock.calls.map(([tag]) => tag),
    paths: vi.mocked(revalidatePath).mock.calls.map(([path]) => path),
  };
}

beforeEach(() => {
  vi.stubEnv("CONTENTFUL_SPACE_ID", "space");
  vi.stubEnv("CONTENTFUL_DELIVERY_TOKEN", "token");
  vi.stubEnv("CONTENTFUL_REVALIDATE_SECRET", SECRET);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(revalidateTag).mockClear();
  vi.mocked(revalidatePath).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a Blog Post publish", () => {
  it("expires the post and the listing, and refreshes its paths, once the Delivery API serves the version", async () => {
    const urls = deliveryApi(() => ({ items: [servedEntry(POST_FIELDS)] }));

    const response = await POST(webhook("publish", entryPayload("blogPost", POST_FIELDS)));

    expect(response.status).toBe(200);
    expect(expired()).toEqual({
      tags: ["contentful:blogPost:how-interest-grows", "contentful:blogPost#listing"],
      paths: ["/blog", "/blog/how-interest-grows"],
    });
    expect(vi.mocked(revalidateTag).mock.calls[0][1]).toEqual({ expire: 0 });
    // The webhook checks the URL that the post page reads.
    expect(urls[0].searchParams.get("fields.slug")).toBe("how-interest-grows");
  });

  it.each([
    "![A chart](https://images.ctfassets.net/space/asset/version/chart.png)",
    "![A chart](//images.ctfassets.net/space/asset/version/chart.png)",
    "The code `![A chart](https://example.com/chart.png)` is not an image.",
  ])("accepts a body with no wrong image address (%s)", async (body) => {
    const fields = { ...POST_FIELDS, body };
    deliveryApi(() => ({ items: [servedEntry(fields)] }));

    const response = await POST(webhook("publish", entryPayload("blogPost", fields)));

    expect(response.status).toBe(200);
    expect(expired().tags).toContain("contentful:blogPost:how-interest-grows");
  });

  it("waits while the Delivery API still serves the earlier version", async () => {
    vi.useFakeTimers();
    let calls = 0;
    deliveryApi(() => ({
      items: [servedEntry(POST_FIELDS, ++calls < 3 ? EARLIER : PUBLISHED_AT)],
    }));

    const pending = POST(webhook("publish", entryPayload("blogPost", POST_FIELDS)));
    await vi.advanceTimersByTimeAsync(1500);
    expect(expired().tags).toEqual([]);
    await vi.advanceTimersByTimeAsync(1500);
    const response = await pending;

    expect(response.status).toBe(200);
    expect(calls).toBe(3);
    expect(expired().tags).toEqual(["contentful:blogPost:how-interest-grows", "contentful:blogPost#listing"]);
  });
});

describe("a Blog Post removal", () => {
  it.each(["unpublish", "archive", "delete"])(
    "%s expires the type tag and refreshes /blog once the entry is gone",
    async (action) => {
      const urls = deliveryApi(() => ({ items: [] }));

      // A removal payload holds no fields.
      const response = await POST(webhook(action, entryPayload("blogPost", undefined)));

      expect(response.status).toBe(200);
      expect(expired()).toEqual({
        tags: ["contentful:blogPost"],
        paths: ["/blog"],
      });
      expect(urls[0].searchParams.get("sys.id")).toBe("post-1");
    },
  );

  it("waits while the Delivery API still serves the entry", async () => {
    vi.useFakeTimers();
    let calls = 0;
    deliveryApi(() => (++calls < 3 ? { items: [servedEntry(POST_FIELDS)] } : { items: [] }));

    const pending = POST(webhook("unpublish", entryPayload("blogPost", undefined)));
    await vi.advanceTimersByTimeAsync(3000);
    const response = await pending;

    expect(response.status).toBe(200);
    expect(calls).toBe(3);
    expect(expired().tags).toEqual(["contentful:blogPost"]);
  });
});

describe("a rejected Blog Post change", () => {
  it("answers 422 and expires nothing for an invalid Blog Post", async () => {
    const urls = deliveryApi(() => ({ items: [servedEntry(POST_FIELDS)] }));

    const response = await POST(
      webhook("publish", entryPayload("blogPost", { ...POST_FIELDS, slug: "Has Spaces" })),
    );

    expect(response.status).toBe(422);
    expect(expired()).toEqual({ tags: [], paths: [] });
    expect(urls).toHaveLength(0);
  });

  it("answers 422 and expires nothing for an Author name that is not on the allowed list", async () => {
    const urls = deliveryApi(() => ({ items: [servedEntry(POST_FIELDS)] }));

    const response = await POST(
      webhook("publish", entryPayload("blogPost", { ...POST_FIELDS, authorName: "Jane Invented" })),
    );

    expect(response.status).toBe(422);
    expect((await response.json()).error).toContain("authorName");
    expect(expired()).toEqual({ tags: [], paths: [] });
    expect(urls).toHaveLength(0);
  });

  it("answers 422 and expires nothing for a Blog Post with no Author name", async () => {
    const urls = deliveryApi(() => ({ items: [servedEntry(POST_FIELDS)] }));
    const noAuthor: Record<string, unknown> = { ...POST_FIELDS };
    delete noAuthor.authorName;

    const response = await POST(webhook("publish", entryPayload("blogPost", noAuthor)));

    expect(response.status).toBe(422);
    expect(expired()).toEqual({ tags: [], paths: [] });
    expect(urls).toHaveLength(0);
  });

  it.each([
    ["another host", "https://example.com/space/asset/version/chart.png"],
    ["another host with //", "//example.com/space/asset/version/chart.png"],
    ["http", "http://images.ctfassets.net/space/asset/version/chart.png"],
    ["a site path", "/space/asset/version/chart.png"],
    ["an address that is cut short", "https://images.ctfassets.net/space/asset/version"],
  ])("answers 422, names the image address and expires nothing for %s", async (_, address) => {
    const urls = deliveryApi(() => ({ items: [servedEntry(POST_FIELDS)] }));

    const response = await POST(
      webhook("publish", entryPayload("blogPost", { ...POST_FIELDS, body: `![A chart](${address})` })),
    );

    expect(response.status).toBe(422);
    expect((await response.json()).error).toContain(`"${address}"`);
    expect(expired()).toEqual({ tags: [], paths: [] });
    expect(urls).toHaveLength(0);
  });

  it("names each wrong image address, and no good one", async () => {
    deliveryApi(() => ({ items: [servedEntry(POST_FIELDS)] }));
    const body = [
      "![One](https://example.com/one.png)",
      "![Two](https://images.ctfassets.net/space/asset/version/two.png)",
      "| A table |\n|---|\n| ![Three][three] |",
      "[three]: /three.png",
    ].join("\n\n");

    const response = await POST(webhook("publish", entryPayload("blogPost", { ...POST_FIELDS, body })));

    expect(response.status).toBe(422);
    const { error } = await response.json();
    expect(error).toContain('"https://example.com/one.png"');
    expect(error).toContain('"/three.png"');
    expect(error).not.toContain("two.png");
  });

  it.each([
    ["a non-ASCII file name", "![A chart](https://example.com/日本.png)", "https://example.com/日本.png"],
    ["an escaped space", "![A chart](/my%20chart.png)", "/my%20chart.png"],
    ["a space", "![A chart](</my chart.png>)", "/my chart.png"],
    ["a malformed escape", "![A chart](/%E0%A4%A)", "/%E0%A4%A"],
    ["a reference", "![A chart][chart]\n\n[chart]: /日本.png#top", "/日本.png#top"],
  ])("names the image address as the Founder wrote it, with %s", async (_, body, address) => {
    deliveryApi(() => ({ items: [servedEntry(POST_FIELDS)] }));

    const response = await POST(webhook("publish", entryPayload("blogPost", { ...POST_FIELDS, body })));

    expect(response.status).toBe(422);
    expect((await response.json()).error).toContain(`"${address}"`);
  });

  it("answers 409 and names the image address when a newer version with a wrong one is served", async () => {
    const newer = { ...POST_FIELDS, body: "![A chart](https://example.com/chart.png)" };
    deliveryApi(() => ({ items: [servedEntry(newer, "2026-12-04T10:00:05.000Z")] }));

    const response = await POST(webhook("publish", entryPayload("blogPost", POST_FIELDS)));

    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain('"https://example.com/chart.png"');
    expect(expired()).toEqual({ tags: [], paths: [] });
  });

  it("answers 409 and expires nothing when a newer invalid version is served", async () => {
    deliveryApi(() => ({
      items: [servedEntry({ ...POST_FIELDS, excerpt: "x".repeat(161) }, "2026-12-04T10:00:05.000Z")],
    }));

    const response = await POST(webhook("publish", entryPayload("blogPost", POST_FIELDS)));

    expect(response.status).toBe(409);
    expect(expired()).toEqual({ tags: [], paths: [] });
  });

  it("answers 503 and expires nothing when the version is not served within 8 seconds", async () => {
    vi.useFakeTimers();
    deliveryApi(() => ({ items: [servedEntry(POST_FIELDS, EARLIER)] }));

    const pending = POST(webhook("publish", entryPayload("blogPost", POST_FIELDS)));
    await vi.advanceTimersByTimeAsync(9000);
    const response = await pending;

    expect(response.status).toBe(503);
    expect(expired()).toEqual({ tags: [], paths: [] });
  });

  it("answers 503 and expires nothing when a removed entry is still served after 8 seconds", async () => {
    vi.useFakeTimers();
    deliveryApi(() => ({ items: [servedEntry(POST_FIELDS)] }));

    const pending = POST(webhook("delete", entryPayload("blogPost", undefined)));
    await vi.advanceTimersByTimeAsync(9000);
    const response = await pending;

    expect(response.status).toBe(503);
    expect(expired()).toEqual({ tags: [], paths: [] });
  });
});

const KEYWORD_PAGE_FIELDS = {
  slug: "debt-tracker",
  publishDate: "2026-12-02",
  copy: {
    meta: { title: "A debt tracker app", description: "Track each debt as a weed." },
    hero: DEFAULT_LANDING_COPY.hero,
    faq: DEFAULT_LANDING_COPY.faq,
  },
};

describe("a Keyword Page publish", () => {
  it("expires the page and the listing, and refreshes its path, once the Delivery API serves the version", async () => {
    const urls = deliveryApi(() => ({ items: [servedEntry(KEYWORD_PAGE_FIELDS)] }));

    const response = await POST(webhook("publish", entryPayload("keywordPage", KEYWORD_PAGE_FIELDS)));

    expect(response.status).toBe(200);
    expect(expired()).toEqual({
      tags: ["contentful:keywordPage:debt-tracker", "contentful:keywordPage#listing"],
      paths: ["/app/debt-tracker"],
    });
    // The webhook checks the URL that the page reads.
    expect(urls[0].searchParams.get("content_type")).toBe("keywordPage");
    expect(urls[0].searchParams.get("fields.slug")).toBe("debt-tracker");
  });

  it("answers 422 and expires nothing for invalid copy JSON", async () => {
    const urls = deliveryApi(() => ({ items: [servedEntry(KEYWORD_PAGE_FIELDS)] }));
    const noFaq: Record<string, unknown> = { ...KEYWORD_PAGE_FIELDS.copy };
    delete noFaq.faq;

    const response = await POST(
      webhook("publish", entryPayload("keywordPage", { ...KEYWORD_PAGE_FIELDS, copy: noFaq })),
    );

    expect(response.status).toBe(422);
    expect((await response.json()).error).toContain("faq");
    expect(expired()).toEqual({ tags: [], paths: [] });
    expect(urls).toHaveLength(0);
  });

  it("answers 409 and expires nothing when a newer invalid version is served", async () => {
    deliveryApi(() => ({
      items: [servedEntry({ ...KEYWORD_PAGE_FIELDS, slug: "Has Spaces" }, "2026-12-04T10:00:05.000Z")],
    }));

    const response = await POST(webhook("publish", entryPayload("keywordPage", KEYWORD_PAGE_FIELDS)));

    expect(response.status).toBe(409);
    expect(expired()).toEqual({ tags: [], paths: [] });
  });
});

describe("a Keyword Page removal", () => {
  it.each(["unpublish", "archive", "delete"])(
    "%s expires the Keyword Page type tag once the entry is gone",
    async (action) => {
      const urls = deliveryApi(() => ({ items: [] }));

      const response = await POST(webhook(action, entryPayload("keywordPage", undefined, { id: "kw-1" })));

      expect(response.status).toBe(200);
      expect(expired()).toEqual({ tags: ["contentful:keywordPage"], paths: [] });
      expect(urls[0].searchParams.get("content_type")).toBe("keywordPage");
      expect(urls[0].searchParams.get("sys.id")).toBe("kw-1");
    },
  );

  it("answers 503 and expires nothing when the removed entry is still served after 8 seconds", async () => {
    vi.useFakeTimers();
    deliveryApi(() => ({ items: [servedEntry(KEYWORD_PAGE_FIELDS, PUBLISHED_AT, "kw-1")] }));

    const pending = POST(webhook("unpublish", entryPayload("keywordPage", undefined, { id: "kw-1" })));
    await vi.advanceTimersByTimeAsync(9000);
    const response = await pending;

    expect(response.status).toBe(503);
    expect(expired()).toEqual({ tags: [], paths: [] });
  });
});

describe("a Tool Page publish", () => {
  it("expires the page and the listing, and refreshes its path, once the Delivery API serves the version", async () => {
    const urls = deliveryApi(() => ({ items: [servedEntry(TOOL_PAGE_FIELDS)] }));

    const response = await POST(webhook("publish", entryPayload("toolPage", TOOL_PAGE_FIELDS)));

    expect(response.status).toBe(200);
    expect(expired()).toEqual({
      tags: ["contentful:toolPage:debt-payoff-calculator", "contentful:toolPage#listing"],
      paths: ["/tools/debt-payoff-calculator"],
    });
    // The webhook checks the URL that the page reads.
    expect(urls[0].searchParams.get("content_type")).toBe("toolPage");
    expect(urls[0].searchParams.get("fields.slug")).toBe("debt-payoff-calculator");
  });

  it.each([
    ["invalid copy JSON", { ...TOOL_PAGE_FIELDS, copy: { ...DEBT_PAYOFF_COPY, example: undefined } }, "example"],
    ["an unknown tool key", { ...TOOL_PAGE_FIELDS, tool: "mortgage" }, "tool"],
    [
      "a Read more link with no label",
      { ...TOOL_PAGE_FIELDS, copy: { ...DEBT_PAYOFF_COPY, readMore: { href: "/blog/debt-payoff-plan" } } },
      "readMore",
    ],
  ])("answers 422 and expires nothing for %s", async (_label, fields, named) => {
    const urls = deliveryApi(() => ({ items: [servedEntry(TOOL_PAGE_FIELDS)] }));

    const response = await POST(webhook("publish", entryPayload("toolPage", fields)));

    expect(response.status).toBe(422);
    expect((await response.json()).error).toContain(named);
    expect(expired()).toEqual({ tags: [], paths: [] });
    expect(urls).toHaveLength(0);
  });

  // Only a path on this site. Browsers read "//host" and "/\host" as other sites.
  it.each([
    "https://example.com/blog",
    "//example.com/blog",
    "/\\example.com/blog",
    "blog/debt-payoff-plan",
    "/blog/debt payoff",
    "javascript:alert(1)",
  ])("answers 422 and expires nothing for a Read more link to %s", async (href) => {
    const urls = deliveryApi(() => ({ items: [servedEntry(TOOL_PAGE_FIELDS)] }));
    const fields = { ...TOOL_PAGE_FIELDS, copy: { ...DEBT_PAYOFF_COPY, readMore: { label: "Read more", href } } };

    const response = await POST(webhook("publish", entryPayload("toolPage", fields)));

    expect(response.status).toBe(422);
    expect((await response.json()).error).toContain("readMore");
    expect(expired()).toEqual({ tags: [], paths: [] });
    expect(urls).toHaveLength(0);
  });

  it("expires the page for a Read more link to a site path", async () => {
    const fields = {
      ...TOOL_PAGE_FIELDS,
      copy: { ...DEBT_PAYOFF_COPY, readMore: { label: "Read more", href: "/blog/debt-payoff-plan#step-1" } },
    };
    deliveryApi(() => ({ items: [servedEntry(fields)] }));

    const response = await POST(webhook("publish", entryPayload("toolPage", fields)));

    expect(response.status).toBe(200);
    expect(expired().paths).toEqual(["/tools/debt-payoff-calculator"]);
  });
});

describe("a Tool Page removal", () => {
  it.each(["unpublish", "archive", "delete"])(
    "%s expires the Tool Page type tag once the entry is gone",
    async (action) => {
      const urls = deliveryApi(() => ({ items: [] }));

      const response = await POST(webhook(action, entryPayload("toolPage", undefined, { id: "tool-1" })));

      expect(response.status).toBe(200);
      expect(expired()).toEqual({ tags: ["contentful:toolPage"], paths: [] });
      expect(urls[0].searchParams.get("content_type")).toBe("toolPage");
      expect(urls[0].searchParams.get("sys.id")).toBe("tool-1");
    },
  );
});

describe("the webhook guard", () => {
  it.each(["publish", "unpublish", "delete", "archive"])(
    "ignores an Asset %s, with no Delivery API call",
    async (action) => {
      const urls = deliveryApi(() => ({ items: [] }));

      const response = await POST(
        webhook(action, { sys: { id: "cover-1", updatedAt: PUBLISHED_AT } }, { entity: "Asset" }),
      );

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ revalidated: false });
      expect(expired()).toEqual({ tags: [], paths: [] });
      expect(urls).toHaveLength(0);
    },
  );

  it.each([
    ["a wrong", "wrong-secret"],
    ["a missing", null],
  ])("answers 401 for %s secret", async (_label, secret) => {
    const urls = deliveryApi(() => ({ items: [servedEntry(POST_FIELDS)] }));

    const response = await POST(webhook("publish", entryPayload("blogPost", POST_FIELDS), { secret }));

    expect(response.status).toBe(401);
    expect(expired()).toEqual({ tags: [], paths: [] });
    expect(urls).toHaveLength(0);
  });
});

const LEGAL_FIELDS = {
  slug: "privacy",
  title: "Privacy policy",
  description: "What data we collect.",
  lastUpdated: "2026-11-19",
  body: "## Data\n\nWe collect your email.",
};

describe("the landing and legal pages", () => {
  it("a landing publish expires the landing tag only", async () => {
    const fields = { pageKey: "landing", copy: DEFAULT_LANDING_COPY };
    deliveryApi(() => ({ items: [servedEntry(fields)] }));

    const response = await POST(webhook("publish", entryPayload("pageCopy", fields)));

    expect(response.status).toBe(200);
    expect(expired()).toEqual({ tags: ["contentful:pageCopy:landing"], paths: [] });
  });

  it("a legal publish expires that document's tag only", async () => {
    deliveryApi(() => ({ items: [servedEntry(LEGAL_FIELDS)] }));

    const response = await POST(webhook("publish", entryPayload("legalDocument", LEGAL_FIELDS)));

    expect(response.status).toBe(200);
    expect(expired()).toEqual({ tags: ["contentful:legalDocument:privacy"], paths: [] });
  });

  it.each([
    ["pageCopy", "unpublish"],
    ["pageCopy", "delete"],
    ["legalDocument", "archive"],
    ["legalDocument", "delete"],
  ])("a %s %s is ignored, with no Delivery API call", async (contentType, action) => {
    const urls = deliveryApi(() => ({ items: [] }));

    const response = await POST(webhook(action, entryPayload(contentType, undefined)));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ revalidated: false });
    expect(expired()).toEqual({ tags: [], paths: [] });
    expect(urls).toHaveLength(0);
  });
});
