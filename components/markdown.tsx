import Link from "next/link";
import Markdown, { type Components } from "react-markdown";
import { contentfulImage } from "@/lib/contentful/images";
import { GFM_PLUGINS } from "@/lib/markdown-plugins";

// Renders Markdown from Contentful in Tend's styles. Raw HTML is never rendered.
// Each page names the elements it allows. A disallowed element shows its text only.
// `gfm` adds tables, strikethrough and bare-URL links (GitHub Flavored Markdown).

// The style of a text link. Tool Pages use it too.
export const linkClass = "font-bold text-leaf underline underline-offset-4 hover:text-leaf-dark";

const components: Components = {
  h2: ({ children }) => (
    <h2 className="mt-10 font-display text-2xl font-semibold text-ink">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-6 font-display text-xl font-semibold text-ink">{children}</h3>
  ),
  h4: ({ children }) => <h4 className="mt-5 font-bold text-ink">{children}</h4>,
  p: ({ children }) => <p className="mt-3">{children}</p>,
  ul: ({ children }) => (
    <ul className="mt-3 list-disc space-y-2 pl-6 marker:text-sprout">{children}</ul>
  ),
  ol: ({ children }) => <ol className="mt-3 list-decimal space-y-2 pl-6">{children}</ol>,
  strong: ({ children }) => <strong className="font-bold text-ink">{children}</strong>,
  blockquote: ({ children }) => (
    <blockquote className="mt-4 border-l-4 border-garden pl-4 italic">{children}</blockquote>
  ),
  hr: () => <hr className="mt-8 border-ink/10" />,
  code: ({ children }) => (
    <code className="rounded bg-mist px-1.5 py-0.5 text-[0.9em] text-ink">{children}</code>
  ),
  // A wide table scrolls on its own, so the page never scrolls sideways on a phone.
  table: ({ children }) => (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b-2 border-garden px-3 py-2 font-bold text-ink">{children}</th>
  ),
  td: ({ children }) => <td className="border-b border-ink/10 px-3 py-2 align-top">{children}</td>,
  // Only a Contentful image shows. Another host could track the reader, so the alt text shows.
  img: ({ src, alt = "" }) => {
    const image = typeof src === "string" ? contentfulImage(src) : null;
    if (!image) return <>{alt}</>;
    return (
      // next/image needs a width and a height. Markdown holds neither.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        {...image}
        // The text column, without the padding of the page and the article.
        sizes="(min-width: 816px) 688px, (min-width: 640px) calc(100vw - 128px), calc(100vw - 80px)"
        alt={alt}
        loading="lazy"
        decoding="async"
        className="mt-6 h-auto w-full rounded-2xl"
      />
    );
  },
  a: ({ href = "", children }) => {
    // Browsers read "//host" and "/\host" as links to another site, not site paths.
    const otherSite = /^[/\\]{2}/.test(href);
    const external = /^https?:/i.test(href) || otherSite;
    if (href.startsWith("/") && !otherSite) {
      return (
        <Link href={href} className={linkClass}>
          {children}
        </Link>
      );
    }
    return (
      <a
        href={href}
        className={linkClass}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {children}
      </a>
    );
  },
};

export function MarkdownBody({
  children,
  allowedElements,
  gfm = false,
}: {
  children: string;
  allowedElements: readonly string[];
  gfm?: boolean;
}) {
  return (
    <Markdown
      remarkPlugins={gfm ? GFM_PLUGINS : []}
      allowedElements={[...allowedElements]}
      unwrapDisallowed
      components={components}
    >
      {children}
    </Markdown>
  );
}
