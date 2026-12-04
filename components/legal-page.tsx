import { SiteFooter, SiteHeader } from "@/components/landing/sections";
import { MarkdownBody } from "@/components/markdown";
import { formatDate } from "@/lib/dates";
import type { LandingCopy } from "@/lib/landing-copy";
import type { LegalDocument } from "@/lib/legal-documents";

const ALLOWED_ELEMENTS = ["p", "h2", "h3", "ul", "ol", "li", "strong", "em", "a", "br"];

export function LegalPage({ doc, copy }: { doc: LegalDocument; copy: LandingCopy }) {
  return (
    <>
      <SiteHeader nav={copy.nav} />
      <main className="flex-1 px-4 py-12 sm:px-6 md:py-16">
        <article className="mx-auto max-w-3xl rounded-[2rem] bg-white px-6 py-10 sm:px-10 md:py-12">
          <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            {doc.title}
          </h1>
          <p className="mt-3 text-sm text-muted">
            Last updated <time dateTime={doc.lastUpdated}>{formatDate(doc.lastUpdated)}</time>
          </p>
          <div className="mt-5 text-muted">
            <MarkdownBody allowedElements={ALLOWED_ELEMENTS}>{doc.body}</MarkdownBody>
          </div>
        </article>
      </main>
      <SiteFooter disclaimer={copy.footer.disclaimer} />
    </>
  );
}
