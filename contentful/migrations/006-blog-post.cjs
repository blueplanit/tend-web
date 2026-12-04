// Creates the blogPost content type: one Blog Post at /blog/<slug>. The body is Markdown.
// lib/blog-posts.ts checks the same rules. See docs/adr/0002-blog-posts.md.
module.exports = function (migration) {
  const blogPost = migration
    .createContentType("blogPost")
    .name("Blog Post")
    .description("One article at /blog/<slug> that answers a reader's question.")
    .displayField("title");

  blogPost.createField("title").name("Title").type("Symbol").required(true);

  blogPost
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

  blogPost
    .createField("excerpt")
    .name("Excerpt")
    .type("Symbol")
    .required(true)
    .validations([{ size: { max: 160 } }]);

  blogPost.createField("publishDate").name("Publish date").type("Date").required(true);

  blogPost.createField("body").name("Body").type("Text").required(true);

  blogPost.createField("seoTitle").name("SEO title").type("Symbol").required(false);

  blogPost
    .createField("coverImage")
    .name("Cover image")
    .type("Link")
    .linkType("Asset")
    .required(false)
    .validations([{ linkMimetypeGroup: ["image"] }]);

  blogPost.changeFieldControl("title", "builtin", "singleLine", {
    helpText: "The page heading. Required. Search results also use it when the SEO title is empty.",
  });
  blogPost.changeFieldControl("slug", "builtin", "slugEditor", {
    trackingFieldId: "title",
    helpText:
      "The URL: /blog/<slug>. Required and unique. Lowercase letters, digits and single hyphens only. A changed slug takes the old URL down at once.",
  });
  blogPost.changeFieldControl("excerpt", "builtin", "singleLine", {
    helpText:
      "The summary on the Blog index and the meta description in search results. Required. Up to 160 characters.",
  });
  blogPost.changeFieldControl("publishDate", "builtin", "datePicker", {
    format: "dateonly",
    helpText: "The date on the post. The Blog index lists posts by this date, newest first. Required.",
  });
  blogPost.changeFieldControl("body", "builtin", "markdown", {
    helpText:
      "The post, in Markdown. Required. The title is the only top heading, so start sections at ##. Use - for lists, | for tables and [text](url) for links.",
  });
  blogPost.changeFieldControl("seoTitle", "builtin", "singleLine", {
    helpText:
      "Optional. The browser tab title, the search result title and the social preview title. Leave it empty to use the title.",
  });
  blogPost.changeFieldControl("coverImage", "builtin", "assetLinkEditor", {
    helpText:
      "Optional. The image on the Blog index, the post and the social preview. Its alt text is the asset's Description: set it there.",
  });
};
