import { format, parseISO, subMonths } from "date-fns";
import type { Dashboard } from "../../shared/api/types";
import { formatMoney, plural } from "../../shared/lib/format";
import styles from "./dashboard.module.css";

/** H1: five key figures. */
export function KeyFigures({ data }: { data: Dashboard }) {
  const k = data.key_figures;
  const lastMonth = format(subMonths(parseISO(data.today), 1), "MMM");
  const change = k.won_change_percent;
  return (
    <section className={styles.kpis} aria-label="Key figures">
      <div className={`panel ${styles.kpi}`}>
        <span className="label">Won this month</span>
        <span className={styles.kpiValue} data-testid="kpi-won-this-month">
          {formatMoney(k.won_this_month)}
        </span>
        <span className={styles.kpiContext}>
          {change === null ? (
            `Nothing won in ${lastMonth}`
          ) : (
            <>
              <span className={`mono ${change >= 0 ? styles.up : styles.down}`}>
                {change >= 0 ? "▲" : "▼"} {Math.abs(Math.round(change))}%
              </span>{" "}
              vs {lastMonth}
            </>
          )}
        </span>
      </div>
      <div className={`panel ${styles.kpi}`}>
        <span className="label">Open pipeline</span>
        <span className={styles.kpiValue} data-testid="kpi-open-pipeline">
          {formatMoney(k.open_value)}
        </span>
        <span className={`${styles.kpiContext} mono`}>{plural(k.open_count, "deal")}</span>
      </div>
      <div className={`panel ${styles.kpi}`}>
        <span className="label">Expected revenue</span>
        <span className={styles.kpiValue} data-testid="kpi-expected">
          {formatMoney(k.expected_revenue)}
        </span>
        <span className={styles.kpiContext}>value × probability</span>
      </div>
      <div className={`panel ${styles.kpi}`}>
        <span className="label">Deals won this month</span>
        <span className={styles.kpiValue} data-testid="kpi-deals-won">
          {k.deals_won_this_month}
        </span>
        <span className={`${styles.kpiContext} mono`}>of {k.deals_closed_this_month} closed</span>
      </div>
      <div className={`panel ${styles.kpi}`}>
        <span className="label">Overdue follow-ups</span>
        <span
          className={`${styles.kpiValue} ${k.overdue_follow_ups > 0 ? "alert-text" : ""}`}
          data-testid="kpi-overdue"
        >
          {k.overdue_follow_ups}
        </span>
        <span className={styles.kpiContext}>{k.follow_ups_due_this_week} due this week</span>
      </div>
    </section>
  );
}
