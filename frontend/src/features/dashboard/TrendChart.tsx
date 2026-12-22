import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Dashboard, MonthFigures } from "../../shared/api/types";
import {
  formatMoney,
  formatMoneyShort,
  formatMonthLong,
  formatMonthTick,
  plural,
} from "../../shared/lib/format";
import { isOneOf, readStored, writeStored } from "../../shared/lib/storage";
import { SegmentedControl } from "../../shared/ui/SegmentedControl";
import styles from "./dashboard.module.css";

export type TrendView = "revenue" | "deals";
const VIEW_KEY = "dashboard:trend-view";
const AXIS = { fontFamily: "JetBrains Mono, monospace", fontSize: 11, fill: "var(--chart-axis)" };
// Recharts writes these as SVG attributes, which resolve CSS variables, so the chart follows the mode.
const SEA_GREEN = "var(--primary)";
const SEA_GREEN_LINE = "var(--primary-strong)";
const CORAL = "var(--tertiary)";
const DOT_CENTER = "var(--panel)";

interface TooltipProps {
  active?: boolean;
  payload?: Array<{ payload: MonthFigures }>;
  view: TrendView;
}

function ChartTooltip({ active, payload, view }: TooltipProps) {
  const month = payload?.[0]?.payload;
  if (!active || !month) return null;
  return (
    <div className={styles.tooltip}>
      <div className={styles.tooltipLabel}>{formatMonthLong(month.month)}</div>
      <div className={styles.tooltipValue}>
        {view === "revenue"
          ? `${formatMoney(month.revenue_won)} · ${plural(month.won, "deal")}`
          : `${month.won} won · ${month.lost} lost`}
      </div>
    </div>
  );
}

/** H2, H3: revenue won as a line, or deals won and lost as bars, over the last 12 months. */
export function TrendChart({ data }: { data: Dashboard }) {
  const [view, setView] = useState<TrendView>(() =>
    readStored(VIEW_KEY, "revenue", isOneOf("revenue", "deals")),
  );
  const change = (next: TrendView) => {
    setView(next);
    writeStored(VIEW_KEY, next);
  };
  const series = data.series;
  const totals = data.totals_12_months;
  const ticks = (month: string) =>
    formatMonthTick(
      month,
      series.findIndex((m) => m.month === month),
    );

  return (
    <section className="panel" aria-labelledby="trend-title">
      <div className={styles.panelHead}>
        <div>
          <h2 id="trend-title">{view === "revenue" ? "Revenue won" : "Deals won and lost"}</h2>
          <p className={styles.hint}>Last 12 months</p>
        </div>
        <SegmentedControl
          label="Chart view"
          controls="trend-chart"
          value={view}
          onChange={change}
          options={[
            { value: "revenue", label: "Revenue won" },
            { value: "deals", label: "Deals won and lost" },
          ]}
        />
      </div>
      <div id="trend-chart" role="tabpanel" aria-labelledby="trend-title">
        {view === "revenue" ? (
          <div className={styles.total}>
            <span className={styles.totalValue} data-testid="trend-total">
              {formatMoney(totals.revenue_won)}
            </span>
            <span className="muted">won in the last 12 months</span>
          </div>
        ) : (
          <div className={styles.total}>
            <span className={styles.totalValue} data-testid="trend-total">
              {totals.won} won
            </span>
            <span className={styles.totalValue} style={{ color: "var(--tertiary-text)" }}>
              {totals.lost} lost
            </span>
            <span className="muted">in the last 12 months</span>
            <ul className={styles.legend} aria-label="Legend">
              <li>
                <span className="dot" style={{ background: "var(--primary)" }} aria-hidden="true" />
                Won
              </li>
              <li>
                <span className="dot" style={{ background: "var(--tertiary)" }} aria-hidden="true" />
                Lost
              </li>
            </ul>
          </div>
        )}
        <div
          className={styles.chart}
          role="img"
          aria-label={
            view === "revenue"
              ? `Line chart of revenue won by month: ${series.map((m) => `${formatMonthLong(m.month)} ${formatMoney(m.revenue_won)}`).join(", ")}`
              : `Bar chart of deals won and lost by month: ${series.map((m) => `${formatMonthLong(m.month)} ${m.won} won, ${m.lost} lost`).join(", ")}`
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            {view === "revenue" ? (
              <AreaChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="revenueFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor={SEA_GREEN} stopOpacity={0.2} />
                    <stop offset="1" stopColor={SEA_GREEN} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis
                  dataKey="month"
                  tickFormatter={ticks}
                  tick={AXIS}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  dy={8}
                />
                <YAxis
                  tickFormatter={formatMoneyShort}
                  tick={AXIS}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  content={<ChartTooltip view="revenue" />}
                  cursor={{ stroke: "var(--chart-cursor)" }}
                />
                <Area
                  type="linear"
                  dataKey="revenue_won"
                  name="Revenue won"
                  stroke={SEA_GREEN_LINE}
                  strokeWidth={2.5}
                  fill="url(#revenueFill)"
                  dot={{ r: 3.5, fill: DOT_CENTER, stroke: SEA_GREEN_LINE, strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: SEA_GREEN_LINE, stroke: DOT_CENTER, strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            ) : (
              <BarChart
                data={series}
                margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                barGap={3}
                barCategoryGap="28%"
              >
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis
                  dataKey="month"
                  tickFormatter={ticks}
                  tick={AXIS}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  dy={8}
                />
                <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} width={32} />
                <Tooltip
                  content={<ChartTooltip view="deals" />}
                  cursor={{ fill: "var(--chart-cursor-fill)" }}
                />
                <Bar
                  dataKey="won"
                  name="Won"
                  fill={SEA_GREEN}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="lost"
                  name="Lost"
                  fill={CORAL}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
