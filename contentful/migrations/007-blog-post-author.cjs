// Adds the Author and the review date to the blogPost content type.
// The allowed Author names match AUTHOR_NAMES in lib/authors.ts. To add a name,
// add a new migration that sets the full list, and add the name to lib/authors.ts.
// See README "Add an Author".
module.exports = function (migration) {
  const blogPost = migration.editContentType("blogPost");

  blogPost
    .createField("authorName")
    .name("Author")
    .type("Symbol")
    .required(true)
    .validations([
      {
        in: ["The Tend team"],
        message: "Choose an Author from the list. A new name needs a migration.",
      },
    ]);

  blogPost.createField("lastReviewed").name("Last reviewed").type("Date").required(false);

  blogPost.moveField("authorName").afterField("publishDate");
  blogPost.moveField("lastReviewed").afterField("authorName");

  blogPost.changeFieldControl("authorName", "builtin", "dropdown", {
    helpText:
      "The name in the byline. Required. A Founder, a pen name for a real Founder, or The Tend team. Never an invented person.",
  });
  blogPost.changeFieldControl("lastReviewed", "builtin", "datePicker", {
    format: "dateonly",
    helpText:
      "Optional. The last day a Founder checked the facts. Set it only after a fact check, not after a typo fix. Empty shows the publish date.",
  });
};
