import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import {
  BLOG_LISTING_TAG,
  BLOG_POST_TYPE_TAG,
  blogPostLookup,
  blogPostPath,
  blogPostPublishSchema,
  blogPostTag,
} from "@/lib/blog-posts";
import {
  CONTENT_TYPES,
  findEntry,
  findEntryById,
  type ContentType,
  type DeliveredEntry,
  type EntryLookup,
} from "@/lib/contentful/delivery";
import {
  KEYWORD_PAGE_LISTING_TAG,
  KEYWORD_PAGE_TYPE_TAG,
  keywordPageLookup,
  keywordPagePath,
  keywordPageSchema,
  keywordPageTag,
} from "@/lib/keyword-pages";
import {
  LANDING_LOOKUP,
  LANDING_PAGE_KEY,
  LANDING_TAG,
  landingCopySchema,
} from "@/lib/landing-copy";
import { legalDocumentSchema, legalLookup, legalTag } from "@/lib/legal-documents";
import {
  TOOL_PAGE_LISTING_TAG,
  TOOL_PAGE_TYPE_TAG,
  toolPageLookup,
  toolPagePath,
  toolPageSchema,
  toolPageTag,
} from "@/lib/tool-pages";

// The Contentful webhook calls this route when an entry changes.
//
// Publish: it confirms the Delivery API serves the new version and that the served
// version is valid. Then it expires the entry's cache tags at once, so the next visit
// rebuilds the page. Invalid content expires nothing: 422 when the published content
// is invalid, 409 when the served version is.
//
// Unpublish, archive and delete: only a Blog Post, a Keyword Page or a Tool Page leaves
// the site. The route waits until the Delivery API stops serving it, then expires every
// read of its content type. The landing and legal pages ignore a removal, so the site never
// loses those pages.
//
// Asset topics are ignored. Acting on them would let one deleted image expire every post.
// See docs/adr/0001-contentful-content.md, docs/adr/0002-blog-posts.md and asv2-web docs/adr/0003.

const SECRET_HEADER = "x-revalidate-secret";
const TOPIC_HEADER = "x-contentful-topic";
const LOCALE = "en-US";

const ENTRY_ENTITY = "Entry";
const BLOG_INDEX_PATH = "/blog";
const PUBLISH_ACTION = "publish";
const REMOVAL_ACTIONS = ["unpublish", "archive", "delete"];

// The content types that a removal takes off the site, and what the removal expires.
// The payload names no slug, so the type tag expires every read of the content type.
// The removed slug leaves the listing, and its URL then returns 404.
// The sitemap renders on each request, so the type tag reaches it too. See ADR-0002 decision 3.
const REMOVABLE: Partial<Record<string, Expiry>> = {
  [CONTENT_TYPES.blogPost]: { tags: [BLOG_POST_TYPE_TAG], paths: [BLOG_INDEX_PATH] },
  // No Keyword Page index exists, so no path needs a refresh.
  [CONTENT_TYPES.keywordPage]: { tags: [KEYWORD_PAGE_TYPE_TAG], paths: [] },
  // No Tool Page index exists either.
  [CONTENT_TYPES.toolPage]: { tags: [TOOL_PAGE_TYPE_TAG], paths: [] },
};

// Contentful accepts a change before its Delivery API serves it. A visit inside
// that lag would refill the cache with the old version for the whole backstop window.
const CONFIRM_TIMEOUT_MS = 8000;
const CONFIRM_POLL_MS = 1000;

const sysSchema = z.object({
  id: z.string(),
  contentType: z.object({ sys: z.object({ id: z.string() }) }),
});

const publishPayloadSchema = z.object({
  sys: sysSchema.extend({
    updatedAt: z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Not a date."),
  }),
  fields: z.record(z.string(), z.record(z.string(), z.unknown())).default({}),
});

// A removal payload holds no fields, so it names no slug.
const removalPayloadSchema = z.object({ sys: sysSchema });

// What one change expires: cache tags, and the rendered routes to refresh by path.
type Expiry = { tags: string[]; paths: string[] };

// A valid entry names what it expires and the lookup its page reader uses.
type Target = (Expiry & { lookup: EntryLookup }) | { ignore: string } | { reject: string };

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Invalid secret." }, { status: 401 });
  }

  // A topic reads ContentManagement.<entity>.<action>, such as ContentManagement.Entry.publish.
  const topic = request.headers.get(TOPIC_HEADER) ?? "";
  const [, entity, action] = topic.split(".");
  if (entity !== ENTRY_ENTITY) {
    return ignored(`Topic "${topic}" changes nothing on the site. The site reads entries only.`);
  }

  const body = await request.json().catch(() => null);
  if (action === PUBLISH_ACTION) return handlePublish(body);
  if (REMOVAL_ACTIONS.includes(action)) return handleRemoval(body, action);
  return ignored(`Topic "${topic}" changes nothing on the site.`);
}

async function handlePublish(body: unknown) {
  const parsed = publishPayloadSchema.safeParse(body);
  if (!parsed.success) return notAnEntry();
  const { sys, fields } = parsed.data;
  const contentType = sys.contentType.sys.id;

  // The webhook payload holds one value per locale. Read the site's locale.
  const published = resolveTarget(
    contentType,
    Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, value[LOCALE]])),
  );
  if ("ignore" in published) return ignored(published.ignore);
  if ("reject" in published) {
    console.error(`Revalidate rejected ${sys.id}:`, published.reject);
    return Response.json({ error: published.reject }, { status: 422 });
  }

  // 503 lets Contentful retry. The cache stays as it is until the change is served.
  const expected = Date.parse(sys.updatedAt);
  const lookup = published.lookup;
  const answer = await waitUntilServed(
    `${lookup.contentType} "${lookup.value}"`,
    (signal) => findEntry(lookup, signal),
    (entry) => entry !== null && Date.parse(entry.updatedAt) >= expected,
  );
  const delivered = answer?.entry;
  if (!delivered) return unconfirmed();

  // A later publish can overtake this one. Check the version the site will read,
  // so an invalid later publish never replaces the cached good copy.
  const served = resolveTarget(contentType, delivered.fields);
  if ("ignore" in served) return ignored(served.ignore);
  if ("reject" in served) {
    console.error(`Revalidate found an invalid served version of ${sys.id}:`, served.reject);
    return Response.json(
      { error: `The Delivery API serves a newer version that is invalid. Nothing expired.\n${served.reject}` },
      { status: 409 },
    );
  }

  return expire(served);
}

async function handleRemoval(body: unknown, action: string) {
  const parsed = removalPayloadSchema.safeParse(body);
  if (!parsed.success) return notAnEntry();
  const { id } = parsed.data.sys;
  const contentType = parsed.data.sys.contentType.sys.id;

  // The landing and legal pages always need their entry. See ADR-0001 decision 4.
  const expiry = REMOVABLE[contentType];
  if (!expiry) {
    return ignored(`A ${action} of content type "${contentType}" changes nothing on the site.`);
  }

  // The payload names no slug, so the webhook cannot use the page read's lookup.
  // It polls by entry ID. See docs/adr/0002-blog-posts.md, decision 7.
  const removed = await waitUntilServed(
    `${contentType} ${id}`,
    (signal) => findEntryById(contentType as ContentType, id, signal),
    (entry) => entry === null,
  );
  if (!removed) return unconfirmed();

  return expire(expiry);
}

function isAuthorized(request: Request) {
  const expected = process.env.CONTENTFUL_REVALIDATE_SECRET;
  const given = request.headers.get(SECRET_HEADER);
  if (!expected || !given) return false;
  const givenBytes = Buffer.from(given);
  const expectedBytes = Buffer.from(expected);
  return givenBytes.length === expectedBytes.length && timingSafeEqual(givenBytes, expectedBytes);
}

// Names what a version of an entry expires, or why it expires nothing.
// `fields` holds one value per field, for the site's locale.
function resolveTarget(contentType: string, fields: Record<string, unknown>): Target {
  if (contentType === CONTENT_TYPES.pageCopy) {
    if (fields.pageKey !== LANDING_PAGE_KEY) {
      return { ignore: "This pageCopy entry is not used by a page." };
    }
    const copy = landingCopySchema.safeParse(fields.copy);
    if (!copy.success) {
      return { reject: `The landing copy JSON is invalid:\n${z.prettifyError(copy.error)}` };
    }
    return { tags: [LANDING_TAG], paths: [], lookup: LANDING_LOOKUP };
  }

  if (contentType === CONTENT_TYPES.legalDocument) {
    const doc = legalDocumentSchema.safeParse(fields);
    if (!doc.success) {
      return { reject: `The legal document is invalid:\n${z.prettifyError(doc.error)}` };
    }
    return { tags: [legalTag(doc.data.slug)], paths: [], lookup: legalLookup(doc.data.slug) };
  }

  if (contentType === CONTENT_TYPES.blogPost) {
    const post = blogPostPublishSchema.safeParse(fields);
    if (!post.success) {
      return { reject: `The Blog Post is invalid:\n${z.prettifyError(post.error)}` };
    }
    const { slug } = post.data;
    // The listing tag also expires a renamed slug: the old slug leaves the listing.
    // The sitemap renders on each request, so the listing tag reaches it too.
    return {
      tags: [blogPostTag(slug), BLOG_LISTING_TAG],
      paths: [BLOG_INDEX_PATH, blogPostPath(slug)],
      lookup: blogPostLookup(slug),
    };
  }

  if (contentType === CONTENT_TYPES.keywordPage) {
    const page = keywordPageSchema.safeParse(fields);
    if (!page.success) {
      return { reject: `The Keyword Page is invalid:\n${z.prettifyError(page.error)}` };
    }
    const { slug } = page.data;
    // The listing tag also expires a renamed slug, and it reaches the sitemap.
    return {
      tags: [keywordPageTag(slug), KEYWORD_PAGE_LISTING_TAG],
      paths: [keywordPagePath(slug)],
      lookup: keywordPageLookup(slug),
    };
  }

  if (contentType === CONTENT_TYPES.toolPage) {
    const page = toolPageSchema.safeParse(fields);
    if (!page.success) {
      return { reject: `The Tool Page is invalid:\n${z.prettifyError(page.error)}` };
    }
    const { slug } = page.data;
    // The listing tag also expires a renamed slug, and it reaches the sitemap.
    return {
      tags: [toolPageTag(slug), TOOL_PAGE_LISTING_TAG],
      paths: [toolPagePath(slug)],
      lookup: toolPageLookup(slug),
    };
  }

  return { ignore: `No page reads content type "${contentType}".` };
}

// Polls the Delivery API until `isDone` accepts what it serves. Returns that answer,
// or null when the deadline passes. The answer wraps the entry, because a removal
// waits for an entry of null. Each request gets the time left before the deadline,
// so a stalled request cannot hold the webhook past CONFIRM_TIMEOUT_MS.
async function waitUntilServed(
  logLabel: string,
  read: (signal: AbortSignal) => Promise<DeliveredEntry | null>,
  isDone: (entry: DeliveredEntry | null) => boolean,
): Promise<{ entry: DeliveredEntry | null } | null> {
  const deadline = Date.now() + CONFIRM_TIMEOUT_MS;

  for (;;) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return null;

    const answer = await read(AbortSignal.timeout(remaining)).then(
      (entry) => ({ entry }),
      (error) => {
        console.error(`Revalidate could not read ${logLabel}:`, error);
        return null;
      },
    );
    if (answer && isDone(answer.entry)) return answer;

    const wait = Math.min(CONFIRM_POLL_MS, deadline - Date.now());
    if (wait <= 0) return null;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

function expire({ tags, paths }: Expiry) {
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  for (const path of paths) revalidatePath(path);
  return Response.json({ revalidated: true, tags, paths });
}

function ignored(reason: string) {
  return Response.json({ revalidated: false, reason });
}

function notAnEntry() {
  return Response.json({ error: "The payload is not a Contentful entry." }, { status: 400 });
}

function unconfirmed() {
  return Response.json(
    { error: `The Delivery API did not serve the change within ${CONFIRM_TIMEOUT_MS / 1000} seconds.` },
    { status: 503 },
  );
}
