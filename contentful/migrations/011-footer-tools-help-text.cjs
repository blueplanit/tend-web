// Documents the optional footer heading. It changes editor help only, not entries.
module.exports = function (migration) {
  migration.editContentType("pageCopy").changeFieldControl("copy", "builtin", "objectEditor", {
    helpText:
      "Keep the keys and the shape. Optional footer.toolsHeading names the Tool Page links; it defaults to Tools. Each link uses that Tool Page's intro.heading. Deploy the footer code before publishing this new key. After you publish, reload the live site. No change? Read the webhook activity log. Then fix and republish, or restore the last good version. Never unpublish or delete.",
  });
};
