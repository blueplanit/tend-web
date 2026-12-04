// Creates the keywordPage content type: one Keyword Page at /app/<slug>. The copy is JSON.
// lib/keyword-pages.ts checks the same rules, and the copy JSON against its schema.
// See docs/adr/0002-blog-posts.md, decision 8.
module.exports = function (migration) {
  const keywordPage = migration
    .createContentType("keywordPage")
    .name("Keyword Page")
    .description("A short page at /app/<slug> that presents Tend for one search phrase.")
    .displayField("slug");

  keywordPage
    .createField("slug")
    .name("Slug")
    .type("Symbol")
    .required(true)
    .validations([
      { unique: true },
      {
        regexp: { pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
        message: "Use lowercase letters, digits and single hyphens only.",
      },
    ]);

  keywordPage.createField("publishDate").name("Publish date").type("Date").required(true);

  keywordPage.createField("lastReviewed").name("Last reviewed").type("Date").required(false);

  keywordPage.createField("copy").name("Copy").type("Object").required(true);

  // A plain text box: the slug editor copies a title field, and a Keyword Page has none.
  keywordPage.changeFieldControl("slug", "builtin", "singleLine", {
    helpText:
      "The URL: /app/<slug>, such as debt-tracker. Required and unique. Lowercase letters, digits and single hyphens only. A changed slug takes the old URL down at once.",
  });
  keywordPage.changeFieldControl("publishDate", "builtin", "datePicker", {
    format: "dateonly",
    helpText: "The first day the page is live. Required. Empty Last reviewed shows this date.",
  });
  keywordPage.changeFieldControl("lastReviewed", "builtin", "datePicker", {
    format: "dateonly",
    helpText:
      "Optional. The last day a Founder checked the facts. Set it only after a fact check, not after a typo fix. Empty shows the publish date.",
  });
  keywordPage.changeFieldControl("copy", "builtin", "objectEditor", {
    helpText:
      "The page copy as JSON. Required: meta, hero, faq. Optional: howItWorks, meetPippy, insideTheApp, whoFor, beta. Each section has the shape of the same key in the landing copy. lib/keyword-pages.ts holds the schema. After you publish, reload the page. No change? Read the webhook activity log.",
  });
};
