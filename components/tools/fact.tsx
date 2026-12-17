export const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

// One label and its value, inside a <dl>.
export function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-bold wrap-anywhere tabular-nums">{value}</dd>
    </div>
  );
}
