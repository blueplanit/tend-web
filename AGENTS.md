<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Tend web

This repo holds the Tend landing page. Read `CONTEXT.md` before you change copy or name a domain concept.

## Copy rules

These rules apply to all user-facing copy: page text, alt text, metadata and images.

- Write each term from `CONTEXT.md` in lowercase: garden, weed, mood, check-in, extra payment. Capitalize a term only at the start of a sentence or a heading. Names keep their capital: Tend, Pippy.
- Never mix a metaphor term and a financial term in one sentence. "Clear your weed by paying off the balance" breaks this rule. So does "Interest makes your weed regrow." `CONTEXT.md` lists both kinds of term.
- A defining sentence is the only exception. It links one metaphor term to its financial meaning in `CONTEXT.md`. It makes no other claim. Example: "Each weed is one debt."
- Each page defines each metaphor term it uses that has a financial meaning. The defining sentence comes where the term first appears, or in the next sentence.
- After a defining sentence, explain how the money works in plain words, with no metaphor term. Example: "Regrowth is interest. Interest is what a lender charges on a balance."
- A heading, button label, alt text and meta description each count as a sentence, even with no period. A heading and its body are separate sentences. A period ends a sentence, in a heading too. A colon, semicolon or dash does not.
- App text inside a screenshot is out of scope. It belongs to the `../tend` repo.
- Brand copy says "we". No promised outcomes. No financial advice. No shame or fear.
- Tend never moves money. The user pays each debt in their own bank, card or lender app. Copy says Tend plans, tracks or logs a payment. It never says Tend pays, sends or makes one. Example: "Tend covers every minimum" breaks this rule.
- Each product fact comes from the prototype. Check it against the current app before you push.
- The live copy lives in Contentful (space TendApp). These rules apply there too. `lib/content.ts` holds the default landing copy only. See `docs/adr/0001-contentful-content.md`.

## Browser QA

When a check needs a real browser, use the Chrome DevTools MCP (`chrome-devtools`) first. Use the Claude in Chrome extension only as a backup, when the DevTools MCP fails or cannot do the check.

## Agent skills

### Issue tracker

GitHub issues on blueplanit/tend-web. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` at the root, ADRs in `docs/adr/`. See `docs/agents/domain.md`.
