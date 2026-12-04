import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import {
  CONTENTFUL_CACHE_PROFILE,
  CONTENT_TYPES,
  contentTag,
  contentTypeTag,
  findEntries,
  findEntry,
  type DeliveredEntry,
  type EntryLookup,
} from "./contentful/delivery";
import { contentfulDate, slugSchema } from "./contentful/fields";
import { landingCopySchema } from "./landing-copy";
import { pageMetadata } from "./metadata";

// Keyword Pages live in Contentful keywordPage entries. The copy is JSON.
// A publish puts a page live at /app/<slug>. A removal takes it down.
// The reads, tags and webhook follow the Blog Post design. See docs/adr/0002-blog-posts.md.

// Every read of a Keyword Page carries this tag. A removal expires it.
export const KEYWORD_PAGE_TYPE_TAG = contentTypeTag(CONTENT_TYPES.keywordPage);

// The listing tag. A new, renamed or removed page changes the listing.
// "#" cannot occur in a slug, so no page tag can equal this tag.
export const KEYWORD_PAGE_LISTING_TAG = `${KEYWORD_PAGE_TYPE_TAG}#listing`;

export function keywordPageTag(slug: string) {
  return contentTag(CONTENT_TYPES.keywordPage, slug);
}

// The page read and the webhook share this lookup, so both read one Delivery API URL.
export function keywordPageLookup(slug: string): EntryLookup {
  return { contentType: CONTENT_TYPES.keywordPage, field: "slug", value: slug };
}

// The copy JSON reuses the landing copy's section shapes. It has no nav and no footer:
// the site gives those. The page shows the sections in the home page's order.
// A Founder can leave out an optional section, but cannot add or reorder one.
const sections = landingCopySchema.shape;

export const keywordPageCopySchema = z.strictObject({
  meta: sections.meta,
  hero: sections.hero,
  howItWorks: sections.howItWorks.optional(),
  meetPippy: sections.meetPippy.optional(),
  insideTheApp: sections.insideTheApp.optional(),
  whoFor: sections.whoFor.optional(),
  beta: sections.beta.optional(),
  faq: sections.faq,
});

export type KeywordPageCopy = z.infer<typeof keywordPageCopySchema>;

export const keywordPageSchema = z.object({
  slug: slugSchema,
  publishDate: contentfulDate,
  // The last day a Founder checked the facts. Empty until the first review.
  lastReviewed: contentfulDate.optional(),
  copy: keywordPageCopySchema,
});

export type KeywordPageSummary = {
  id: string;
  updatedAt: string;
  slug: string;
  publishDate: string;
  lastReviewed?: string;
};

export type KeywordPage = KeywordPageSummary & { copy: KeywordPageCopy };

// Checks the whole entry, copy included. An invalid entry throws.
function toKeywordPage(entry: DeliveredEntry): KeywordPage {
  const parsed = keywordPageSchema.safeParse(entry.fields);
  if (!parsed.success) {
    throw new Error(`The Keyword Page ${entry.id} is invalid:\n${z.prettifyError(parsed.error)}`);
  }
  const { lastReviewed, ...fields } = parsed.data;
  return {
    id: entry.id,
    updatedAt: entry.updatedAt,
    ...fields,
    ...(lastReviewed ? { lastReviewed } : {}),
  };
}

function toSummary({ id, updatedAt, slug, publishDate, lastReviewed }: KeywordPage): KeywordPageSummary {
  return { id, updatedAt, slug, publishDate, ...(lastReviewed ? { lastReviewed } : {}) };
}

// The listing reads the copy too. The copy JSON is the field most likely to be invalid.
// Only the listing can keep an invalid Keyword Page off the site.
// The copy of a Keyword Page is short, so the listing read stays small.
const LISTING_FIELDS = [
  "sys.id",
  "sys.updatedAt",
  "fields.slug",
  "fields.publishDate",
  "fields.lastReviewed",
  "fields.copy",
];

// The one listing read. The sitemap, generateStaticParams and the slug check share it.
// It returns summaries only, so the cached listing holds no copy.
// A failed read throws, so no failure is cached.
export async function getKeywordPageSummaries(): Promise<KeywordPageSummary[]> {
  "use cache";
  cacheTag(KEYWORD_PAGE_TYPE_TAG, KEYWORD_PAGE_LISTING_TAG);
  cacheLife(CONTENTFUL_CACHE_PROFILE);

  const entries = await findEntries(CONTENT_TYPES.keywordPage, {
    select: LISTING_FIELDS,
    order: "fields.slug",
  });
  // Contentful cannot check the copy JSON. An invalid entry leaves the listing.
  // Its URL then returns 404. The sitemap and the build skip it.
  // The other Keyword Pages stay live.
  return entries.flatMap((entry) => {
    try {
      return [toSummary(toKeywordPage(entry))];
    } catch (error) {
      console.error(`getKeywordPageSummaries: leaving out invalid keywordPage ${entry.id}.`, error);
      return [];
    }
  });
}

// Reads one Keyword Page, or null when no published page has this slug.
// The slug comes from the URL. The reader checks it against the cached listing first,
// so an unknown slug costs no Contentful call.
export async function getKeywordPage(slug: string): Promise<KeywordPage | null> {
  const summaries = await getKeywordPageSummaries();
  if (!summaries.some((summary) => summary.slug === slug)) return null;
  return readKeywordPage(slug);
}

// A missing page returns null, and the cache keeps that answer: a removed page must 404.
// A failed read or an invalid entry throws, so the cache keeps nothing.
async function readKeywordPage(slug: string): Promise<KeywordPage | null> {
  "use cache";
  cacheTag(KEYWORD_PAGE_TYPE_TAG, keywordPageTag(slug));
  cacheLife(CONTENTFUL_CACHE_PROFILE);

  const entry = await findEntry(keywordPageLookup(slug));
  if (!entry) return null;
  return toKeywordPage(entry);
}

// The path of a Keyword Page.
export function keywordPagePath(slug: string) {
  return `/app/${slug}`;
}

// The metadata of a Keyword Page: the title and description from its meta section,
// the canonical URL and the Open Graph card.
export function keywordPageMetadata(page: KeywordPage): Metadata {
  return pageMetadata({
    path: keywordPagePath(page.slug),
    title: page.copy.meta.title,
    description: page.copy.meta.description,
  });
}
