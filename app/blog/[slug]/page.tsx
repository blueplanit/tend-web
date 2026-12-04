import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogPostArticle } from "@/components/blog/blog-post-article";
import { SiteFooter, SiteHeader } from "@/components/landing/sections";
import { BlogPostingStructuredData } from "@/components/structured-data";
import {
  blogPostMetadata,
  blogPostPath,
  getBlogPost,
  getBlogPostSummaries,
} from "@/lib/blog-posts";
import { getLandingCopy } from "@/lib/landing-copy";
import { SITE_URL } from "@/lib/site";

// An unlisted slug waits for its complete static render, not the App Shell.
// notFound() then runs before the response starts, so an unknown slug answers 404, not 200.
export const ensureStatic = "navigation";

// Cache Components needs at least one param. With no Blog Posts, this placeholder
// stands in. It is not a valid slug, so the slug check returns 404 with no Contentful call.
const NO_POST_SLUG = "_none";

// Prerenders every known slug, from the cached listing. A post published later renders
// on its first visit: the webhook expires the listing, so the slug check knows it.
export async function generateStaticParams() {
  const posts = await getBlogPostSummaries();
  if (posts.length === 0) return [{ slug: NO_POST_SLUG }];
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  if (!post) notFound();
  return blogPostMetadata(post);
}

export default async function BlogPostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const [post, { copy }] = await Promise.all([getBlogPost(slug), getLandingCopy()]);
  if (!post) notFound();

  return (
    <>
      <SiteHeader nav={copy.nav} />
      <main className="flex-1 px-4 py-12 sm:px-6 md:py-16">
        <BlogPostArticle post={post} />
      </main>
      <SiteFooter disclaimer={copy.footer.disclaimer} />
      <BlogPostingStructuredData post={post} url={`${SITE_URL}${blogPostPath(post.slug)}`} />
    </>
  );
}
