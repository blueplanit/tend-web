# Tool Pages in the footer

Status: design and testing scope confirmed by the Founder. Implemented for [issue #35](https://github.com/blueplanit/tend-web/issues/35) in [PR #36](https://github.com/blueplanit/tend-web/pull/36).

## Agreed behavior

- List all published Tool Pages automatically, using the Contentful listing.
- Hide the list when no Tool Pages are published.
- Show the links in the shared footer throughout the website, including on Tool Pages.
- Add a “Tools” group above the existing copyright and legal row. Links wrap on narrow screens.
- Use each Tool Page’s existing `copy.intro.heading` as its link label. Editing that heading also changes the footer label; no separate Contentful field is needed.
- Sort links alphabetically by their displayed labels.
- If the footer cannot read the listing, omit the Tools group and log the error. A footer listing failure must not fail an otherwise working page.
- Make the group heading editable in the landing copy’s footer section in Contentful, with “Tools” as the default.

## Domain language

Use **Tool Page** as defined in `CONTEXT.md`. No new domain term is needed.

## Existing caching behavior

Reuse the server-side Tool Page listing query, validation and tags; do not fetch the list from the browser or on every page load. Links are rendered into the page HTML. Cache misses and refreshes can call Contentful. The existing webhook invalidates listing data after publication or removal, with a seven-day background revalidation as a fallback for a missed webhook.

Production verification found that catching a thrown cache read outside its cache scope still caused Next.js to return 500. The footer therefore uses a separate cache key and catches errors inside that scope. Its failed reads return an empty list with the minutes retry profile; successful reads retain the normal Contentful profile. This can add one listing read when both the footer and strict-reader caches are cold. The strict reader's failure behavior is unchanged.

## Approval

The Founder confirmed the completed design and requested a spec issue. The confirmed testing scope uses rendered footer behavior as the main seam, existing reader/schema tests for labels and copy compatibility, and Chrome checks for responsive layout, keyboard navigation and cached publish/removal updates.

## Verification

- 322 tests, ESLint, and the webpack production build including TypeScript passed.
- Actual Next production requests, exercised in-process against a fake Contentful, confirmed publish, heading/slug edits and removal update the landing and privacy footers. Six warm page requests added no listing reads. An outage returned 200 with the Tools group hidden; a valid publish restored it.
- Chrome DevTools checked rendered HTML previews of the landing, privacy and calculator pages at desktop width, plus a 320 px mobile layout with a long label. Links wrapped without horizontal overflow; keyboard focus was visible and Enter activated the expected link target. Previews used the configured Tailwind loader directly for styles because webpack does not run the Turbopack CSS rule.
- The sandbox blocks local server ports and Turbopack's CSS worker port. Browser checks used static previews without hydration, and request lifecycle checks used the production handler without a listening socket. The live Contentful webhook and Vercel flow were not exercised.
- The help-text-only Contentful migration has not been run. Existing entries work with the default heading; deployment must precede publishing the new heading key.
