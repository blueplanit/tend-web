import Image from "next/image";
import Link from "next/link";
import { MarkdownBody } from "@/components/markdown";
import type { BlogPost } from "@/lib/blog-posts";
import { formatDate } from "@/lib/dates";

// The elements a Blog Post body may use. The h1 is the post title, so the body starts at h2.
const ALLOWED_ELEMENTS = [
  "p", "h2", "h3", "h4", "ul", "ol", "li", "strong", "em", "del", "a", "br",
  "blockquote", "hr", "code", "table", "thead", "tbody", "tr", "th", "td",
];

export function BlogPostArticle({ post }: { post: BlogPost }) {
  return (
    <article className="mx-auto max-w-3xl rounded-[2rem] bg-white px-6 py-10 sm:px-10 md:py-12">
      <nav aria-label="Breadcrumb" className="text-sm font-bold text-muted">
        <Link href="/blog" className="hover:text-ink">
          Blog
        </Link>
      </nav>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
        {post.title}
      </h1>
      <p className="mt-3 text-sm text-muted">
        <time dateTime={post.publishDate}>{formatDate(post.publishDate)}</time>
      </p>
      {post.coverImage && (
        <Image
          src={post.coverImage.url}
          alt={post.coverImage.alt}
          width={post.coverImage.width}
          height={post.coverImage.height}
          priority
          sizes="(min-width: 768px) 672px, 100vw"
          className="mt-8 h-auto w-full rounded-3xl"
        />
      )}
      <div className="mt-5 text-muted">
        <MarkdownBody allowedElements={ALLOWED_ELEMENTS} gfm>
          {post.body}
        </MarkdownBody>
      </div>
    </article>
  );
}
