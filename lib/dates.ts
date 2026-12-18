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

// A cached month lives for at least this many seconds. Near the end of a month, a shorter
// life would make each visit render the page again.
const SHORTEST_MONTH_LIFE = 15 * 60;

// The UTC month of `now`, as YYYY-MM, and the seconds that a cache can keep it.
// A page render can reuse the cached month at the end of its life. The page then lives for
// that whole life again. So the life is half of the time that is left in the month.
export function currentMonth(now: Date) {
  const nextMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  const secondsLeft = (nextMonth - now.getTime()) / 1000;
  return {
    month: now.toISOString().slice(0, 7),
    revalidate: Math.max(SHORTEST_MONTH_LIFE, Math.floor(secondsLeft / 2)),
  };
}

// The month that comes a number of months after a YYYY-MM month, as "October 2029".
export function formatMonthAfter(month: string, months: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + months, 1)).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

const shortMonth = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

// The same month in short, as two parts: { month: "Oct", year: "2029" }.
export function shortMonthAfter(month: string, months: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + months, 1));
  return { month: shortMonth.format(date), year: String(date.getUTCFullYear()) };
}

// The "Last reviewed" date of a search page: the day a Founder last checked the facts.
// It falls back to the publish date. The visible line and dateModified both use it.
export type ReviewDates = { publishDate: string; lastReviewed?: string };

export function lastReviewedDate({ publishDate, lastReviewed }: ReviewDates) {
  return lastReviewed || publishDate;
}
