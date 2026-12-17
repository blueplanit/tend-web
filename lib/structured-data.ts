import { TEND_TEAM_AUTHOR } from "./authors";
import { blogPostPath, type BlogPost } from "./blog-posts";
import { lastReviewedDate } from "./dates";
import { keywordPagePath, type KeywordPage } from "./keyword-pages";
import type { Faq } from "./landing-copy";
import { SITE_URL } from "./site";
import { toolPagePath, type ToolPage } from "./tool-pages";

// The @ids of the site's Organization, WebSite and MobileApplication.
// SiteStructuredData in components/structured-data.tsx declares them.
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;
export const APP_ID = `${SITE_URL}/#app`;

// The questions and answers of a FAQPage.
export function faqMainEntity(items: readonly Faq[]) {
  return items.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  }));
}

// "The Tend team" is the Tend organization, not a person. Any other Author is a Founder.
function author(name: string) {
  return name === TEND_TEAM_AUTHOR ? { "@id": ORGANIZATION_ID } : { "@type": "Person", name };
}

// The BlogPosting JSON-LD of a Blog Post. dateModified is the "Last reviewed" date on the page.
export function blogPostingJsonLd(post: BlogPost) {
  const url = `${SITE_URL}${blogPostPath(post.slug)}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishDate,
    dateModified: lastReviewedDate(post),
    author: author(post.authorName),
    ...(post.coverImage ? { image: [post.coverImage.url] } : {}),
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    publisher: { "@id": ORGANIZATION_ID },
  };
}

// The JSON-LD of a Keyword Page. A FAQPage is a type of WebPage.
// So one node holds the dates, the publisher, the MobileApplication and the FAQ.
// dateModified is the "Last reviewed" date on the page. Tend is the publisher: no byline.
export function keywordPageJsonLd(page: KeywordPage) {
  const url = `${SITE_URL}${keywordPagePath(page.slug)}`;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": url,
    url,
    name: page.copy.meta.title,
    description: page.copy.meta.description,
    datePublished: page.publishDate,
    dateModified: lastReviewedDate(page),
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": APP_ID },
    publisher: { "@id": ORGANIZATION_ID },
    mainEntity: faqMainEntity(page.copy.faq.items),
  };
}

// The JSON-LD of a Tool Page: the calculator as a free WebApplication, and its FAQPage.
// dateModified is the "Last reviewed" date on the page. Tend is the publisher: no byline.
export function toolPageJsonLd(page: ToolPage) {
  const url = `${SITE_URL}${toolPagePath(page.slug)}`;
  const shared = {
    url,
    datePublished: page.publishDate,
    dateModified: lastReviewedDate(page),
    publisher: { "@id": ORGANIZATION_ID },
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "@id": `${url}#calculator`,
        name: page.copy.intro.heading,
        description: page.copy.meta.description,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
        ...shared,
      },
      {
        "@type": "FAQPage",
        "@id": url,
        name: page.copy.meta.title,
        isPartOf: { "@id": WEBSITE_ID },
        mainEntity: faqMainEntity(page.copy.faq.items),
        ...shared,
      },
    ],
  };
}
