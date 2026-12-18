import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EducationNote } from "@/components/education-note";
import { Beta, Faq, SiteFooter, SiteHeader } from "@/components/landing/sections";
import { LastReviewed } from "@/components/last-reviewed";
import { linkClass } from "@/components/markdown";
import { ToolPageStructuredData } from "@/components/structured-data";
import { DebtPayoffCalculator } from "@/components/tools/debt-payoff-calculator";
import { DebtSnowballCalculator } from "@/components/tools/debt-snowball-calculator";
import { currentMonth } from "@/lib/dates";
import { getLandingCopy } from "@/lib/landing-copy";
import { getToolPage, getToolPageSummaries, toolPageMetadata, type ToolPage } from "@/lib/tool-pages";

// A Tool Page holds one tool, such as the debt payoff calculator. The tool is code.
// Its copy lives in Contentful. There is no /tools index page, so /tools returns 404.

// An unlisted slug waits for its complete static render, not the App Shell.
// notFound() then runs before the response starts, so an unknown slug answers 404, not 200.
export const ensureStatic = "navigation";

// Cache Components needs at least one param. With no Tool Pages, this placeholder
// stands in. It is not a valid slug, so the slug check returns 404 with no Contentful call.
const NO_PAGE_SLUG = "_none";

// Prerenders every known slug, from the cached listing. A page published later renders
// on its first visit: the webhook expires the listing, so the slug check knows it.
export async function generateStaticParams() {
  const pages = await getToolPageSummaries();
  if (pages.length === 0) return [{ slug: NO_PAGE_SLUG }];
  return pages.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: PageProps<"/tools/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await getToolPage(slug);
  if (!page) notFound();
  return toolPageMetadata(page);
}

// The current month, as YYYY-MM, for the debt-free dates of the example in the HTML.
// Cache Components allows new Date() only in a cached function here. currentMonth sets how
// long the page lives, so it renders again when the UTC month changes. The browser uses
// the reader's own month.
async function getServerMonth() {
  "use cache";
  const { month, revalidate } = currentMonth(new Date());
  cacheLife({
    stale: 60 * 5,
    revalidate,
    // As long as a Contentful read. A failed render then keeps the last good page.
    expire: 60 * 60 * 24 * 365,
  });
  return month;
}

// The tool key picks the calculator.
async function Tool({ page, comingSoonNotice }: { page: ToolPage; comingSoonNotice: string }) {
  switch (page.tool) {
    case "debt-payoff":
      return (
        <DebtPayoffCalculator
          example={page.copy.example}
          labels={page.copy.labels}
          secondaryCta={{ ...page.copy.secondaryCta, comingSoonNotice }}
          serverMonth={await getServerMonth()}
        />
      );
    case "debt-snowball":
      return (
        <DebtSnowballCalculator
          example={page.copy.example}
          labels={page.copy.labels}
          secondaryCta={{ ...page.copy.secondaryCta, comingSoonNotice }}
          serverMonth={await getServerMonth()}
        />
      );
  }
}

export default async function ToolPagePage({ params }: PageProps<"/tools/[slug]">) {
  const { slug } = await params;
  const [page, { copy: site }] = await Promise.all([getToolPage(slug), getLandingCopy()]);
  if (!page) notFound();
  const { copy } = page;

  // The page has its own FAQ section. The header FAQ link goes there, not to the home page.
  const nav = site.nav.map((item) => (item.href === "/#faq" ? { ...item, href: "#faq" } : item));

  return (
    <>
      <SiteHeader nav={nav} betaHref="#beta" />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 pt-10 pb-16 sm:px-6 md:pt-16">
          <h1 className="max-w-3xl font-display text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            {copy.intro.heading}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted">{copy.intro.body}</p>
          {copy.readMore && (
            <p className="mt-3 max-w-2xl">
              <Link
                href={copy.readMore.href}
                className={linkClass}
              >
                {copy.readMore.label}
              </Link>
            </p>
          )}
          <div className="mt-8">
            <Tool page={page} comingSoonNotice={site.beta.comingSoonNotice} />
          </div>
        </div>
        {/* The call to action. The feedback line and the notice are the home page's. */}
        <Beta beta={{ ...site.beta, ...copy.cta }} betaLocation="tool_page" />
        <section className="mx-auto w-full max-w-3xl px-4 pt-16 sm:px-6 md:pt-24">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {copy.assumptions.heading}
          </h2>
          <ul className="mt-6 list-disc space-y-2 pl-5 text-muted">
            {copy.assumptions.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <Faq faq={copy.faq} />
        <div className="mx-auto w-full max-w-3xl px-4 pb-16 sm:px-6 md:pb-24">
          <p className="text-sm text-muted">
            <LastReviewed publishDate={page.publishDate} lastReviewed={page.lastReviewed} />
          </p>
          <EducationNote />
        </div>
      </main>
      <SiteFooter footer={site.footer} />
      <ToolPageStructuredData page={page} />
    </>
  );
}
