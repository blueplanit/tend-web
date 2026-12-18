"use client";

import { useEffect, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import type { SnowballPlan } from "@/lib/debt-snowball";
import { csvFile, printRows } from "@/lib/debt-snowball-keep";
import { summaryLine } from "@/lib/debt-snowball-results";
import { fillText } from "@/lib/fill-text";
import { dollars, shortDollars } from "@/lib/money";
import type { DebtSnowballCopy } from "@/lib/tool-pages";

type Labels = DebtSnowballCopy["labels"];

type KeepPlanProps = {
  plan: SnowballPlan;
  names: ReadonlyMap<string, string>;
  // The month that the plan starts from, as YYYY-MM.
  month: string;
  // The usual monthly amount.
  amount: number;
  isExample: boolean;
  labels: Labels;
};

// The mark of an adjusted month in the printout.
const ADJUSTED_MARK = "●";

const buttonStyle =
  "min-h-11 cursor-pointer rounded-full border-2 border-leaf px-5 font-bold text-leaf-dark transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf";

// The plan to keep: a checklist to print and a CSV file. The browser makes both from the plan
// that the page shows. Nothing goes to a server, and neither button sends an analytics event.
export function KeepPlan(props: KeepPlanProps) {
  const { plan, names, month, labels } = props;
  const [isPrinting, setIsPrinting] = useState(false);

  // The printout is on the page only while the browser prints. A browser with no afterprint
  // event keeps it, hidden on screen, and the next click prints again.
  useEffect(() => {
    if (!isPrinting) return;
    const done = () => setIsPrinting(false);
    window.addEventListener("afterprint", done);
    return () => window.removeEventListener("afterprint", done);
  }, [isPrinting]);

  function print() {
    flushSync(() => setIsPrinting(true));
    window.print();
  }

  return (
    <div className="flex flex-wrap gap-2.5">
      <button type="button" onClick={print} className={buttonStyle}>
        {labels.keepPlan.print}
      </button>
      <button type="button" onClick={() => download(csvFile(plan, names, month, labels.keepPlan))} className={buttonStyle}>
        {labels.keepPlan.download}
      </button>
      {isPrinting && createPortal(<Printout {...props} />, document.body)}
    </div>
  );
}

// Saves the file from the browser. The link is not on the page, so no click listener sees it.
function download({ name, text }: { name: string; text: string }) {
  // The byte order mark tells a spreadsheet that the file is UTF-8, so names keep their accents.
  const url = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Layout P1: a table with one row for each month and a box to tick for each payment. On screen
// it is hidden. In print it is the only thing on the paper.
function Printout({ plan, names, month, amount, isExample, labels }: KeepPlanProps) {
  const { keepPlan, results } = labels;
  const { printout } = keepPlan;
  const rows = printRows(plan, month, keepPlan);
  const { date, detail } = summaryLine(plan, month, labels.summary);
  const hasAdjusted = rows.some(({ note }) => note);
  return (
    <div data-snowball-printout="" className="hidden bg-white text-[11px] leading-snug text-black print:block">
      <style>{`@media print { body > :not([data-snowball-printout]) { display: none !important; } @page { margin: 12mm; } }`}</style>
      <div className="flex items-start justify-between gap-4 border-b border-black pb-2">
        <div>
          <p className="text-base font-bold">{isExample ? results.exampleHeading : results.heading}</p>
          <p>
            {date}
            {detail && ` · ${detail}`}
          </p>
          <p>{fillText(printout.method, { amount: shortDollars.format(amount) })}</p>
          {hasAdjusted && <p>{fillText(printout.adjustedNote, { mark: ADJUSTED_MARK })}</p>}
        </div>
        <p className="text-right">{window.location.host + window.location.pathname}</p>
      </div>
      <table className="mt-2 w-full border-collapse text-left tabular-nums">
        <thead>
          <tr className="border-b border-black">
            <th className="py-1 pr-2">{printout.month}</th>
            {plan.payoffMonths.map(({ id }) => (
              <th key={id} className="py-1 pr-2">
                {names.get(id)}
              </th>
            ))}
            <th className="py-1 pr-2">{printout.total}</th>
            <th className="py-1">{printout.note}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.month}
              className={`break-inside-avoid border-b border-black/25 [print-color-adjust:exact] ${row.note ? "bg-black/6" : ""}`}
            >
              <td className="py-0.75 pr-2 whitespace-nowrap">
                {row.note && `${ADJUSTED_MARK} `}
                {row.date}
              </td>
              {row.cells.map(({ id, payment, status }) => (
                <td key={id} className="py-0.75 pr-2">
                  {status === "done" ? (
                    <span className="text-black/40">—</span>
                  ) : (
                    <>
                      <span className="whitespace-nowrap">
                        <span aria-hidden="true" className="mr-1 inline-block size-2.5 border border-black align-[-1px]" />
                        {dollars.format(payment)}
                      </span>
                      {status === "paidOff" && <b> {printout.paidOff}</b>}
                    </>
                  )}
                </td>
              ))}
              <td className="py-0.75 pr-2 whitespace-nowrap">{dollars.format(row.total)}</td>
              <td className="py-0.75">{row.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 border-t border-black pt-1">
        {printout.footer} {results.estimateNote}
      </p>
    </div>
  );
}
