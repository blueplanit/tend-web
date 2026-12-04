// The education note at the end of each search page's main content: Blog Posts,
// Keyword Pages and Tool Pages. The wording is fixed here, not in Contentful.
// It matches the "Tend is not financial advice" section of the terms of use. Change both together.
export const EDUCATION_NOTE =
  "All content on this site is for educational purposes only. It is not financial, legal or tax advice. Talk to a qualified professional before you make a decision about your money.";

export function EducationNote() {
  return (
    <aside aria-label="Education note" className="mt-10 border-t border-ink/10 pt-6 text-sm text-muted">
      <p>{EDUCATION_NOTE}</p>
    </aside>
  );
}
