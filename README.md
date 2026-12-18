# tend-web

The landing page for Tend, a Blue Planit LLC app. Jira story: BP-1351.

[CONTEXT.md](CONTEXT.md) holds the terms. [docs/url-tags.md](docs/url-tags.md) holds the URL tags for links to the website.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run lint
npm test         # Vitest
```

## Where things are

| Path | Holds |
|---|---|
| Contentful space TendApp | The live copy: the `landing` Page copy entry (JSON), the `privacy` and `terms` Legal document entries (Markdown), the Blog Post entries (Markdown), the Keyword Page entries (JSON) and the Tool Page entries (JSON) |
| `lib/landing-copy.ts`, `lib/legal-documents.ts`, `lib/blog-posts.ts`, `lib/keyword-pages.ts`, `lib/tool-pages.ts` | Contentful reads, and the schema each entry must pass |
| `app/blog/`, `components/blog/` | The Blog index and the Blog Post pages |
| `app/app/[slug]/` | The Keyword Pages |
| `app/tools/[slug]/`, `components/tools/` | The Tool Pages and their calculators |
| `lib/debt-payoff.ts` | The payoff maths of the debt payoff calculator. It is a port of Tend's payoff maths. See [The payoff maths](#the-payoff-maths). |
| `lib/debt-payoff-form.ts` | Reads the values that a reader types into the debt payoff calculator: text in, numbers and errors out |
| `lib/debt-payoff-results.ts` | What the results of the debt payoff calculator say: the heading, the first step of a plan, and the month that clears each debt |
| `lib/debt-snowball.ts` | The plan maths of the debt snowball calculator: the snowball month by month, with plan changes, and the CSV text of the plan (`planCsv`). It extends `lib/debt-payoff.ts` |
| `lib/debt-snowball-results.ts` | What the results of the debt snowball calculator say: the summary, the payoff months and the two comparisons |
| `lib/debt-types.ts` | The types of debt in the "Type of debt" menu of the debt snowball calculator, and the interest type that each one sets |
| `lib/plan-changes.ts` | The plan changes of the debt snowball calculator as the reader edits them: add, edit and remove, up to 10 |
| `lib/adjust-months.ts` | What the "Adjust specific months" section says: the strip of months, the chips, the notes and the adjusted-months result |
| `lib/debt-snowball-charts.ts` | The two charts of the debt snowball calculator: the place of each mark, the titles and the text for screen readers |
| `lib/debt-snowball-keep.ts` | The plan to keep of the debt snowball calculator: the rows of the printed checklist, and the CSV file and its name, from the CSV text of `lib/debt-snowball.ts` |
| `lib/content.ts` | Default landing copy. The site shows it only when Contentful fails. |
| `app/api/revalidate/route.ts` | The Contentful webhook. A publish reaches the site in seconds. A removed Blog Post, Keyword Page or Tool Page leaves it in seconds. |
| `contentful/` | Content model migrations and the seed script |
| `lib/site.ts` | Site URL, feedback email, the beta install links and the Waitlist links |
| `lib/beta-button.ts` | What each beta button does: store, Waitlist or "Coming soon" |
| `components/landing/` | Page sections and the beta buttons |
| `lib/analytics/` | Amplitude, GA4, and the touches that the store links carry |
| `components/structured-data.tsx` | JSON-LD for search engines and AI assistants |
| `app/robots.ts`, `app/sitemap.ts`, `app/opengraph-image.tsx` | SEO files |
| `public/pippy/`, `public/app-screens/` | Brand kit assets. Give a changed image a new path, so no cache serves the old one. |
| `app/fonts/` | Fredoka and Nunito, stored so a build needs no network |

## Environment variables

Contentful:

| Variable | Where | Use | When it is missing |
|---|---|---|---|
| `CONTENTFUL_SPACE_ID` | Vercel Production and Preview, `.env.local` | The TendApp space ID | The landing page shows the default copy. The legal pages and the blog fail the build. The sitemap fails on each request. |
| `CONTENTFUL_DELIVERY_TOKEN` | Vercel Production and Preview, `.env.local` | Delivery API token, from Settings → API keys | The same as `CONTENTFUL_SPACE_ID` |
| `CONTENTFUL_REVALIDATE_SECRET` | Vercel Production, `.env.local` | The webhook sends it in the `x-revalidate-secret` header. | The webhook answers 401. A publish reaches the site only after the 7-day backstop. |
| `CONTENTFUL_MANAGEMENT_TOKEN` | `.env.local` only. Never in Vercel. | Personal management token for the `contentful:*` scripts | The scripts stop. The site is not affected. |

Analytics and site URL, in Vercel. Each one is optional. A missing key turns its feature off.

| Variable | Use |
|---|---|
| `NEXT_PUBLIC_AMPLITUDE_API_KEY` | Amplitude project key |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | GA4 measurement ID, `G-…` |
| `NEXT_PUBLIC_SITE_URL` | `https://tendfinance.co`, in Production only. Previews and local runs leave it empty and use the Vercel URL. |
| `NEXT_PUBLIC_ANDROID_STORE_URL` | The Android store link. See [Store links](#store-links). Without it, the Android button opens the Android Waitlist. |
| `NEXT_PUBLIC_IOS_STORE_URL` | The iOS store link. See [Store links](#store-links). Without it, the iPhone button opens the iPhone Waitlist. |
| `NEXT_PUBLIC_ANDROID_WAITLIST_URL` | The Android Waitlist form URL, `https://` only. See [Waitlist form](#waitlist-form). Without a store link and without this URL, the Android button shows "Coming soon". |
| `NEXT_PUBLIC_IOS_WAITLIST_URL` | The iPhone Waitlist form URL, `https://` only. See [Waitlist form](#waitlist-form). Without a store link and without this URL, the iPhone button shows "Coming soon". |
| `NEXT_PUBLIC_APPLE_PROVIDER_TOKEN` | Our provider token (`pt`), a number from App Store Connect. An App Store link gets the App Store label only when it is set. A TestFlight link ignores it. |
| `NEXT_PUBLIC_ANALYTICS_LOCAL` | `true` turns analytics on locally, for a test. Set it in `.env.local` only, never in Vercel. GA4 then runs in debug mode. |

Analytics and indexing run on the production deployment only. The site reads `VERCEL_ENV` and `NEXT_PUBLIC_VERCEL_ENV` to know this. Keep "Automatically expose System Environment Variables" on in Vercel.

## Events

| Amplitude | GA4 | Properties |
|---|---|---|
| `[Amplitude] Page Viewed` | `page_view` | The page URL without its query or fragment. GA4 also receives the listed URL tags and a shortened referrer. [docs/url-tags.md](docs/url-tags.md) states both rules. |
| `Beta Button Clicked` | `beta_button_click` | `platform`, `location`, `available` |
| `Store Clicked` | `store_click` | `platform`, `location`, `destination` |
| `Waitlist Clicked` | `waitlist_click` | `platform`, `location` |
| `Calculator Used` | `calculator_used` | `tool` |

An event that comes before Amplitude or GA4 has started waits for it. Every event also carries the first and latest touch. Each event except the page view also carries `current_page`.

The calculator sends `calculator_used` on the reader's first change to an input, once per page view. These count: a field, the type of a debt, the slider, the button that adds to the monthly amount, and the choice of a Payoff method. The monthly amount of the example counts too, and so does a change before the page has finished loading. In the debt snowball calculator, an edit to a plan change also counts as a use. An input that the browser restores after Back or a reload does not count. `tool` holds the tool key, such as `debt-payoff`. The event never carries an amount, a debt name or a count of debts.

A click on a "Coming soon" button sends `available: false`. That measures demand for each platform before the beta opens.

A click on a waitlist button opens the Waitlist of its platform in a new tab. The site cannot see a submit. The Waitlist Sheets are the only count of responses.

`destination` names the store that a click opens: `play_store`, `testflight` or `app_store`. A link to any other host sends no `destination`. GA4 shows an event parameter only after you register it as a custom dimension with Event scope. [docs/ga4-reporting.md](docs/ga4-reporting.md) lists the parameters and says how to read the reports.

## Store links

Set the link in Vercel, then redeploy. The button then links to the store.

| | Link | What the link carries |
|---|---|---|
| Android | The Google Play store listing, `https://play.google.com/store/apps/details?id=com.blueplanit.tend` | The first and latest touch, as the install `referrer` |
| iOS beta | The TestFlight public link, `https://testflight.apple.com/join/…` | Nothing. TestFlight takes no tags. |
| iOS public | The App Store listing, `https://apps.apple.com/app/…/id…` | The App Store label of the latest touch, with `NEXT_PUBLIC_APPLE_PROVIDER_TOKEN` |

- **Android:** use the store listing, not the open test join page. Only the store listing keeps the install referrer. A tester joins the open test once, then installs from the store listing.
- **TestFlight:** the public link takes up to 10,000 external testers. It works only after Beta App Review.
- **App Store:** [docs/app-store-reporting.md](docs/app-store-reporting.md) says how to read downloads by source. [docs/url-tags.md](docs/url-tags.md) states the label rules.

## Waitlist form

Each beta button picks one action. A store link wins. Without one, the button opens the Waitlist of its platform. Without a Waitlist URL, it shows "Coming soon".

Each platform has its own Waitlist: a Google Form in the Blue Planit Google account that asks only for an email. Its responses go to its own Waitlist Sheet. The site adds nothing to the form URL.

| Platform | Form | Variable |
|---|---|---|
| Android | "Tend Android Beta Waitlist" | `NEXT_PUBLIC_ANDROID_WAITLIST_URL` |
| iPhone | "Tend beta waitlist" | `NEXT_PUBLIC_IOS_WAITLIST_URL` |

To connect a form:

1. Open the form. Click Send > the link tab. Copy the full URL, not the short link. It ends in `/viewform`.
2. Set it as the variable of its platform in Vercel, then redeploy. Never use the `/edit` URL: it opens the form editor.
3. Check: on the site, click "Join the Android waitlist" or "Join the iPhone waitlist". The form of that platform opens in a new tab. Submit a test email. Look for its row in the Sheet of that form, then delete the row.

Each Founder turns on Responses > ⋮ > Get email notifications for new responses, in each form.

## Edit copy

Edit the entry in Contentful and publish it. The webhook expires the cache of each page that shows the entry. The next visit rebuilds the page with the new copy. There is no preview. Check the entry before you publish.

- **Landing page:** the `landing` entry of the Page copy type. Keep the keys and the shape. The JSON must pass the schema in `lib/landing-copy.ts`. The landing copy also feeds the page titles, the header and the footer on every page.
- **Privacy policy and terms of use:** the Legal document entries. Change "Last updated" for a real policy change only, not for a typo fix.

A new page section or a new field needs a code change and a deploy.

### After you publish

Contentful always accepts the publish. The webhook decides if the site uses it.

1. Reload the live site. A valid publish shows on the next page load. The same steps apply to a Blog Post.
2. If your change is not there, open Settings → Webhooks → "tend-web revalidate (production)" → Activity log.
3. Open the newest call. Its response body names the error.
4. Do one of these at once:
   - Fix the entry and publish it again.
   - Restore the last good version. Open the entry's Versions sidebar, restore the last good version, and publish it.

**Never unpublish or delete the `landing` entry or a Legal document entry.** Contentful then serves no entry at all, not an earlier version. The webhook ignores the change. The site looks fine until the next rebuild. Then the landing page shows the default copy. A legal page then blocks every deploy. A deleted entry also loses its version history.

| Status | Response body | Meaning |
|---|---|---|
| 200 | `"revalidated": true` | The site uses the new copy. `tags` and `paths` list what expired. |
| 200 | `"revalidated": false` | The change does not affect the site, for example an entry no page reads, an image, or a removed landing or legal entry. |
| 422 | `"error": …` | The published entry is invalid: landing JSON, a legal document, a Blog Post, a Keyword Page or a Tool Page. The site keeps its cached copy. |
| 409 | `"error": …` | A later, invalid publish replaced a valid one. The site keeps its cached copy. |
| 400 | `"error": …` | The call is not a Contentful entry. Check the webhook settings. |
| 401 | `"error": …` | The secret in Vercel and the webhook differ. |
| 503 | `"error": …` | Contentful was slow. Contentful retries the call. |

**Why step 4 is urgent:** an invalid entry stays the published version. The site keeps its cached copy only until the next rebuild. A deploy or the 7-day backstop then reads the invalid entry. The landing page then shows the default copy from `lib/content.ts`. A legal page then fails the build, and Vercel keeps the last deploy. Nothing alerts a Founder to a 422 or 409.

## Blog Posts

A Blog Post is a Blog Post entry in Contentful, with a Markdown body. Each field's help text gives its rule. An agent drafts a Blog Post. Only a Founder publishes it.

- **Publish:** within seconds, the Blog Post is live at `/blog/<slug>`, on the Blog index at `/blog` and in `sitemap.xml`.
- **Unpublish, archive or delete:** within seconds, the Blog Post URL returns 404, and the Blog Post leaves the Blog index and `sitemap.xml`.
- **Change the slug:** the old URL returns 404 at once. Only the new URL is live.
- **Replace the cover image:** publish the Blog Post again. The site ignores a change to an image alone.
- **Social preview image:** a shared Blog Post shows its cover image. A Blog Post with no cover image shows the site card.

The footer of each page always links to the Blog index. Until a Founder publishes the first Blog Post, `/blog` says that the first post is on the way. It has a `noindex` tag, and the sitemap does not list it. The first publish removes the tag and shows the list.

The Never-unpublish rule in [After you publish](#after-you-publish) is for the `landing` entry and the Legal document entries only. A Blog Post is safe to unpublish.

### Images in the body

**Publish the images first, then the Blog Post.** The webhook does not check that an image is published. A Blog Post with a draft image goes live with a broken image.

- **Add an image:**
  1. Upload the file as a Contentful asset. Use a file about 1,400 pixels wide.
  2. Publish the asset.
  3. Insert the image in the Contentful Markdown editor, or write `![alt text](image address)` in the body. The alt text gives the same facts as the image.
  4. Publish the Blog Post. Open the page and look at each image.
- **Replace an image:** a new file gets a new image address. Publish the asset, change the image address in the body, and publish the Blog Post again.
- **The image address:** use the full Contentful image address, `https://images.ctfassets.net/<space>/<asset>/<version>/<file name>`. It can also start with `//`.
- **A wrong image address:** the webhook answers 422 and names each wrong image address. The site keeps its cached copy for a short time only. Another publish, such as a change to the landing copy, can make the site read the refused version. The page then shows the alt text in place of the image. A refused first Blog Post can also go live this way, on the Blog index and in the sitemap. Fix the entry at once, as [After you publish](#after-you-publish) says.

Legal pages show no images.

### One-time setup

Do these steps once, in this order, before the first deploy of the blog code. Steps 1 and 2 are done for the TendApp space (2026-12-04). Steps 3 and 4 are done on `https://tendfinance.co` (2026-12-05). The webhook sends to `https://tendfinance.co/api/revalidate`.

1. Run the migration: `npm run contentful:migrate -- contentful/migrations/006-blog-post.cjs`. Without the Blog Post content type, the build can fail.
2. Open Settings → Webhooks → "tend-web revalidate (production)".
   - Under Triggers, keep Entry Publish on. Turn on Entry Unpublish, Entry Archive and Entry Delete. Without them, a removed Blog Post stays live for up to 7 days.
   - Under Filters, add `blogPost` to the content type filter. Without it, no Blog Post change reaches the site.
3. Deploy.
4. Check: publish a "Test post" entry. Check `/blog`, the Blog Post and `/sitemap.xml`. Unpublish it. Check that the Blog Post returns 404 and that `/blog` no longer lists it. Delete the entry.

### Author and "Last reviewed"

Each Blog Post shows a byline under its heading: the Author, the publish date and "Last reviewed <date>". The page ends with the Education note. Its wording is in `components/education-note.tsx`, not in Contentful. It matches the "Tend is not financial advice" section of the terms of use. Change both together.

- **Author:** choose one from the list. Contentful and the webhook refuse a Blog Post with no Author, or with a name that is not on the list. "The Tend team" is the only name on the list now.
- **Last reviewed:** set it only after a Founder checks the facts of the Blog Post. Do not set it after a typo fix. When it is empty, the page shows the publish date. The `dateModified` in the structured data uses the same date.

### Add an Author

An Author is a Founder, a pen name for a real Founder, or "The Tend team". Never an invented person.

1. Add the name to `AUTHOR_NAMES` in `lib/authors.ts`.
2. Add a migration that sets the full list. Give it the next free number:

   ```js
   module.exports = function (migration) {
     migration
       .editContentType("blogPost")
       .editField("authorName")
       .validations([{ in: ["The Tend team", "<new name>"], message: "Choose an Author from the list. A new name needs a migration." }]);
   };
   ```

3. Deploy the code first. Then run the migration. If you run the migration first, the webhook refuses a Blog Post with the new name until the deploy.

### Before the first deploy of the Author code

Do these steps once, in this order. Steps 1 and 2 are done for the TendApp space (2026-12-04). It had no Blog Post entries.

1. Run the migration: `npm run contentful:migrate -- contentful/migrations/007-blog-post-author.cjs`.
2. Choose an Author for each published Blog Post, and publish it again. After the deploy, the site leaves out a Blog Post with no Author, and its URL returns 404.
3. Deploy.

## Keyword Pages

A Keyword Page presents Tend for one search phrase at `/app/<slug>`. An agent drafts a Keyword Page. Only a Founder publishes it. To add one:

1. Create a Keyword Page entry in Contentful.
2. Write its copy JSON. The schema is `keywordPageCopySchema` in `lib/keyword-pages.ts`.
3. Publish it.

- **Copy:** `meta`, `hero` and `faq` are required. `howItWorks`, `meetPippy`, `insideTheApp`, `whoFor` and `beta` are optional. Each section has the shape of the same key in the landing copy. The page shows the sections in the home page's order.
- **Publish:** within seconds, the page is live at `/app/<slug>` and in `sitemap.xml`.
- **Unpublish, archive or delete:** within seconds, the URL returns 404, and the page leaves `sitemap.xml`.
- **Invalid copy JSON:** the webhook answers 422. Contentful cannot check the JSON, so the entry stays published. After the next deploy or listing refresh, its URL returns 404. Fix the entry at once.
- **Beta buttons:** both send `location` `keyword_page`. A page with no `beta` section has its beta buttons in the hero only. The header "Get the beta" link goes to the beta buttons on the same page. The header FAQ link goes to the FAQ on the same page.
- **Last reviewed:** the same rule as for a Blog Post. The page ends with the "Last reviewed" line and the Education note.

### Before the first deploy of the Keyword Page code

1. Run the migration: `npm run contentful:migrate -- contentful/migrations/008-keyword-page.cjs`. Without the Keyword Page content type, the build can fail.
2. Open Settings → Webhooks → "tend-web revalidate (production)". Under Filters, add `keywordPage` to the content type filter. Without it, no Keyword Page change reaches the site.
3. Deploy.
4. Check: publish a "test-page" entry. Check `/app/test-page` and `/sitemap.xml`. Unpublish it. Check that `/app/test-page` returns 404. Delete the entry.

The site moved to the permanent domain, `https://tendfinance.co`, on 2026-12-05 (BP-1369). You can publish Keyword Pages.

## Tool Pages

A Tool Page holds one tool at `/tools/<slug>`. There are two tools: the debt payoff calculator (`debt-payoff`), at `/tools/debt-payoff-calculator`, and the debt snowball calculator (`debt-snowball`), at `/tools/debt-snowball-calculator`. The tool is code. Its text and its example are copy JSON in Contentful. An agent drafts a Tool Page. Only a Founder publishes it. To add one:

1. Create a Tool Page entry in Contentful, and choose its tool.
2. Write its copy JSON. `lib/tool-pages.ts` holds the schema of each tool. The schema of `debt-payoff` is `debtPayoffCopySchema`. The schema of `debt-snowball` is `debtSnowballCopySchema`.
3. Publish it.

- **Copy:** every section is required, except `readMore`: `meta`, `intro`, `example`, `labels`, `secondaryCta`, `assumptions`, `faq` and `cta`. Every tool has the same `meta`, `intro`, `readMore`, `secondaryCta`, `assumptions`, `faq` and `cta`. `example` and `labels` belong to each tool. Both calculators share `labels.fields` and the field messages, except the interest field of each debt (see **Type of debt**). Keep each placeholder, such as `{amount}`. The page puts a value there. Keep the labels short: on a phone, the three fields of a debt share one row.
- **Example:** three debts for the debt payoff calculator, and 1 to 10 debts for the debt snowball calculator, with one monthly amount. An APR is a percentage: `24` is 24%. The interest type is `compounds-daily` or `simple-daily`. The example of the debt snowball calculator can also hold up to 2 plan changes in `example.changes`. Each change has a `type` and a `startMonth` from 1 to 600. `minimumsOnly` has a `length`. `differentAmount` has a `length` and an `amount`. `oneTimeExtra` has an `amount` only.
- **Example label:** `example.label` is the heading of the example. It must say that the numbers are an example. In the debt payoff calculator, the results of the example show `labels.results.exampleNote`. The debt snowball calculator has no `labels.results.exampleNote`: its schema refuses that key (422). Its results use `labels.results.exampleHeading` for the example (see **Debt snowball results**).
- **Example and form:** the page opens with the example debts as text. The reader can try another monthly amount with them. The `enterOwnDebts` button replaces the example with an empty form, and with an empty monthly amount. So example numbers never mix with the reader's numbers. The `seeExample` button shows the example again, and the form keeps the reader's numbers.
- **Debt payoff results:** the debt payoff calculator compares two orders. When the two orders differ, the heading and two choices compare them. The reader picks the order whose plan shows below. It opens on smallest balance first. With one debt, or with two orders that are the same, there is no choice to make, so the heading gives the one result. Recommend no order.
- **Read more link:** `readMore` is optional, in the copy of every tool. It holds a `label` and an `href`. The link shows below the intro. The `href` must be a path on this site, such as `/blog/debt-payoff-plan`. The webhook refuses a full URL, `//host` or `/\host` (422). To remove the link, delete `readMore` and publish. Link only to a live page, or the link opens a 404.
- **Type of debt:** the debt payoff calculator has two interest choices, `compoundsDaily` and `simpleDaily`. The debt snowball calculator has a "Type of debt" menu in their place. `labels.fields.debtTypes` names each type: `creditCard`, `storeCard`, `carLoan`, `studentLoan`, `personalLoan`, `mortgage` and `otherLoan`. `labels.fields.interestNotes` holds the line below the menu for each interest type. The type sets the interest type (`lib/debt-types.ts`): credit cards and store cards compound daily, and the loans use simple daily interest.
- **Help notes:** `interestHelp` and `monthlyAmountHelp` hold the text behind the "?" buttons. A reader can miss a note, so put no warning there.
- **Secondary call to action:** `secondaryCta` holds a `heading` and a `body`. The beta buttons show below them. It is in the copy of every tool, and each Tool Page has its own wording. To change it, edit the copy JSON and publish. Promise no outcome. The debt payoff calculator shows it in the reader's own results, when the plan of at least one Payoff method finishes. It never shows with the example. The debt snowball calculator shows it in the reader's own results, when the plan finishes. Its heading can say that Tend keeps the plan up to date: Tend works out the plan again after each logged payment.
- **Messages:** each `invalid…` message shows at its field, for a wrong value and for an empty field. `invalidMonthlyAmount` also shows in the results, when only the monthly amount is missing. Use no shame and no fear. `incomplete` takes the place of the results until one debt and the monthly amount are usable. The results then use each complete debt, and `labels.results.leftOut` names the others. A debt with no name and no numbers gets no message. `belowMinimums` must not promise a fixed monthly amount: the minimums go down as each debt clears.
- **Debt snowball results:** the calculator shows one plan: smallest balance first (snowball). It has no choice of Payoff method. The heading of the results for the example is `labels.results.exampleHeading`, such as "The example plan". For the reader's numbers, it is `labels.results.heading`, such as "Your snowball plan". `labels.results.estimateNote` shows below the heading in both, and at the foot of the printout. A summary under the header gives the debt-free date, the months and the total interest, with `labels.summary.exampleTag` for the example. The summary scrolls out of view with the rest of the page. The results list the month that pays off each debt. Below the charts, another summary gives the debt-free date, the months and the total interest of the plan with its changes. Its heading comes from `labels.results.summaryHeading`. `labels.results.summaryMonthsAndInterest` gives the months and total interest paid, with `{months}` and `{interest}`. `labels.results.summaryAdjustedMonthsNote` shows when the plan has changes. The summary compares the plan with minimums only using a heading, a months and interest line, and a comparison line. Then one neutral line gives the result of the plan that pays the highest rate first. A link follows it (`labels.results.highestRateFirst.link`), such as to `/tools/debt-payoff-calculator`. When only one Payoff method's plan finishes within 600 months, the line gives the payoff date of that plan (`onlyHighestFinishes` or `onlySnowballFinishes`). When neither plan finishes, `neitherFinishes` says so. Use "paid off", never "clear". Recommend no Payoff method.
- **Adjust specific months:** the debt snowball calculator has an optional section, collapsed by default. `labels.adjustMonths` holds its copy. The reader taps a month in a strip of months. The strip shows the months of the plan, then 3 more months. It also reaches the last month of each plan change. A sheet then sets that month: the usual plan, minimums only, a different amount, or a one-time extra. A plan change can start after the plan ends. Then `labels.adjustMonths.notes.noEffect` says that it has no effect. A plan change can start in month 600 at the latest. This rule is a limit on the start month. It does not promise that the reader can pick every month up to 600. Where two plan changes cover a month, precedence decides which one is in effect. The later start month wins. On the same start month, the plan change added later wins. From a chip, the usual plan applies to each month of that plan change. Each plan change shows as a chip, also while the section is collapsed. The reader can make up to 10 plan changes. When the list is full, `labels.adjustMonths.limit` says so. Count plan changes there, not months. An amount in a later month of a plan change splits it in two. When the list has no room for the second part, the amount field is disabled. Then `labels.adjustMonths.limit` shows next to it. `labels.adjustMonths.sheet.planNote` gives the monthly amount under the usual plan. When that amount is below the month's minimums, `labels.adjustMonths.sheet.planMinimumsNote` takes its place. The summary below the charts shows the plan with its changes. Notes on raised minimums or changes with no effect show beside the plan changes. The summary under the header shows the plan without the changes. The reader's plan changes start empty when the form first opens. The example and the reader's plan keep their own changes when the reader switches between them. `labels.adjustMonths.notes.lateFees` follows the note on a month that the tool raised to the minimums. Never show a tight month as a failure.
- **Debt snowball charts:** two charts show the plan, one on top of the other, on the same month scale. The balance chart has a solid line for the snowball and a dashed line for minimums only. It marks each payoff with `labels.results.paidOff` and each adjusted month. The payments chart has one column for each month, split by debt in the payoff order. It cuts a much taller column, such as a one-time extra, and shows its total. `labels.charts` holds the titles, the axes, the legend and the text for screen readers. Each title states the point of its chart, such as `labels.charts.balance.sooner` with `{months}`. The tool's own code draws both charts as SVG, with no chart library.
- **Debt snowball plan to keep:** when the plan finishes, the results show two buttons, for the example too. `labels.keepPlan.print` opens the browser's print with only a checklist. The checklist has one row for each month and a box to tick for each payment. It marks each adjusted month. `labels.keepPlan.download` saves a CSV file with one row for each month and open debt. The browser makes both from the plan on the page. Nothing goes to a server, and neither button sends an analytics event. `labels.keepPlan.changes` names the adjusted months in both. `labels.keepPlan.printout.differentAmount` and `labels.keepPlan.printout.oneTimeExtra` give the amount, with `{amount}`. `labels.keepPlan.csv.fileName` must hold `{month}`, the month of the download as YYYY-MM. The page adds `.csv`.
- **Privacy:** the reader's numbers stay in the browser. No amount, debt name, count of debts or plan change goes to a server, the URL or analytics.
- **Assumptions:** state each of these facts. We add interest monthly, from the daily rate. Minimum payments stay as entered. There are no new charges and no fees. State the payoff order and the 600-month limit.
- **Publish:** within seconds, the page is live at `/tools/<slug>` and in `sitemap.xml`.
- **Unpublish, archive or delete:** within seconds, the URL returns 404, and the page leaves `sitemap.xml`.
- **Invalid entry:** the webhook answers 422, and the entry stays published. The live page keeps its last good copy, and the page leaves `sitemap.xml`. The next deploy has no last good copy, so the URL then returns an error (500). Fix the entry before the next deploy.
- **Beta buttons:** the buttons in the results and in the main call to action all send `location` `tool_page`. The header "Get the beta" link and the FAQ link stay on the page.
- **Last reviewed:** the same rule as for a Blog Post. The page has no byline. It ends with the "Last reviewed" line and the Education note.
- **Debt-free dates:** they start from the current month. The page renders again when the month changes. In the two weeks before, it can render about 12 more times, most of them on the last day.

### Tool Pages in the footer

The shared footer lists every published, valid Tool Page, alphabetically by its `intro.heading`. That heading is also the link label. Publishing, editing or removing a Tool Page updates the list through the existing webhook and cache tags. The links are in the HTML; ordinary page loads do not fetch the list from Contentful. A cache miss or refresh can read Contentful. An empty list hides the Tools group. A failed footer listing read is logged and hides that group; it does not change how the sitemap or Tool Page reader handle failures.

The footer shares the listing query, validation and tags, with its own cache key across footer routes. This can add a read when both cache keys are cold. A failed footer read uses a minutes-long retry cache; successful reads keep the existing seven-day backstop. Catching errors outside a throwing Next cache function still makes a production response fail, so the footer catches failures inside its cache scope. The strict reader continues to throw without caching failed reads.

The landing copy's optional `footer.toolsHeading` controls the group heading everywhere. Without it, the heading is “Tools”, and the other live copy stays intact. Deploy the code before publishing this key. After deployment, run `contentful/migrations/011-footer-tools-help-text.cjs` once to update the editor help; it changes no entry. No heading edit or migration is required for existing entries to continue working.

After the deploy of the Read more code (issue #39), run `npm run contentful:migrate -- contentful/migrations/012-tool-page-read-more-help-text.cjs` once. It adds `readMore` to the help text of the copy field. It changes no entry. Publish `readMore` only after that deploy, or the webhook refuses the entry.

### The payoff maths

`lib/debt-payoff.ts` is a port of the payoff maths of Tend, so both show the same numbers. The source is `TendShared/src/commonMain/kotlin/com/blueplanit/tend/core/PaymentPlan.kt` in the `tend` repo. `lib/debt-payoff.test.ts` holds the matching cases of its `PlanTest.kt`.

A change to Tend's payoff maths needs the same change here. Change `lib/debt-payoff.ts`, the copied month loop in `lib/debt-snowball.ts`, and their tests. Tend recommends an order. The website does not.

### Before the first deploy of the Tool Page code

Do these steps once, in this order. Steps 1 to 3 are done for the TendApp space (2026-12-17).

1. Run the migration: `npm run contentful:migrate -- contentful/migrations/009-tool-page.cjs`. Without the Tool Page content type, the build can fail.
2. Open Settings → Webhooks → "tend-web revalidate (production)". Under Filters, add `toolPage` to the content type filter. Without it, no Tool Page change reaches the site.
3. Run the help text migration: `npm run contentful:migrate -- contentful/migrations/010-tool-page-help-text.cjs`. It adds `secondaryCta` to the help text of the copy field. It changes no entry.
4. Deploy.
5. Check: publish a "test-page" entry. Check `/tools/test-page` and `/sitemap.xml`. Unpublish it. Check that `/tools/test-page` returns 404. Delete the entry.

### The debt snowball calculator

After the deploy of the debt snowball calculator code (issue #46), run `npm run contentful:migrate -- contentful/migrations/013-tool-page-debt-snowball.cjs` once. It adds `debt-snowball` to the tool list. It changes no entry. Then a Founder can publish a Tool Page entry with the `debt-snowball` tool.

## Change the content model

Add a file to `contentful/migrations/`. Give it the next free number, for example `014-add-field.cjs`. Then run it once:

```bash
npm run contentful:migrate -- contentful/migrations/014-add-field.cjs
```

Contentful does not record which migrations ran. Run each file once only.
