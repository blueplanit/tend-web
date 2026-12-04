import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EducationNote } from "@/components/education-note";
import {
  Beta,
  Faq,
  Hero,
  HowItWorks,
  InsideTheApp,
  MeetPippy,
  SiteFooter,
  SiteHeader,
  WhoFor,
} from "@/components/landing/sections";
import { LastReviewed } from "@/components/last-reviewed";
import { KeywordPageStructuredData } from "@/components/structured-data";
import { getKeywordPage, getKeywordPageSummaries, keywordPageMetadata } from "@/lib/keyword-pages";
import { getLandingCopy } from "@/lib/landing-copy";

// A Keyword Page presents Tend for one search phrase. It uses the home page's sections,
// in the home page's order. There is no /app index page, so /app returns 404.

// An unlisted slug waits for its complete static render, not the App Shell.
// notFound() then runs before the response starts, so an unknown slug answers 404, not 200.
export const ensureStatic = "navigation";

// Cache Components needs at least one param. With no Keyword Pages, this placeholder
// stands in. It is not a valid slug, so the slug check returns 404 with no Contentful call.
const NO_PAGE_SLUG = "_none";

// Prerenders every known slug, from the cached listing. A page published later renders
// on its first visit: the webhook expires the listing, so the slug check knows it.
export async function generateStaticParams() {
  const pages = await getKeywordPageSummaries();
  if (pages.length === 0) return [{ slug: NO_PAGE_SLUG }];
  return pages.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: PageProps<"/app/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await getKeywordPage(slug);
  if (!page) notFound();
  return keywordPageMetadata(page);
}

export default async function KeywordPagePage({ params }: PageProps<"/app/[slug]">) {
  const { slug } = await params;
  const [page, { copy: site }] = await Promise.all([getKeywordPage(slug), getLandingCopy()]);
  if (!page) notFound();
  const { copy } = page;

  // The hero buttons need the "coming soon" notice. A page with no beta section uses the
  // home page's notice.
  const comingSoonNotice = (copy.beta ?? site.beta).comingSoonNotice;

  // The header "Get the beta" link goes to the beta buttons on this Keyword Page.
  // The reader stays here. A beta button click then carries the location keyword_page.
  // With no beta section, the link goes to the hero.
  const betaHref = copy.beta ? "#beta" : "#top";

  // Each Keyword Page has its own FAQ section. The header FAQ link goes there, not to the home page.
  // The other header links stay on the home page.
  const nav = site.nav.map((item) => (item.href === "/#faq" ? { ...item, href: "#faq" } : item));

  return (
    <>
      <SiteHeader nav={nav} betaHref={betaHref} />
      <main className="flex-1">
        <Hero hero={copy.hero} comingSoonNotice={comingSoonNotice} betaLocation="keyword_page" />
        {copy.howItWorks && <HowItWorks howItWorks={copy.howItWorks} />}
        {copy.meetPippy && <MeetPippy meetPippy={copy.meetPippy} />}
        {copy.insideTheApp && <InsideTheApp insideTheApp={copy.insideTheApp} />}
        {copy.whoFor && <WhoFor whoFor={copy.whoFor} />}
        {copy.beta && <Beta beta={copy.beta} betaLocation="keyword_page" />}
        <Faq faq={copy.faq} />
        <div className="mx-auto w-full max-w-3xl px-4 pb-16 sm:px-6 md:pb-24">
          <p className="text-sm text-muted">
            <LastReviewed publishDate={page.publishDate} lastReviewed={page.lastReviewed} />
          </p>
          <EducationNote />
        </div>
      </main>
      <SiteFooter disclaimer={site.footer.disclaimer} />
      <KeywordPageStructuredData page={page} />
    </>
  );
}
