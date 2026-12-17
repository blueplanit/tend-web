// Adds the optional readMore link (issue #39) to the help text of the copy field on toolPage.
// It changes no entry. Run it after the deploy of the readMore code.
module.exports = function (migration) {
  migration.editContentType("toolPage").changeFieldControl("copy", "builtin", "objectEditor", {
    helpText:
      'The page copy as JSON: meta, intro, example, labels, secondaryCta, assumptions, faq, cta, and an optional readMore { "label", "href" }. The href is a site path, such as /blog/my-post. Keep the keys, the shape and each {placeholder}. lib/tool-pages.ts holds the schema of each tool. After you publish, reload the page. No change? Read the webhook activity log.',
  });
};
