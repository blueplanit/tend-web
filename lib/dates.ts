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
