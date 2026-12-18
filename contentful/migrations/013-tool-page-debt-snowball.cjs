// Adds the debt-snowball tool (issue #46) to the allowed values of the tool field on toolPage.
// It changes no entry. Run it after the deploy of the debt snowball calculator code, and before a
// Founder publishes its entry. lib/tool-pages.ts holds the copy schema of each tool.
module.exports = function (migration) {
  migration
    .editContentType("toolPage")
    .editField("tool")
    .validations([
      {
        in: ["debt-payoff", "debt-snowball"],
        message: "Choose a tool from the list. A new tool needs code and a migration.",
      },
    ]);
};
