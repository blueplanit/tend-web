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
import { AUTHOR_NAMES, type AuthorName } from "./authors";
import { pageMetadata } from "./metadata";

// Blog Posts live in Contentful blogPost entries. The body is Markdown.
// A publish puts a post live. A removal takes it down. There is no default copy.
// See docs/adr/0002-blog-posts.md.

// Every read of a Blog Post carries this tag. A removal expires it.
export const BLOG_POST_TYPE_TAG = contentTypeTag(CONTENT_TYPES.blogPost);

// The listing tag. A new, renamed or removed post changes the listing.
// "#" cannot occur in a slug, so no post tag can equal this tag.
export const BLOG_LISTING_TAG = `${BLOG_POST_TYPE_TAG}#listing`;

export function blogPostTag(slug: string) {
  return contentTag(CONTENT_TYPES.blogPost, slug);
}

// The post read and the webhook share this lookup, so both read one Delivery API URL.
export function blogPostLookup(slug: string): EntryLookup {
  return { contentType: CONTENT_TYPES.blogPost, field: "slug", value: slug };
}

// Lowercase letters and digits, in words joined by single hyphens.
// contentful/migrations/006-blog-post.cjs sets the same rule in Contentful.
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const text = z.string().trim().min(1);

// Contentful stores a date-only field as YYYY-MM-DD. A value can also carry a time.
const contentfulDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/)
  .transform((value) => value.slice(0, 10));

export const blogPostSchema = z.object({
  title: text,
  slug: z.string().regex(SLUG_PATTERN, "Use lowercase letters, digits and single hyphens."),
  excerpt: text.max(160),
  publishDate: contentfulDate,
  body: text, // Markdown
  seoTitle: z.string().trim().optional(),
  authorName: z.enum(AUTHOR_NAMES, { error: `Use one of the allowed Author names: ${AUTHOR_NAMES.join(", ")}.` }),
  // The last day a Founder checked the facts. Empty until the first review.
  lastReviewed: contentfulDate.optional(),
});

const summarySchema = blogPostSchema.omit({ body: true });

// The cover image: a published Contentful image asset. The alt text is the asset description.
export type CoverImage = { url: string; alt: string; width: number; height: number };

export type BlogPostSummary = {
  id: string;
  updatedAt: string;
  title: string;
  seoTitle?: string;
  slug: string;
  excerpt: string;
  publishDate: string;
  authorName: AuthorName;
  lastReviewed?: string;
  coverImage?: CoverImage;
};

export type BlogPost = BlogPostSummary & { body: string };

const assetSchema = z.object({
  fields: z.object({
    description: z.string().optional(),
    file: z.object({
      url: z.string().min(1),
      contentType: z.string().startsWith("image/"),
      details: z.object({
        image: z.object({ width: z.number().positive(), height: z.number().positive() }),
      }),
    }),
  }),
});

// An unpublished or missing asset stays a link. The post then shows no cover image.
function toCoverImage(value: unknown): CoverImage | undefined {
  const asset = assetSchema.safeParse(value);
  if (!asset.success) return undefined;
  const { description, file } = asset.data.fields;
  return {
    // The Delivery API gives a protocol-relative URL.
    url: file.url.startsWith("//") ? `https:${file.url}` : file.url,
    alt: description?.trim() ?? "",
    width: file.details.image.width,
    height: file.details.image.height,
  };
}

function toSummary(entry: DeliveredEntry): BlogPostSummary {
  const { seoTitle, lastReviewed, ...fields } = summarySchema.parse(entry.fields);
  const coverImage = toCoverImage(entry.fields.coverImage);
  return {
    id: entry.id,
    updatedAt: entry.updatedAt,
    ...fields,
    ...(seoTitle ? { seoTitle } : {}),
    ...(lastReviewed ? { lastReviewed } : {}),
    ...(coverImage ? { coverImage } : {}),
  };
}

// Every field except the body. The Blog index and the sitemap need nothing else.
const SUMMARY_FIELDS = [
  "sys.id",
  "sys.updatedAt",
  "fields.title",
  "fields.seoTitle",
  "fields.slug",
  "fields.excerpt",
  "fields.publishDate",
  "fields.authorName",
  "fields.lastReviewed",
  "fields.coverImage",
];

// The one listing read. The Blog index, the sitemap, generateStaticParams and the
// slug check all share it. A failed read throws, so no failure is cached.
export async function getBlogPostSummaries(): Promise<BlogPostSummary[]> {
  "use cache";
  cacheTag(BLOG_POST_TYPE_TAG, BLOG_LISTING_TAG);
  cacheLife(CONTENTFUL_CACHE_PROFILE);

  const entries = await findEntries(CONTENT_TYPES.blogPost, {
    select: SUMMARY_FIELDS,
    order: "-fields.publishDate",
  });
  // Contentful validations block most invalid entries. One that gets through leaves
  // the listing, so its URL returns 404, and the other posts stay live.
  return entries.flatMap((entry) => {
    try {
      return [toSummary(entry)];
    } catch (error) {
      console.error(`getBlogPostSummaries: leaving out invalid blogPost ${entry.id}.`, error);
      return [];
    }
  });
}

// Reads one Blog Post, or null when no published post has this slug.
// The slug comes from the URL. The reader checks it against the cached listing first,
// so an unknown slug costs no Contentful call.
export async function getBlogPost(slug: string): Promise<BlogPost | null> {
  const summaries = await getBlogPostSummaries();
  if (!summaries.some((summary) => summary.slug === slug)) return null;
  return readBlogPost(slug);
}

// A missing post returns null, and the cache keeps that answer: a removed post must 404.
// A failed read or an invalid entry throws, so the cache keeps nothing.
async function readBlogPost(slug: string): Promise<BlogPost | null> {
  "use cache";
  cacheTag(BLOG_POST_TYPE_TAG, blogPostTag(slug));
  cacheLife(CONTENTFUL_CACHE_PROFILE);

  const entry = await findEntry(blogPostLookup(slug));
  if (!entry) return null;
  const { body } = blogPostSchema.parse(entry.fields);
  return { ...toSummary(entry), body };
}

// The path of a Blog Post page.
export function blogPostPath(slug: string) {
  return `/blog/${slug}`;
}

// The metadata of a Blog Post page. The SEO title wins over the heading.
// The excerpt is the meta description. The cover image is the social preview.
export function blogPostMetadata(post: BlogPost): Metadata {
  const base = pageMetadata({
    path: blogPostPath(post.slug),
    title: post.seoTitle || post.title,
    description: post.excerpt,
  });
  const images = post.coverImage
    ? [
        {
          url: post.coverImage.url,
          width: post.coverImage.width,
          height: post.coverImage.height,
          alt: post.coverImage.alt,
        },
      ]
    : undefined;
  return {
    ...base,
    openGraph: {
      ...base.openGraph,
      type: "article",
      publishedTime: post.publishDate,
      ...(images ? { images } : {}),
    },
    // The root layout sets the card type. A page twitter field replaces it whole.
    ...(images ? { twitter: { card: "summary_large_image", images } } : {}),
  };
}
