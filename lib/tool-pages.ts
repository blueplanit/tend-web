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
import { contentfulDate, sitePathSchema, slugSchema } from "./contentful/fields";
import { INTEREST_TYPES } from "./debt-payoff";
import { landingCopySchema } from "./landing-copy";
import { pageMetadata, SITE_CARD_IMAGE } from "./metadata";

// Tool Pages live in Contentful toolPage entries. The tool is code. The copy is JSON.
// A publish puts a page live at /tools/<slug>. A removal takes it down.
// The reads, tags and webhook follow the Keyword Page design. See docs/adr/0002-blog-posts.md.

// Every read of a Tool Page carries this tag. A removal expires it.
export const TOOL_PAGE_TYPE_TAG = contentTypeTag(CONTENT_TYPES.toolPage);

// The listing tag. A new, renamed or removed page changes the listing.
// "#" cannot occur in a slug, so no page tag can equal this tag.
export const TOOL_PAGE_LISTING_TAG = `${TOOL_PAGE_TYPE_TAG}#listing`;

export function toolPageTag(slug: string) {
  return contentTag(CONTENT_TYPES.toolPage, slug);
}

// The page read and the webhook share this lookup, so both read one Delivery API URL.
export function toolPageLookup(slug: string): EntryLookup {
  return { contentType: CONTENT_TYPES.toolPage, field: "slug", value: slug };
}

const text = z.string().trim().min(1);

// Text that must hold each placeholder, such as {amount}. The page replaces it with a value
// (lib/fill-text.ts).
function textWith(...placeholders: string[]) {
  const names = placeholders.map((placeholder) => `{${placeholder}}`);
  return text.refine((value) => names.every((name) => value.includes(name)), {
    message: `Include ${names.join(" and ")}.`,
  });
}

// The copy sections of every Tool Page. Each tool adds its own sections to them.
const sharedCopy = {
  meta: landingCopySchema.shape.meta,
  intro: z.strictObject({ heading: text, body: text }),
  // An optional link below the intro, such as to a Blog Post on the same topic.
  readMore: z.strictObject({ label: text, href: sitePathSchema }).optional(),
  // The call to action next to the reader's own results, above the beta buttons
  // (components/tools/secondary-cta.tsx). Each tool decides when it shows.
  secondaryCta: z.strictObject({ heading: text, body: text }),
  assumptions: z.strictObject({ heading: text, items: z.array(text).min(1) }),
  faq: landingCopySchema.shape.faq,
  cta: z.strictObject({ heading: text, body: text }),
};

// The copy of the debt payoff calculator.
export const debtPayoffCopySchema = z.strictObject({
  ...sharedCopy,
  // The worked example that the page opens with. The APR is a percentage: 24 is 24%.
  example: z.strictObject({
    // The heading of the example. It says that the numbers are an example.
    label: text,
    debts: z
      .array(
        z.strictObject({
          name: text,
          balance: z.number().positive(),
          apr: z.number().min(0).max(100),
          minimumPayment: z.number().positive(),
          interestType: z.enum(INTEREST_TYPES),
        }),
      )
      .length(3),
    monthlyAmount: z.number().positive(),
  }),
  labels: z.strictObject({
    // The labels of the debts and the monthly amount. The two interest types have a label each.
    fields: z.strictObject({
      debts: text,
      // The name of a debt until the reader gives it one, such as "Debt 2".
      debt: textWith("number"),
      // Screen readers read it. The field shows the name of the debt.
      name: text,
      balance: text,
      apr: text,
      minimumPayment: text,
      // Screen readers read it, before the two interest types.
      interestType: text,
      compoundsDaily: text,
      simpleDaily: text,
      // The note behind the "?" button. Screen readers read the label of the button.
      interestHelp: z.strictObject({ button: text, note: text }),
      monthlyAmount: text,
      // Screen readers read it. The slider sets the same amount as the field.
      monthlyAmountSlider: text,
      // The example has its own note, because its amount is not the reader's.
      monthlyAmountHelp: z.strictObject({ button: text, note: text, exampleNote: text }),
      // Below the monthly amount, until the results are ready.
      monthlyAmountHint: text,
      // Below the monthly amount, with the results.
      minimumsAndExtra: textWith("minimums", "extra"),
      minimumsOnly: textWith("minimums"),
      // The plan pays the minimums of the open debts, in each month that they are higher.
      belowMinimums: textWith("minimums"),
      addDebt: text,
      // Screen readers read it. The button shows a cross.
      removeDebt: textWith("name"),
      // One example debt: its APR and its minimum payment.
      exampleDebt: textWith("apr", "minimum"),
      // Opens the form. The second label takes over after the reader opens it once.
      enterOwnDebts: text,
      returnToOwnDebts: text,
      // Shows the example again. The form keeps the reader's numbers.
      seeExample: text,
      // Says that the numbers stay in the browser.
      privacyNote: text,
    }),
    results: z.strictObject({
      // Screen readers read it, as the name of the results.
      heading: text,
      // Says that the results are the example's. It never shows with the reader's results.
      exampleNote: text,
      // Names the debts that still miss a usable number. The results leave them out.
      leftOut: textWith("debts"),
      // Screen readers read it, before the two orders. The reader picks the one to see.
      orders: text,
      smallestFirst: text,
      smallestFirstNote: text,
      highestRateFirst: text,
      highestRateFirstNote: text,
      debtFreeDate: text,
      totalInterest: text,
      // In place of a date, when the plan never finishes.
      neverFinishes: text,
      // Where the money above the minimums goes first.
      extraGoesTo: textWith("extra", "debt"),
      exampleExtraGoesTo: textWith("extra", "debt"),
      // In its place: noExtra when there is no extra or no debt can use it, and oneDebtAmount
      // with one debt. The last payment of a debt is smaller, so oneDebtAmount says "up to".
      noExtra: text,
      oneDebtAmount: textWith("amount"),
      // Above the month that clears each debt.
      cleared: text,
      // Screen readers read it, before the list of those months.
      clearedList: text,
      // What a higher monthly amount does, and the button that adds it.
      moreEachMonth: textWith("more", "months"),
      moreEachMonthSameDate: textWith("more"),
      addMore: textWith("more"),
    }),
    messages: z.strictObject({
      // In place of the results, until one debt and the monthly amount are usable. With a
      // usable debt, invalidMonthlyAmount takes the place of the body.
      incomplete: z.strictObject({ heading: text, body: text }),
      // Each one shows at its field, for a wrong value and for an empty field.
      // invalidMonthlyAmount also shows in the results. See incomplete.
      invalidBalance: text,
      invalidApr: text,
      invalidMinimumPayment: text,
      invalidMonthlyAmount: text,
      // The list is full.
      debtLimit: text,
      // The heading of the results. One of these shows (lib/debt-payoff-results.ts).
      neverFinishes: z.strictObject({ heading: text, body: text }),
      oneOrderFinishes: text,
      oneDebt: z.strictObject({ heading: textWith("date"), body: textWith("months", "interest") }),
      sameOrder: z.strictObject({ heading: text, body: textWith("date", "months", "interest") }),
      // The orders differ, but their interest is the same to the cent.
      sameInterest: text,
      lessInterest: textWith("amount"),
      // Below lessInterest: the order that costs less, then the other one.
      highestRateCostsLess: text,
      smallestCostsLess: text,
    }),
  }),
});

export type DebtPayoffCopy = z.infer<typeof debtPayoffCopySchema>;

const pageFields = {
  slug: slugSchema,
  publishDate: contentfulDate,
  // The last day a Founder checked the facts. Empty until the first review.
  lastReviewed: contentfulDate.optional(),
};

// The tool key picks the calculator component and the copy schema. A new tool adds one
// member here, one component, and one key in a new migration.
export const toolPageSchema = z.discriminatedUnion("tool", [
  z.object({ ...pageFields, tool: z.literal("debt-payoff"), copy: debtPayoffCopySchema }),
]);

type ToolPageFields = z.infer<typeof toolPageSchema>;

export type ToolKey = ToolPageFields["tool"];

export type ToolPage = ToolPageFields & { id: string; updatedAt: string };

export type ToolPageSummary = Omit<ToolPage, "copy"> & { heading: string };

export type SecondaryCtaCopy = ToolPage["copy"]["secondaryCta"];

// Checks the whole entry, copy included. An invalid entry throws.
function toToolPage(entry: DeliveredEntry): ToolPage {
  const parsed = toolPageSchema.safeParse(entry.fields);
  if (!parsed.success) {
    throw new Error(`The Tool Page ${entry.id} is invalid:\n${z.prettifyError(parsed.error)}`);
  }
  return { id: entry.id, updatedAt: entry.updatedAt, ...parsed.data };
}

function toSummary({ id, updatedAt, slug, tool, publishDate, lastReviewed, copy }: ToolPage): ToolPageSummary {
  return { id, updatedAt, slug, tool, publishDate, heading: copy.intro.heading, ...(lastReviewed ? { lastReviewed } : {}) };
}

// The listing reads the copy too, so it can find a page with invalid copy JSON.
const LISTING_FIELDS = [
  "sys.id",
  "sys.updatedAt",
  "fields.slug",
  "fields.tool",
  "fields.publishDate",
  "fields.lastReviewed",
  "fields.copy",
];

// The valid pages, and the slugs of the published entries that are invalid.
type ToolPageListing = { pages: ToolPageSummary[]; invalidSlugs: string[] };

// The sitemap, build and slug check use the strict cache key: failures throw.
// The footer has a separate key so it can catch failures INSIDE the cache scope.
// Next's cache transport records thrown errors even when a caller catches them,
// causing an otherwise working page to answer 500. Only this footer fallback is cached.
async function readListing(forFooter = false): Promise<ToolPageListing> {
  "use cache";
  cacheTag(TOOL_PAGE_TYPE_TAG, TOOL_PAGE_LISTING_TAG);

  try {
    const listing = await loadListing();
    cacheLife(CONTENTFUL_CACHE_PROFILE);
    return listing;
  } catch (error) {
    if (!forFooter) throw error;
    console.error("SiteFooter: could not read Tool Pages.", error);
    cacheLife("minutes");
    return { pages: [], invalidSlugs: [] };
  }
}

// Shared query and validation for both cache keys. A successful listing holds
// summaries only, without the full copy JSON.
async function loadListing(): Promise<ToolPageListing> {

  const entries = await findEntries(CONTENT_TYPES.toolPage, {
    select: LISTING_FIELDS,
    order: "fields.slug",
  });
  // Contentful cannot check the copy JSON, so an invalid entry can stay published.
  // The listing keeps its slug apart. The other Tool Pages stay live.
  const listing: ToolPageListing = { pages: [], invalidSlugs: [] };
  for (const entry of entries) {
    try {
      listing.pages.push(toSummary(toToolPage(entry)));
    } catch (error) {
      console.error(`Tool Page listing: the toolPage ${entry.id} is invalid.`, error);
      const slug = slugSchema.safeParse(entry.fields.slug);
      if (slug.success) listing.invalidSlugs.push(slug.data);
    }
  }
  return listing;
}

// The valid Tool Pages. The sitemap lists them and the build renders them. An invalid
// entry is not one of them, so it never fails a build.
export async function getToolPageSummaries(): Promise<ToolPageSummary[]> {
  return (await readListing()).pages;
}

// The footer's failure boundary lives inside readListing's cache scope, so a
// Delivery API failure can omit navigation without poisoning the route render.
export async function getFooterToolPages(): Promise<ToolPageSummary[]> {
  return (await readListing(true)).pages;
}

// Reads one Tool Page, or null when no published page has this slug.
// The reader checks the slug against the cached listing first, so an unknown slug
// costs no Contentful call.
// An invalid entry throws. Next.js then keeps the last good page. A null is a 404, and
// the 404 replaces the last good page.
export async function getToolPage(slug: string): Promise<ToolPage | null> {
  const { pages, invalidSlugs } = await readListing();
  if (invalidSlugs.includes(slug)) {
    throw new Error(`The published Tool Page "${slug}" is invalid. Fix the entry in Contentful.`);
  }
  if (!pages.some((page) => page.slug === slug)) return null;
  return readToolPage(slug);
}

// A missing page returns null, and the cache keeps that answer: a removed page must 404.
// A failed read or an invalid entry throws, so the cache keeps nothing.
async function readToolPage(slug: string): Promise<ToolPage | null> {
  "use cache";
  cacheTag(TOOL_PAGE_TYPE_TAG, toolPageTag(slug));
  cacheLife(CONTENTFUL_CACHE_PROFILE);

  const entry = await findEntry(toolPageLookup(slug));
  if (!entry) return null;
  return toToolPage(entry);
}

// The path of a Tool Page. Every Tool Page sits under /tools/, so one report filter shows them all.
export function toolPagePath(slug: string) {
  return `/tools/${slug}`;
}

// The metadata of a Tool Page: the title and description from its meta section,
// the canonical URL and the Open Graph card.
export function toolPageMetadata(page: ToolPage): Metadata {
  const metadata = pageMetadata({
    path: toolPagePath(page.slug),
    title: page.copy.meta.title,
    description: page.copy.meta.description,
  });
  // A page openGraph field replaces the root one, with the image of app/opengraph-image.tsx.
  // So the card names the site image again. The X card uses it too.
  return { ...metadata, openGraph: { ...metadata.openGraph, images: [SITE_CARD_IMAGE] } };
}
