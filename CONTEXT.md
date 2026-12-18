# Tend website

The words for the Tend website. The product terms are for the copy. The visitor terms are for the attribution code and reports. Use each term as written here. A synonym reads as a second concept.

The product terms come from the prototype. The features, copy and terms of the app can change as it develops. When the app changes a term, change it here.

## Team

**Founder**:
One of the three people who build Tend: Jin, Alice or Matt. Any Founder can approve work.
_Avoid_: operator, owner, admin

## Product

**Tend**:
The name of the Blue Planit gamified mobile app for debt tracking and repayment. The name can still change.
_Avoid_: the app, the debt app

**Pippy**:
The creature that lives in the user's Garden. Its Mood shows how the user keeps up with payments. Pippy is never sad, sick or gone.
_Avoid_: Pip, mascot, pet, avatar

**Garden**:
All of the user's debts, pictured as a garden in Tend. Pippy lives in it. Each debt shows in it as a Weed.
_Avoid_: dashboard, home screen

**Weed**:
One debt in the user's Garden, such as a credit card or a car loan. Its Regrowth is the interest the debt adds over a period of time.
_Avoid_: debt card, account, balance

**Mood**:
Pippy's state, set by the user's payment status. The four Moods are Content, Idle, Bored and Dozing.
_Avoid_: emotion, health, status

**Check-in**:
The prompt in Tend that asks whether the user made a payment on a Weed.
_Avoid_: reminder, nudge

**Log**:
To record in Tend a payment that the user made in their own bank, card or lender app.
_Avoid_: pay, make a payment (for the action in Tend)

**Extra Payment**:
A payment on a Weed above its minimum payment.
_Avoid_: overpayment, additional payment, bonus payment

**Payoff method**:
The rule that decides which debt gets the extra money first. The two are smallest balance first (snowball) and highest rate first (avalanche).
_Avoid_: strategy

**Payoff order**:
The sequence in which a plan pays off a user's debts. A Payoff method sets it. Two methods can give the same order.
_Avoid_: payoff method (that is the rule, not the sequence)

## Copy

**Metaphor term**:
A word on a closed list, taken from the garden picture in Tend. The list: Garden, Weed, Regrowth, Clear, Sprout, Tend (verb), plant, grow, pull and water. The first six have a financial meaning, given in their own entries. Plant, grow, pull and water have no financial meaning. Copy uses them only about Pippy, such as "Pippy waters its plant." The app name Tend, Pippy, Mood, Check-in, the home screen widget and the calendar are not metaphor terms.
_Avoid_: garden word, metaphor word

**Regrowth**:
The interest that a Weed's debt adds over a period of time. The verb is regrow.

**Clear**:
To pay off a Weed's debt in full. Clear is a metaphor term only when its object is a Weed, such as "clear a weed". "A debt clears" and "clear a balance" use the financial meaning, so they are not metaphor terms.

**Sprout**:
To show up in the Garden as a new Weed, when the user adds a debt to Tend. Copy about a Weed that sprouts is neutral, never celebrated.
_Avoid_: plant (nobody plants a weed)

**Tend (verb)**:
To work on the user's debts. It means to keep up with payments, log a payment, or lower one or more balances. The app name Tend is a different term.

**Financial term**:
A word for money, debt or how debt works. Examples: debt, balance, interest, APR, payment, minimum payment, extra payment, loan, credit card, lender, due date, payoff.
_Avoid_: money word, finance jargon

**Defining sentence**:
A sentence that links one metaphor term to its financial meaning with "is", "is like", "represents", "stands for" or "as". It makes no other claim. Example: "Each weed is one debt."
_Avoid_: definition (that can mean a glossary entry)

## Visitors

**Campaign**:
One paid-ads campaign on one ad platform, with its own goal, budget and dates.
_Avoid_: ad test, experiment, ad set

**Campaign Code**:
The code of one Campaign: `pa` and three digits, such as `pa001`. Codes go in launch order.
_Avoid_: campaign ID, UTM campaign

**Creative**:
One image or video in a Campaign.
_Avoid_: asset, ad image, banner

**Source**:
Where a website visitor came from, such as `reddit` or `google`. The values are in [docs/url-tags.md](docs/url-tags.md).
_Avoid_: channel, acquisition source

**Paid status**:
Whether a visit was paid for: `paid`, `unpaid` or `unknown`. A visit is `unknown` when nothing proves it either way.
_Avoid_: acquisition, paid flag

**Touch**:
The Source of one website visit, with the page it landed on. The website keeps the first touch and the latest touch of each visitor.
_Avoid_: acquisition, attribution event

**App Store label**:
The one label that an App Store link carries in Apple's `ct` field, such as `pa002` or `social-reddit`. It names the group of the latest touch. App Store Connect counts downloads by it. The rules are in [docs/url-tags.md](docs/url-tags.md).
_Avoid_: campaign token, campaign name (a Campaign is paid only)

**Provider token**:
The fixed ID of our Apple developer account, in Apple's `pt` field. App Store Connect gives it. Every App Store link carries the same provider token.
_Avoid_: pt, Apple token, account ID

**Destination**:
The store that a beta button opens: `play_store`, `testflight` or `app_store`. The website reads it from the host of the link. A `store_click` event carries it when the host is one of these stores.
_Avoid_: store type, target

The `platform` event property is different. It holds `android` or `ios`.

**Waitlist**:
The Google Form where a visitor leaves an email to hear when the beta opens on their platform. Each platform has its own Waitlist, and each asks only for an email. Its responses go to its own Waitlist Sheet, a Google Sheet. A beta button opens the Waitlist of its platform until that platform has a store link.
_Avoid_: signup list, mailing list, newsletter

## Blog

**Blog Post**:
One article at `/blog/<slug>` that answers a reader's question. It goes live from Contentful, with no deploy.

**Blog index**:
The list of Blog Posts at `/blog`.
_Avoid_: blog page, which can mean either one

**Search page**:
A page made to answer a search. Blog Posts, Keyword Pages and Tool Pages are search pages.
_Avoid_: SEO page

**Keyword Page**:
A short page at `/app/<slug>` that presents Tend for one search phrase. It sends the reader to the beta buttons. It is sales copy in sections, not an article. It goes live from Contentful, with no deploy.
_Avoid_: landing page (that is the home page, and any page where a visit starts), SEO page

**Tool Page**:
A free calculator or other tool on the website, at `/tools/<slug>`, such as the debt payoff calculator. Each tool needs code. Its copy goes live from Contentful, with no deploy.
_Avoid_: free tool, utility, widget

**Type of debt**:
What the reader calls one debt: a credit card, store card, car loan, student loan, personal loan, mortgage or other loan. The reader picks it in each calculator. It sets the interest type of the debt.
_Avoid_: debt kind, debt category

**Interest type**:
How a debt adds interest. It compounds daily (interest on the balance and on past interest) or it is simple daily (interest on the balance only). The calculators set it from the type of debt. The reader does not pick it.
_Avoid_: interest choice, which was the old field

**Plan change**:
One change to the monthly amount for a run of months, in the debt snowball calculator. It has one of three types: minimums only, a different amount, or a one-time extra. The page calls a month with a plan change an adjusted month.
_Avoid_: override, exception, snowflake

**Author**:
The named person or team shown on a Blog Post. A Founder, a pen name for a real Founder, or "The Tend team". Never an invented person.
_Avoid_: writer, byline (the byline is the line that shows the Author)

**Education note**:
The fixed note at the end of each search page that says the page gives education, not financial advice.
_Avoid_: disclaimer (that is the footer line), legal note

## Legal

**Privacy policy**:
The page that says what data the Tend website and app collect, why, and who receives it. One privacy policy covers both.
_Avoid_: privacy notice, data policy

**Terms of use**:
The page that sets the rules for using the Tend website and app. One terms of use covers both.
_Avoid_: terms and conditions, terms of service, ToS
