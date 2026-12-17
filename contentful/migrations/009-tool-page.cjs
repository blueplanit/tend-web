// Creates the toolPage content type: one Tool Page at /tools/<slug>. The copy is JSON.
// lib/tool-pages.ts checks the same rules, and the copy JSON against the schema of its tool.
// See docs/adr/0002-blog-posts.md, decision 9.
module.exports = function (migration) {
  const toolPage = migration
    .createContentType("toolPage")
    .name("Tool Page")
    .description("A free calculator or other tool at /tools/<slug>. Each tool needs code.")
    .displayField("slug");

  toolPage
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

  toolPage
    .createField("tool")
    .name("Tool")
    .type("Symbol")
    .required(true)
    .validations([
      { in: ["debt-payoff"], message: "Choose a tool from the list. A new tool needs code and a migration." },
    ]);

  toolPage.createField("publishDate").name("Publish date").type("Date").required(true);

  toolPage.createField("lastReviewed").name("Last reviewed").type("Date").required(false);

  toolPage.createField("copy").name("Copy").type("Object").required(true);

  // A plain text box: the slug editor copies a title field, and a Tool Page has none.
  toolPage.changeFieldControl("slug", "builtin", "singleLine", {
    helpText:
      "The URL: /tools/<slug>, such as debt-payoff-calculator. Required and unique. Lowercase letters, digits and single hyphens only. A changed slug takes the old URL down at once.",
  });
  toolPage.changeFieldControl("tool", "builtin", "dropdown", {
    helpText: "The calculator that the page shows. Required.",
  });
  toolPage.changeFieldControl("publishDate", "builtin", "datePicker", {
    format: "dateonly",
    helpText: "The first day the page is live. Required. Empty Last reviewed shows this date.",
  });
  toolPage.changeFieldControl("lastReviewed", "builtin", "datePicker", {
    format: "dateonly",
    helpText:
      "Optional. The last day a Founder checked the facts. Set it only after a fact check, not after a typo fix. Empty shows the publish date.",
  });
  toolPage.changeFieldControl("copy", "builtin", "objectEditor", {
    helpText:
      "The page copy as JSON: meta, intro, example, labels, secondaryCta, assumptions, faq, cta. Keep the keys, the shape and each {placeholder}. lib/tool-pages.ts holds the schema of each tool. After you publish, reload the page. No change? Read the webhook activity log.",
  });
};
