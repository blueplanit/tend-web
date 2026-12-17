// Changes the help text of the copy field on toolPage. The text of 009 leaves out secondaryCta,
// which lib/tool-pages.ts requires. It changes no entry.
module.exports = function (migration) {
  migration.editContentType("toolPage").changeFieldControl("copy", "builtin", "objectEditor", {
    helpText:
      "The page copy as JSON: meta, intro, example, labels, secondaryCta, assumptions, faq, cta. Keep the keys, the shape and each {placeholder}. lib/tool-pages.ts holds the schema of each tool. After you publish, reload the page. No change? Read the webhook activity log.",
  });
};
