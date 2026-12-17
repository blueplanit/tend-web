import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/landing/sections";
import { blogPostPath, getBlogPostSummaries } from "@/lib/blog-posts";
import { formatDate } from "@/lib/dates";
import { getLandingCopy } from "@/lib/landing-copy";
import { NON_PRODUCTION_NOINDEX, pageMetadata } from "@/lib/metadata";

const TITLE = "Blog";
const DESCRIPTION = "We answer common questions about debt, interest and paying it down, in plain words.";

// With no Blog Posts, the page has nothing to find, so search engines must not index it.
export async function generateMetadata(): Promise<Metadata> {
  const posts = await getBlogPostSummaries();
  return {
    ...pageMetadata({ path: "/blog", title: TITLE, description: DESCRIPTION }),
    ...(posts.length === 0 ? { robots: NON_PRODUCTION_NOINDEX ?? { index: false } } : {}),
  };
}

// The Blog index lists every published Blog Post, newest first. The footer of each page links
// here, so the page also works with no Blog Posts. See docs/adr/0002-blog-posts.md.
export default async function BlogIndexPage() {
  const [posts, { copy }] = await Promise.all([getBlogPostSummaries(), getLandingCopy()]);

  return (
    <>
      <SiteHeader nav={copy.nav} />
      <main className="flex-1 px-4 py-12 sm:px-6 md:py-16">
        <div className="mx-auto max-w-3xl">
          <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">{TITLE}</h1>
          <p className="mt-3 text-lg text-muted">{DESCRIPTION}</p>
          {posts.length === 0 ? (
            <p className="mt-10 rounded-3xl bg-white p-6 text-lg sm:p-8">Our first post is on the way.</p>
          ) : (
            <ul className="mt-10 space-y-5">
              {posts.map((post) => (
                <li key={post.slug}>
                  <Link
                    href={blogPostPath(post.slug)}
                    className="block overflow-hidden rounded-3xl bg-white transition hover:shadow-[0_20px_40px_-25px_rgb(38_51_46/0.35)]"
                  >
                    {post.coverImage && (
                      <Image
                        src={post.coverImage.url}
                        alt={post.coverImage.alt}
                        width={post.coverImage.width}
                        height={post.coverImage.height}
                        sizes="(min-width: 768px) 768px, 100vw"
                        className="aspect-[2/1] w-full object-cover"
                      />
                    )}
                    <div className="p-6 sm:p-8">
                      <p className="text-sm text-muted">
                        <time dateTime={post.publishDate}>{formatDate(post.publishDate)}</time>
                      </p>
                      <h2 className="mt-2 font-display text-2xl font-semibold text-balance text-ink">
                        {post.title}
                      </h2>
                      <p className="mt-2 text-muted">{post.excerpt}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <SiteFooter footer={copy.footer} />
    </>
  );
}
