import type { BoardFigures as Figures } from "../../domain/deals";
import { formatMoney, plural } from "../../shared/lib/format";
import styles from "./pipeline.module.css";

/** B3: four figures over all deals, whatever the filter. */
export function BoardFigures({ figures }: { figures: Figures }) {
  return (
    <section className={styles.figures} aria-label="Pipeline figures">
      <div className={`panel ${styles.figure}`}>
        <span className="label">Open value</span>
        <span className={styles.figureValue} data-testid="figure-open-value">
          {formatMoney(figures.open.value)}
        </span>
        <span className={`${styles.figureSub} mono`}>{plural(figures.open.count, "deal")}</span>
      </div>
      <div className={`panel ${styles.figure}`}>
        <span className="label">Expected revenue</span>
        <span className={styles.figureValue} data-testid="figure-expected">
          {formatMoney(figures.open.expected)}
        </span>
        <span className={styles.figureSub}>value × probability</span>
      </div>
      <div className={`panel ${styles.figure}`}>
        <span className="label">Closing this month</span>
        <span className={styles.figureValue} data-testid="figure-closing">
          {formatMoney(figures.closingThisMonth.value)}
        </span>
        <span className={`${styles.figureSub} mono`}>{plural(figures.closingThisMonth.count, "deal")}</span>
      </div>
      <div className={`panel ${styles.figure}`}>
        <span className="label">Late</span>
        <span
          className={`${styles.figureValue} ${figures.late > 0 ? "alert-text" : ""}`}
          data-testid="figure-late"
        >
          {figures.late}
        </span>
        <span className={styles.figureSub}>past their close date</span>
      </div>
    </section>
  );
}
