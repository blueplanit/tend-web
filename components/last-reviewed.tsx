import { formatDate, lastReviewedDate, type ReviewDates } from "@/lib/dates";

// "Last reviewed <date>" on a search page: Blog Posts, Keyword Pages and Tool Pages.
// The date is the review date, or the publish date when the review date is empty.
// The page's dateModified uses the same date.
export function LastReviewed({ publishDate, lastReviewed }: ReviewDates) {
  const date = lastReviewedDate({ publishDate, lastReviewed });
  return (
    <span>
      Last reviewed <time dateTime={date}>{formatDate(date)}</time>
    </span>
  );
}
