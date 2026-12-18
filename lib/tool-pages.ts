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
import { INTEREST_TYPES, MAXIMUM_MONTHS } from "./debt-payoff";
import { MAXIMUM_DEBTS } from "./debt-payoff-form";
import { DEBT_TYPES } from "./debt-types";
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

// The labels of the debt fields and the monthly amount. The parts of the form in
// components/tools/ read them, so every calculator with these fields has the same labels.
const debtFieldsSchema = z.strictObject({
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
});

// The messages of the debt fields and the monthly amount. Every calculator with these fields has them.
const formMessages = {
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
};

// One debt of an example. The APR is a percentage: 24 is 24%.
const exampleDebtSchema = z.strictObject({
  name: text,
  balance: z.number().positive(),
  apr: z.number().min(0).max(100),
  minimumPayment: z.number().positive(),
  interestType: z.enum(INTEREST_TYPES),
});

// One plan change of the debt snowball calculator's example (lib/debt-snowball.ts), with no id.
// Month 1 is the first month of the plan. A change cannot start after the last month of the maths.
const exampleMonth = z.int().min(1).max(MAXIMUM_MONTHS);
const exampleChangeSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("minimumsOnly"), startMonth: exampleMonth, length: exampleMonth }),
  z.strictObject({
    type: z.literal("differentAmount"),
    startMonth: exampleMonth,
    length: exampleMonth,
    amount: z.number().positive(),
  }),
  z.strictObject({ type: z.literal("oneTimeExtra"), startMonth: exampleMonth, amount: z.number().positive() }),
]);

// The copy of the debt payoff calculator.
export const debtPayoffCopySchema = z.strictObject({
  ...sharedCopy,
  // The worked example that the page opens with. The APR is a percentage: 24 is 24%.
  example: z.strictObject({
    // The heading of the example. It says that the numbers are an example.
    label: text,
    debts: z.array(exampleDebtSchema).length(3),
    monthlyAmount: z.number().positive(),
  }),
  labels: z.strictObject({
    // The labels of the debts and the monthly amount. The two interest types have a label each.
    fields: debtFieldsSchema,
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
      ...formMessages,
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

// The debt fields of the debt snowball calculator. A "Type of debt" menu takes the place of the
// two interest choices: interestType is its label, and interestHelp is the note next to the
// first debt's menu.
const debtSnowballFieldsSchema = debtFieldsSchema.omit({ compoundsDaily: true, simpleDaily: true }).extend({
  // The name of each type in the menu (lib/debt-types.ts). Each type needs one, and no other
  // key is valid.
  debtTypes: z.record(z.enum(DEBT_TYPES), text),
  // Below the menu, in smaller text: how the plan adds interest for the chosen type. Screen
  // readers read it as the description of the menu.
  interestNotes: z.strictObject({ compoundsDaily: text, simpleDaily: text }),
});

// The copy of the debt snowball calculator. The form has the fields of the debt payoff
// calculator, with a "Type of debt" menu in place of the two interest choices. The results show
// one plan: smallest balance first (snowball).
export const debtSnowballCopySchema = z.strictObject({
  ...sharedCopy,
  // The worked example that the page opens with.
  example: z.strictObject({
    // The heading of the example. It says that the numbers are an example.
    label: text,
    debts: z.array(exampleDebtSchema).min(1).max(MAXIMUM_DEBTS),
    monthlyAmount: z.number().positive(),
    // Up to two plan changes, to show the reader what adjusted months do.
    changes: z.array(exampleChangeSchema).max(2).default([]),
  }),
  labels: z.strictObject({
    fields: debtSnowballFieldsSchema,
    // The debt-free date, the months and the total interest, in both summaries.
    summary: z.strictObject({
      // Before the date, while the example shows.
      exampleTag: text,
      debtFreeDate: textWith("date"),
      monthsAndInterest: textWith("months", "interest"),
      // In place of the date, when the plan never finishes.
      neverFinishes: text,
    }),
    results: z.strictObject({
      // The heading of the reader's results, and of the example's results.
      heading: text,
      exampleHeading: text,
      // The summary of the current plan below the charts. Existing entries use this default.
      summaryHeading: text.default("Summary"),
      summaryMonthsAndInterest: textWith("months", "interest").default("{months} · {interest} total interest paid"),
      summaryAdjustedMonthsNote: text.default("This estimate accounts for the adjusted months."),
      // Below the heading.
      estimateNote: text,
      // Names the debts that still miss a usable number. The results leave them out.
      leftOut: textWith("debts"),
      // Screen readers read it, before the list of payoff months.
      paidOffList: text,
      // One debt in the list, such as "Card A paid off: month 5". Its calendar month shows next to it.
      paidOff: textWith("name", "month"),
      notPaidOff: textWith("name"),
      // The plan compared with minimums only. The new layout fields default for older Contentful
      // entries; result is retained as an optional legacy field.
      minimumsOnly: z.strictObject({
        heading: text.default("If you paid only the minimums"),
        detail: textWith("months", "interest").default("{months} · {interest} total interest paid"),
        comparison: textWith("months", "amount").default(
          "Compared with your snowball: {months} longer · {amount} more interest",
        ),
        result: textWith("date", "interest").optional(),
        later: textWith("months", "amount"),
        sameMonth: textWith("amount"),
        same: text,
        neverFinishes: text,
      }),
      // One neutral line on the other Payoff method, then the link. result takes one of the three
      // interest texts as {interest} and one of the three month texts as {finish}.
      highestRateFirst: z.strictObject({
        result: textWith("interest", "finish"),
        lessInterest: textWith("amount"),
        moreInterest: textWith("amount"),
        sameInterest: text,
        sooner: textWith("months"),
        later: textWith("months"),
        sameMonth: text,
        // In place of result: the two orders are the same.
        sameOrder: text,
        // In place of result when the plan of one Payoff method or both do not finish within 600
        // months. {date} is the payoff date of the plan that finishes.
        onlyHighestFinishes: textWith("date"),
        onlySnowballFinishes: textWith("date"),
        neitherFinishes: text,
        link: z.strictObject({ label: text, href: sitePathSchema }),
      }),
    }),
    // The optional section that adjusts specific months with plan changes
    // (components/tools/adjust-months.tsx), and what the results say about them.
    adjustMonths: z.strictObject({
      // The button that opens the section, with its line below it and a tag.
      heading: text,
      body: text,
      optional: text,
      // Above the strip of calendar months.
      hint: text,
      // Screen readers read it, as the name of the strip.
      months: text,
      // Each month of the strip. Screen readers read the calendar month, the rule, then these.
      payment: textWith("amount"),
      afterPlan: text,
      paidOff: textWith("debts"),
      // Below the strip: what the dot on a month means.
      paidOffKey: text,
      // A month with no plan change: the first choice of the month sheet. The other choices
      // and the names on the strip are keepPlan.changes.
      usualPlan: text,
      // One chip for each plan change. {months} is one calendar month, or span for more.
      chips: z.strictObject({
        span: textWith("from", "to"),
        minimumsOnly: textWith("months"),
        differentAmount: textWith("months", "amount"),
        oneTimeExtra: textWith("month", "amount"),
        // Screen readers read it. The button shows a cross.
        remove: textWith("change"),
      }),
      // The list of plan changes is full.
      limit: text,
      // The sheet that sets one month. Its heading is the calendar month.
      sheet: z.strictObject({
        // Screen readers read it, before the choices.
        choice: text,
        // The usual plan: planNote gives the monthly amount. planMinimumsNote takes its place
        // when the monthly amount is below the minimums of the month, so the plan pays them.
        planNote: textWith("amount"),
        planMinimumsNote: textWith("amount"),
        minimumsOnlyNote: textWith("amount"),
        differentAmountNote: text,
        amount: text,
        length: text,
        // Screen readers read them. The buttons show "−" and "+".
        fewerMonths: text,
        moreMonths: text,
        extraNote: text,
        invalidAmount: text,
        // Under a different amount: the minimums of the sheet's month, the least it can be. When
        // the amount is less, belowMinimums says the plan pays the minimums, and useMinimumsOnly
        // is a button that changes the choice to minimums only.
        minimumsHelp: textWith("month", "amount"),
        belowMinimums: textWith("amount", "minimums"),
        useMinimumsOnly: text,
        // Screen readers read it. The button shows a cross.
        close: text,
        done: text,
      }),
      // Notes beside the plan changes. lateFees comes after the raised note.
      notes: z.strictObject({
        raisedOne: textWith("month"),
        raisedMany: textWith("count"),
        lateFees: text,
        noEffect: textWith("months"),
      }),
      // Older Contentful entries may still include the former comparison text.
      result: z.strictObject({
        result: textWith("date", "interest"),
        comparison: textWith("finish", "interest"),
        sooner: textWith("months"),
        later: textWith("months"),
        sameMonth: text,
        lessInterest: textWith("amount"),
        moreInterest: textWith("amount"),
        sameInterest: text,
        same: text,
        baseNeverFinishes: text,
        neverFinishes: text,
      }).optional(),
    }),
    // The two charts below the results: the total balance, then the payment of each month.
    // They share the month axis. Each chart has a text version for screen readers.
    charts: z.strictObject({
      // The month axis of both charts. Its first tick is "now", before month 1.
      monthAxis: text,
      now: text,
      balance: z.strictObject({
        // The title states the point. One of these four shows.
        sooner: textWith("months"),
        sameMonth: text,
        minimumsNeverFinish: text,
        neverFinishes: text,
        axis: text,
        // The legend: the two lines and the adjusted months. Each payoff marker uses
        // results.paidOff, such as "Card A paid off: month 6".
        snowball: text,
        minimumsOnly: text,
        adjustedMonths: text,
        // At the end of the minimums-only line, such as "Month 48", or at the right edge
        // when the line does not get to $0.
        minimumsLineEnd: textWith("month"),
        minimumsLineNoEnd: text,
        // Screen readers read these, then the payoff markers and the adjusted months.
        start: textWith("amount"),
        snowballEnd: textWith("month"),
        snowballNoEnd: text,
        minimumsEnd: textWith("month"),
        minimumsNoEnd: text,
      }),
      payments: z.strictObject({
        // The title states the point, such as "When Card A is paid off, its payment moves to
        // Card B". title shows when no payment moves.
        rollover: textWith("first", "next"),
        title: text,
        axis: text,
        // Screen readers read one line for each run of months with the same payments.
        // {payments} is a list such as "Card A $230, Card B $90".
        stage: textWith("months", "payments"),
        adjustedStage: textWith("months", "change", "payments"),
      }),
      // Screen readers read these. A run of months, or one month.
      monthRange: textWith("first", "last"),
      oneMonth: textWith("month"),
      // One adjusted month, or a run of them, such as "Months 3 to 4: minimums only".
      adjustedMonth: textWith("months", "change"),
      // The type of plan change in an adjusted month.
      changes: z.strictObject({ minimumsOnly: text, differentAmount: text, oneTimeExtra: text }),
    }),
    messages: z.strictObject({
      ...formMessages,
      // In place of the results heading, when the plan never finishes.
      neverFinishes: z.strictObject({ heading: text, body: text }),
    }),
    // The plan to keep: a printed checklist and a CSV file (lib/debt-snowball-keep.ts).
    keepPlan: z.strictObject({
      // The two buttons.
      print: text,
      download: text,
      // The names of the three kinds of plan change. The "Adjust specific months" section shows
      // them too: on the strip of months, keep each word to about 9 letters. raised comes after
      // printout.differentAmount in the printout and the CSV when the tool raised the amount to the
      // minimums.
      changes: z.strictObject({ minimumsOnly: text, differentAmount: text, oneTimeExtra: text, raised: text }),
      // The printout shows the results heading, the summary line and the estimate note too.
      printout: z.strictObject({
        method: textWith("amount"),
        // Below the method, when a month is adjusted. {mark} is the mark of those months.
        adjustedNote: textWith("mark"),
        // The column headers. A column for each debt, with its name, comes after month.
        month: text,
        total: text,
        note: text,
        // After the payment that pays off a debt.
        paidOff: text,
        // In the note column of the printout and the plan change column of the CSV, in place of
        // changes.differentAmount and changes.oneTimeExtra.
        differentAmount: textWith("amount"),
        oneTimeExtra: textWith("amount"),
        footer: text,
      }),
      csv: z.strictObject({
        // The column headers.
        month: text,
        calendarMonth: text,
        debt: text,
        payment: text,
        balance: text,
        change: text,
        // {month} is the month of the download, as YYYY-MM. The page adds ".csv".
        fileName: textWith("month"),
      }),
    }),
  }),
});

export type DebtSnowballCopy = z.infer<typeof debtSnowballCopySchema>;

// The labels and messages that the parts of the debt form read. Only the debt payoff calculator
// has the labels of the two interest choices.
type DebtPayoffFieldsCopy = z.infer<typeof debtFieldsSchema>;
export type InterestChoiceCopy = Pick<DebtPayoffFieldsCopy, "compoundsDaily" | "simpleDaily">;
export type DebtFieldsCopy = Omit<DebtPayoffFieldsCopy, keyof InterestChoiceCopy>;
export type DebtFormLabels = {
  fields: DebtFieldsCopy;
  messages: Pick<DebtSnowballCopy["labels"]["messages"], keyof typeof formMessages>;
};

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
  z.object({ ...pageFields, tool: z.literal("debt-snowball"), copy: debtSnowballCopySchema }),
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
