"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { SnowballPlan } from "@/lib/debt-snowball";
import { chartTexts, debtColors, snowballCharts } from "@/lib/debt-snowball-charts";
import type { DebtSnowballCopy } from "@/lib/tool-pages";

// The two charts of the debt snowball calculator, one on top of the other: the total balance
// over time, and the payment of each month split by debt. The tool's own code draws them as
// SVG from the plan result, with no chart library. lib/debt-snowball-charts.ts gives the place
// of each mark. Each SVG is as wide as its box, so its text keeps its size on a phone.
// Screen readers read a text version of each chart in place of the SVG and the legend.

type Charts = ReturnType<typeof snowballCharts>;
type Texts = ReturnType<typeof chartTexts>;
type Labels = DebtSnowballCopy["labels"];

// The width of the server render, before the browser measures the box. It is a phone's, so the
// text has its size on a phone from the first paint. On a wider screen the chart is narrow until
// the browser measures the box.
const SERVER_WIDTH = 360;
// The narrowest chart, so the plot keeps some room.
const NARROWEST = 260;

// The width of the box, in pixels.
function useBoxWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(SERVER_WIDTH);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(NARROWEST, Math.floor(entry.contentRect.width))),
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function DebtSnowballCharts({
  plan,
  names,
  startBalance,
  labels,
}: {
  plan: SnowballPlan;
  // The name of each debt, by debt id, in the order of the reader's list.
  names: ReadonlyMap<string, string>;
  // The total of the balances today. The balance line starts here.
  startBalance: number;
  labels: Pick<Labels, "charts" | "results">;
}) {
  const [ref, width] = useBoxWidth();
  const charts = snowballCharts(plan, { width, startBalance });
  const texts = chartTexts(plan, { names, labels, startBalance });
  const colors = debtColors(names.keys());
  return (
    <div className="rounded-3xl bg-white p-4 sm:p-6">
      <div ref={ref} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-8">
        <BalanceChart charts={charts} texts={texts} colors={colors} labels={labels.charts} />
        <PaymentsChart charts={charts} texts={texts} plan={plan} names={names} colors={colors} labels={labels.charts} />
      </div>
    </div>
  );
}

function Figure({ title, chart, legend, text }: { title: string; chart: ReactNode; legend: ReactNode; text: ReactNode }) {
  return (
    <figure className="min-w-0">
      <figcaption className="font-display text-lg leading-tight font-semibold text-balance">{title}</figcaption>
      {/* The text version below gives the same facts to screen readers. */}
      <div aria-hidden="true">
        <div className="mt-3">{chart}</div>
        <div className="mt-2 grid gap-1 text-sm">{legend}</div>
      </div>
      <div className="sr-only">{text}</div>
    </figure>
  );
}

function Svg({ charts, height, children }: { charts: Charts; height: number; children: ReactNode }) {
  return (
    <svg
      width={charts.width}
      height={height}
      viewBox={`0 0 ${charts.width} ${height}`}
      // Before the browser measures the box, the server's chart shrinks to fit it.
      className="block h-auto max-w-full overflow-visible"
    >
      {children}
    </svg>
  );
}

function MoneyAxis({ charts, money, title }: { charts: Charts; money: Charts["balance"]["money"]; title: string }) {
  return (
    <g>
      <text x={0} y={12} fontSize={12} fontWeight={700} className="fill-ink">
        {title}
      </text>
      {money.ticks.map(({ value, y, label }) => (
        <g key={value}>
          {value > 0 && (
            <line
              x1={charts.plotLeft}
              x2={charts.width - charts.plotRight}
              y1={y}
              y2={y}
              className="stroke-ink"
              strokeOpacity={0.08}
            />
          )}
          <text x={charts.plotLeft - 6} y={y + 4} fontSize={12} textAnchor="end" className="fill-muted">
            {label}
          </text>
        </g>
      ))}
    </g>
  );
}

function MonthAxis({ charts, height, labels }: { charts: Charts; height: number; labels: Labels["charts"] }) {
  const base = height - charts.months.bottom;
  return (
    <g>
      <line x1={charts.plotLeft} x2={charts.width - charts.plotRight} y1={base} y2={base} className="stroke-ink" strokeOpacity={0.35} />
      {charts.months.ticks.map(({ month, x }) => (
        <g key={month}>
          <line x1={x} x2={x} y1={base} y2={base + 4} className="stroke-ink" strokeOpacity={0.35} />
          <text x={x} y={base + 17} fontSize={12} textAnchor="middle" className="fill-muted">
            {month === 0 ? labels.now : month}
          </text>
        </g>
      ))}
      <text
        x={(charts.plotLeft + charts.width - charts.plotRight) / 2}
        y={height - 4}
        fontSize={12}
        fontWeight={700}
        textAnchor="middle"
        className="fill-ink"
      >
        {labels.monthAxis}
      </text>
    </g>
  );
}

function LegendRow({ children }: { children: ReactNode }) {
  return <p className="flex flex-wrap gap-x-4 gap-y-1">{children}</p>;
}

function Swatch({ className, color }: { className: string; color?: string }) {
  return <span className={`shrink-0 ${className}`} style={color ? { backgroundColor: color } : undefined} />;
}

// The total balance over time: the snowball and minimums only, with each payoff and each
// adjusted month marked.
function BalanceChart({
  charts,
  texts,
  colors,
  labels,
}: {
  charts: Charts;
  texts: Texts;
  colors: ReadonlyMap<string, string>;
  labels: Labels["charts"];
}) {
  const { balance } = charts;
  const { plot, minimumsLine, snowballLine } = balance;
  const minimumsEnd = minimumsLine.points.at(-1)!;
  return (
    <Figure
      title={texts.balance.title}
      chart={
        <Svg charts={charts} height={balance.height}>
          {balance.adjusted.map(({ first, x, width }) => (
            <rect key={first} x={x} y={plot.top} width={width} height={plot.bottom - plot.top} className="fill-apricot" fillOpacity={0.45} />
          ))}
          <MoneyAxis charts={charts} money={balance.money} title={labels.balance.axis} />
          <MonthAxis charts={charts} height={balance.height} labels={labels} />
          <path d={minimumsLine.d} fill="none" className="stroke-muted" strokeWidth={2} strokeDasharray="6 5" />
          <path d={snowballLine.d} fill="none" className="stroke-leaf" strokeWidth={3} strokeLinejoin="round" />
          <text
            x={(minimumsLine.isCut ? charts.width - charts.plotRight : minimumsEnd.x) - 8}
            y={(minimumsLine.isCut ? minimumsEnd.y : plot.bottom) - 10}
            fontSize={12}
            textAnchor="end"
            className="fill-muted"
            // A white halo keeps the label readable where it crosses the line.
            stroke="white"
            strokeWidth={4}
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            {texts.balance.minimumsLineEnd}
          </text>
          {balance.payoffs.map(({ id, x, y }) => (
            <circle key={id} cx={x} cy={y} r={5.5} fill={colors.get(id)} stroke="white" strokeWidth={2} />
          ))}
        </Svg>
      }
      legend={
        <>
          <LegendRow>
            <span className="flex items-center gap-1.5">
              <Swatch className="h-[3px] w-5 rounded bg-leaf" /> {labels.balance.snowball}
            </span>
            <span className="flex items-center gap-1.5">
              <Swatch className="h-0 w-5 border-t-2 border-dashed border-muted" /> {labels.balance.minimumsOnly}
            </span>
            {balance.adjusted.length > 0 && (
              <span className="flex items-center gap-1.5">
                <Swatch className="size-3 bg-apricot/45" /> {labels.balance.adjustedMonths}
              </span>
            )}
          </LegendRow>
          <LegendRow>
            {balance.payoffs.map(({ id }, index) => (
              <span key={id} className="flex items-center gap-1.5">
                <Swatch className="size-3 rounded-full" color={colors.get(id)} /> {texts.balance.payoffs[index]}
              </span>
            ))}
          </LegendRow>
        </>
      }
      text={
        <>
          <p>{texts.balance.summary}</p>
          <ul>
            {texts.balance.payoffs.map((payoff) => (
              <li key={payoff}>{payoff}</li>
            ))}
          </ul>
          {texts.balance.adjusted.length > 0 && (
            <>
              <p>{labels.balance.adjustedMonths}</p>
              <ul>
                {texts.balance.adjusted.map((adjusted) => (
                  <li key={adjusted}>{adjusted}</li>
                ))}
              </ul>
            </>
          )}
        </>
      }
    />
  );
}

// The payment of each month, split by debt. A paid-off debt's part ends, and the next debt's
// part grows.
function PaymentsChart({
  charts,
  texts,
  plan,
  names,
  colors,
  labels,
}: {
  charts: Charts;
  texts: Texts;
  plan: SnowballPlan;
  names: ReadonlyMap<string, string>;
  colors: ReadonlyMap<string, string>;
  labels: Labels["charts"];
}) {
  const { payments } = charts;
  const { plot } = payments;
  return (
    <Figure
      title={texts.payments.title}
      chart={
        <Svg charts={charts} height={payments.height}>
          <MoneyAxis charts={charts} money={payments.money} title={labels.payments.axis} />
          {payments.columns.map(({ month, x, width, segments, cut }) => {
            // A gap between columns, when they are wide enough to keep it.
            const gap = width > 6 ? 1 : 0;
            return (
              <g key={month}>
                {segments.map(({ id, y, height }) => (
                  <rect key={id} x={x + gap / 2} y={y} width={Math.max(0.5, width - gap)} height={height} fill={colors.get(id)} />
                ))}
                {/* A white break near the top shows that the column is cut. */}
                {cut && (
                  <rect x={x + gap / 2} y={plot.top + 5} width={Math.max(0.5, width - gap)} height={2.5} fill="white" />
                )}
              </g>
            );
          })}
          {/* The total of each cut column. A line over the columns joins it to the total. */}
          {payments.cutLabels.map(({ label, from, to, anchor, x, y }) => (
            <g key={from}>
              <path
                d={`M${from + 0.5},${plot.top - 1}V${plot.top - 3}H${to - 0.5}V${plot.top - 1}M${anchor},${plot.top - 3}L${x},${y + 3}`}
                fill="none"
                className="stroke-ink"
                strokeOpacity={0.6}
              />
              {/* A white edge keeps the total readable where a line passes behind it. */}
              <text
                x={x}
                y={y}
                fontSize={12}
                fontWeight={700}
                textAnchor="middle"
                stroke="white"
                strokeWidth={4}
                paintOrder="stroke"
                className="fill-ink"
              >
                {label}
              </text>
            </g>
          ))}
          <MonthAxis charts={charts} height={payments.height} labels={labels} />
        </Svg>
      }
      legend={
        <LegendRow>
          {plan.payoffMonths.map(({ id }) => (
            <span key={id} className="flex items-center gap-1.5">
              <Swatch className="size-3 rounded-sm" color={colors.get(id)} /> {names.get(id)}
            </span>
          ))}
        </LegendRow>
      }
      text={
        <ul>
          {texts.payments.stages.map((stage) => (
            <li key={stage}>{stage}</li>
          ))}
        </ul>
      }
    />
  );
}
