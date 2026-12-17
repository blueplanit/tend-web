# ADR-0002: Blog Posts from Contentful

**Status:** Accepted
**Date:** 2026-12-04
**Jira:** BP-1370
**Issue:** #24

## Context

The Founders publish Blog Posts that answer debt questions. A Founder publishes a Blog Post in Contentful, with no deploy. An agent drafts it through the Management API. Only a Founder publishes.

asv2-web runs a blog from Contentful under its ADR-0003. This repo ports that blog and does not design it again. Where asv2-web and ADR-0001 differ, this repo follows ADR-0001. This ADR records each difference and its reason.

## Decisions

### 1. A removal takes a Blog Post down

This is an exception to ADR-0001 decision 4. The landing and legal pages always need their entry. A Blog Post does not. A 404 is the correct state of a removed Blog Post.

The webhook handles `unpublish`, `archive` and `delete` for Blog Post entries. The payload holds no fields, so it names no slug. The webhook waits until the Delivery API no longer serves the entry, by entry ID. Then it expires the type tag and refreshes `/blog` by path. The removed slug leaves the listing, so its URL returns 404 through the slug check.

The webhook still ignores a removal of a landing or legal entry.

### 2. Three cache tags

ADR-0001 used one tag per entry and left the listing and type tags for the blog.

| Tag | On | Expired by |
|---|---|---|
| `contentful:blogPost:<slug>` | The read of one Blog Post | A publish of that Blog Post |
| `contentful:blogPost#listing` | The listing read | A publish of any Blog Post |
| `contentful:blogPost` | Every Blog Post read | A removal of any Blog Post |

A publish expires the listing tag, because a new or renamed slug changes the listing. The listing is also the slug check, so a new slug resolves at once. A renamed slug leaves the listing, so the old URL returns 404.

asv2-web names its listing tag `contentful:blogPostASv2:index`. A post with the slug `index` then shares that tag. A slug cannot hold `#`, so the listing tag here cannot equal a post tag.

### 3. The sitemap renders on each request

ADR-0001 used no expiry by path, because no metadata route read Contentful. The sitemap now reads the listing.

asv2-web ADR-0003 decision 2 refreshes the sitemap by path. We did that first. On Vercel, the prerendered `sitemap.xml` ignored both the path refresh and the listing tag. It kept the copy from the deploy (#27).

So the sitemap calls `connection()` and renders on each request. It reads the cached listing, so a request costs no Contentful call. The webhook expires the listing tag, and the next request shows the change.

The webhook still refreshes the Blog routes by path:

- A publish refreshes `/blog` and `/blog/<slug>`.
- A removal refreshes `/blog`.

### 4. An unknown slug costs no Contentful call

As in asv2-web ADR-0003 decision 4, the post read first checks the slug against the cached listing. An unknown slug returns 404 and reads nothing from Contentful. Bots cannot spend the Delivery API quota with made-up URLs.

### 5. Failures

- A failed read throws, and the cache keeps nothing. Next.js keeps the last good page and the last good Blog index. A cold build during a Contentful outage fails.
- The sitemap has no route cache. If the listing read fails, the sitemap request fails, and no empty sitemap is served. This happens only while the listing cache is expired, such as just after a publish.
- A missing post returns "not found", and the cache keeps that answer, as in asv2-web ADR-0003 decision 7.
- An invalid entry in the listing is left out and logged. Its URL returns 404, and the other Blog Posts stay live. Contentful validations block most invalid entries before a publish.
- An invalid full post throws, as a legal document does.

### 6. Rendering with Cache Components

- **`/blog/<slug>` sets `ensureStatic = "navigation"`.** Partial Prefetching otherwise serves the App Shell for an unlisted slug, with status 200. `notFound()` then streams in later. The setting makes the first visit wait for the complete render. An unknown slug then answers 404.
- **A placeholder slug.** Cache Components rejects an empty `generateStaticParams`. With no Blog Posts, it returns the slug `_none`. That slug is not valid, so the slug check returns 404 with no Contentful call.
- **The empty Blog index.** With no published Blog Post, `/blog` says that the first post is on the way. It has a `noindex` tag, and the sitemap does not list the blog. Until issue #37, it returned 404.

### 7. Differences from asv2-web ADR-0003

- **`"use cache"`, not `unstable_cache`.** `cacheComponents` is on for the whole app (ADR-0001), and Next.js rejects the old route settings. The `contentful` cache profile replaces `revalidate = 604800` and `force-static`.
- **The `fetch` reader, not the SDK.** The Blog Post reads use this repo's Delivery API reader. It now reads a list of entries and resolves a linked image asset. A publish check reads the URL that the post page reads: the same slug lookup (ADR-0001).
- **Markdown, not Rich Text.** The body uses the format of the agent's `post.md` draft. `react-markdown` renders it, as on the legal pages, with GitHub Flavored Markdown for tables. Raw HTML is never rendered.
- **No `showInProduction`.** A publish makes a Blog Post live. There is no `showInProduction` field, no filter and no `isProd` cache key. Drafts stay invisible, because the Delivery API serves published entries only.
- **The content type ID is `blogPost`.** The TendApp space serves this site only.
- **A removal polls by entry ID.** This is an exception to ADR-0001 decision 7, which polls with the page reader's query. A removal payload holds no fields, so it names no slug and no lookup. The Contentful CDN can cache the entry-ID URL and the listing URL apart. We accept that risk. A stale listing keeps a removed Blog Post for up to 7 days. To fix it, publish the entry again, then unpublish it.
- **ADR-0001 webhook rules.** The webhook uses the existing secret, `{ expire: 0 }`, an 8-second confirm window, 422 for an invalid entry and 409 for an invalid served version.

### 8. Keyword Pages use this design

Issue #22 adds the Keyword Page: the `keywordPage` content type at `/app/<slug>`. Its copy is one JSON object. `keywordPageCopySchema` in `lib/keyword-pages.ts` checks it. The schema reuses the landing copy's section shapes.

Decisions 1 to 7 apply to Keyword Pages as to Blog Posts. This includes the removal poll by entry ID and its stale-listing risk. The tags:

| Tag | On | Expired by |
|---|---|---|
| `contentful:keywordPage:<slug>` | The read of one Keyword Page | A publish of that Keyword Page |
| `contentful:keywordPage#listing` | The listing read | A publish of any Keyword Page |
| `contentful:keywordPage` | Every Keyword Page read | A removal of any Keyword Page |

The differences:

- **No index page.** `/app` returns 404. A publish refreshes `/app/<slug>` by path. A removal refreshes no path.
- **No sitemap path refresh.** Issue #22 asks for a refresh of `/sitemap.xml` by path. Decision 3 shows that the refresh does nothing on Vercel. The listing tag reaches the sitemap.
- **The listing checks the copy.** Contentful cannot check a JSON field, so an invalid copy JSON can stay published after a 422. The listing reads the copy and leaves out an invalid page. Its URL then returns 404, and the sitemap and the build skip it. The cached listing holds summaries only.
- **One structured data node.** Issue #22 names a `WebPage` and a `FAQPage`. A `FAQPage` is a type of `WebPage`, so one `FAQPage` node holds both. It sets `about` to the site's `MobileApplication`.

### 9. Tool Pages use this design

Issue #23 adds the Tool Page: the `toolPage` content type at `/tools/<slug>`. The tool is code, and its copy is one JSON object. The first tool is the debt payoff calculator.

Decisions 1 to 7 apply to Tool Pages as to Blog Posts. The tags:

| Tag | On | Expired by |
|---|---|---|
| `contentful:toolPage:<slug>` | The read of one Tool Page | A publish of that Tool Page |
| `contentful:toolPage#listing` | The listing read | A publish of any Tool Page |
| `contentful:toolPage` | Every Tool Page read | A removal of any Tool Page |

Three differences of decision 8 also apply. There is no index page and no sitemap path refresh. The listing checks the copy. But an invalid page does not return 404 here, as the list below says.

The other differences:

- **A tool key.** The `tool` field picks the calculator component and the copy schema. `toolPageSchema` in `lib/tool-pages.ts` holds one schema for each key. An unknown key is an invalid entry. A new tool needs a component, a schema and a migration that extends the list in Contentful.
- **An invalid entry keeps the last good page.** Issue #23 asks that a bad publish never breaks the live page. A 404 is a valid render, so it replaces the last good page. An error does not: Next.js keeps the last good page and tries again on a later visit. So the listing keeps the slug of each invalid entry, and the page read throws for that slug. The sitemap and the build still skip the entry, so it never fails a build. A deploy starts with no last good page. The URL of an invalid entry then answers 500 until a Founder fixes the entry. Blog Posts and Keyword Pages still return 404.
- **Shared copy sections.** Every tool has the sections `meta`, `intro`, `secondaryCta`, `assumptions`, `faq` and `cta`. Each tool adds its own. So a new tool gets the secondary call to action with its own wording, and no copy of the component. Every tool also shares the optional `readMore` link (issue #39). Its `href` must be a path on this site.
- **The page renders again when the month changes.** The HTML holds the debt-free dates of the example, and they start from the current month. Cache Components rejects `new Date()` in a prerender. So a cached function reads the month. Its lifetime is half of the time that is left in the UTC month. A later render can reuse the cached month, and the page then lives for that lifetime again. Two lifetimes end with the month, or at most half an hour later. The first visit after that can still get the old HTML. The browser then shows the dates from the reader's own month.
- **No daily render.** A daily lifetime also keeps the month current. But on Vercel, each render reads Contentful again. The month lifetime keeps the 7-day backstop until the last two weeks of a month. The page then renders more often, about 12 times in all, and most of them on the last day.
- **The example debts are text, not fields.** The reader opens an empty form to enter their own debts. We rejected example debts that the reader edits in place. Their numbers mix with the reader's numbers, and the results then look like the reader's own. The reader can change the monthly amount of the example, to see what it does. The results keep the label that says they are an example. The form has its own monthly amount, which starts empty.
- **One plan at a time.** The reader switches between the two orders. The heading and the two choices still show the date, the months, the interest and the difference of both, so the page compares them without a click. Two full plans side by side hid the difference.
- **The reader's numbers stay in the browser.** The payoff maths run in the browser. The `calculator_used` event takes the tool key only. The calculator uses no `<form>`, because GA4 enhanced measurement tracks each form.
- **Two structured data nodes.** A `WebApplication` is not a `WebPage`. So one node holds the free calculator and a second node holds the `FAQPage`. Both hold the dates and the publisher.

### 10. Images in a Blog Post body

Issue #37 allows the Markdown image in a Blog Post body. The legal pages still show no images.

- **Contentful images only.** The site shows an image only from `https://images.ctfassets.net`. The path must hold the space, the asset, the version and the file name. The site reads `//` as `https://`, because the Contentful editor inserts it. No other host can then track a reader.
- **Alt text for any other address.** The page shows the alt text as plain text. A wrong address never fails a build.
- **A plain lazy image, not `next/image`.** That component needs a width and a height, and Markdown holds neither. The site asks Contentful for WebP files in three widths, and the browser picks one. The largest is about twice the width of the text column.
- **The webhook refuses a wrong address.** It answers 422 and names each address. It answers 409 when a newer served version holds a wrong address. The check finds the images with the page's Markdown renderer and plugin list, so the two never disagree.
- **The check is in the webhook only.** The page reads do not use it. Contentful still shows a refused Blog Post as published, as for each other invalid entry.
- **A refused version can still show.** The Delivery API serves only the latest published version. So the site keeps the last good version only while its cache does. A valid publish of the same Blog Post or of the landing copy can expire that cache. The page then shows the refused version, with the alt text in place of the image. A refused first Blog Post can go live the same way. It then shows on the Blog index and in the sitemap, and search engines can index it.
- **We accept this.** A Founder fixes a refused Blog Post at once. Each alternative is worse. An error takes the Blog Post down. A listing that leaves out a refused Blog Post cannot tell a first publish from an edit. So a refused edit of the only Blog Post would empty the Blog index and give it a `noindex` tag.
- **No check that an image is published.** That check adds a Contentful read to each publish. A Founder sees the mistake on the page.

### 11. The footer links to the Blog index

Issue #37 adds a "Blog" link to the footer row with the legal links. The header does not change, because its job is the beta.

- **The link is static.** It shows on every page, and it reads nothing from Contentful. So it never depends on a Blog Post or on an outage.
- **The Blog index always answers.** With no Blog Post, it shows a short message and not a 404. So the link always opens a page.
- **Rejected: a link that shows only while a Blog Post is live.** The footer and the Blog index have separate caches. The link could then open a 404 after a refused first publish.

## Consequences

- If a Founder replaces a cover image and does not publish the Blog Post again, the site keeps the old image for up to 7 days. The webhook ignores Asset topics. Acting on them would let one deleted image expire every cached post.
- A removal expires every Blog Post read. Each Blog Post then costs one Delivery API call on its next visit. At this publish volume, the cost is small.
- Each deploy reads the listing once and each Blog Post once. This adds to the 3 calls per deploy in ADR-0001.
- Run migration `006-blog-post.cjs` before the first deploy of this code. Run `008-keyword-page.cjs` before the first deploy of the Keyword Page code. Run `009-tool-page.cjs` before the first deploy of the Tool Page code. The Delivery API can reject a query for a content type that does not exist. The build then fails.
- The text below an image in a body can move when the image loads late. We accept this. Review it if Google's page experience report flags it.
- A Blog Post with a draft image in its body goes live with a broken image. A Founder publishes the images first.
