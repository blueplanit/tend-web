import { TEND_TEAM_AUTHOR } from "./authors";
import { blogPostPath, type BlogPost } from "./blog-posts";
import { lastReviewedDate } from "./dates";
import { SITE_URL } from "./site";

// The @id of the site's Organization. SiteStructuredData in components/structured-data.tsx declares it.
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;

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
