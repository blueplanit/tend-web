// $1,200.00
export const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

// $1,200, or $1,200.50 when the amount has cents. For the amounts that a reader types.
export const shortDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  trailingZeroDisplay: "stripIfInteger",
});

// An amount rounded to whole dollars, such as "$82". For a short label, such as in a chart.
export function wholeDollars(amount: number) {
  return shortDollars.format(Math.round(amount));
}
