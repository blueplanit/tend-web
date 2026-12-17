import type { BlogPost } from "@/lib/blog-posts";
import type { KeywordPage } from "@/lib/keyword-pages";
import type { Faq } from "@/lib/landing-copy";
import type { ToolPage } from "@/lib/tool-pages";
import { COMPANY_NAME, FEEDBACK_EMAIL, SITE_NAME, SITE_URL } from "@/lib/site";
import {
  APP_ID,
  blogPostingJsonLd,
  faqMainEntity,
  keywordPageJsonLd,
  ORGANIZATION_ID,
  toolPageJsonLd,
  WEBSITE_ID,
} from "@/lib/structured-data";

// JSON-LD tells search engines and AI assistants what the page describes.
// The < escape blocks script injection through a string value.
function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

export function SiteStructuredData({ description }: { description: string }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Organization",
            "@id": ORGANIZATION_ID,
            name: COMPANY_NAME,
            email: FEEDBACK_EMAIL,
          },
          {
            "@type": "WebSite",
            "@id": WEBSITE_ID,
            name: SITE_NAME,
            url: SITE_URL,
            publisher: { "@id": ORGANIZATION_ID },
          },
          {
            // No "offers": the price is not set. Add it when it is.
            "@type": "MobileApplication",
            "@id": APP_ID,
            name: SITE_NAME,
            url: SITE_URL,
            operatingSystem: "Android, iOS",
            applicationCategory: "FinanceApplication",
            description,
            publisher: { "@id": ORGANIZATION_ID },
          },
        ],
      }}
    />
  );
}

export function FaqStructuredData({ items }: { items: readonly Faq[] }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqMainEntity(items),
      }}
    />
  );
}

export function BlogPostingStructuredData({ post }: { post: BlogPost }) {
  return <JsonLd data={blogPostingJsonLd(post)} />;
}

export function KeywordPageStructuredData({ page }: { page: KeywordPage }) {
  return <JsonLd data={keywordPageJsonLd(page)} />;
}

export function ToolPageStructuredData({ page }: { page: ToolPage }) {
  return <JsonLd data={toolPageJsonLd(page)} />;
}
