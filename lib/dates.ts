// Formats a YYYY-MM-DD date as "December 4, 2026". Noon UTC keeps the day the
// same in every time zone.
export function formatDate(isoDate: string) {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

// The "Last reviewed" date of a search page: the day a Founder last checked the facts.
// It falls back to the publish date. The visible line and dateModified both use it.
export type ReviewDates = { publishDate: string; lastReviewed?: string };

export function lastReviewedDate({ publishDate, lastReviewed }: ReviewDates) {
  return lastReviewed || publishDate;
}
