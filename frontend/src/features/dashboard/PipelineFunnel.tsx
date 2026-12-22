import { Link } from "react-router";
import { stageColor } from "../../domain/stages";
import type { FunnelStage } from "../../shared/api/types";
import { formatMoney } from "../../shared/lib/format";
import styles from "./dashboard.module.css";

/** H4: one bar per open stage. The solid part is expected revenue; clicking opens the pipeline. */
export function PipelineFunnel({ funnel }: { funnel: FunnelStage[] }) {
  const longest = Math.max(funnel[0]?.value ?? 0, ...funnel.map((s) => s.value), 1);
  const value = funnel.reduce((sum, s) => sum + s.value, 0);
  const expected = funnel.reduce((sum, s) => sum + s.expected, 0);
  return (
    <section className="panel" aria-labelledby="funnel-title">
      <h2 id="funnel-title">Pipeline</h2>
      <p className={styles.hint} style={{ marginBottom: 12 }}>
        Open deals by stage · solid part is expected revenue
      </p>
      {funnel.map((s) => (
        <Link key={s.stage} to="/pipeline" className={styles.funnelRow} data-testid={`funnel-${s.stage}`}>
          <span className={styles.funnelName}>
            <span className="dot" style={{ background: stageColor(s.stage) }} aria-hidden="true" />
            {s.label}
            <span className="mono">{s.count}</span>
          </span>
          <span className={styles.track} aria-hidden="true">
            <span
              className={styles.fill}
              style={{
                width: `${(s.value / longest) * 100}%`,
                background: stageColor(s.stage),
                opacity: 0.35,
              }}
            />
            <span
              className={styles.fill}
              style={{ width: `${(s.expected / longest) * 100}%`, background: stageColor(s.stage) }}
            />
          </span>
          <span className={styles.funnelValue}>
            <b>{formatMoney(s.value)}</b>
            <span>{formatMoney(s.expected)} exp.</span>
          </span>
        </Link>
      ))}
      <div className={styles.funnelTotal}>
        <span className="label">Open total</span>
        <span>
          <b>{formatMoney(value)}</b> · {formatMoney(expected)} expected
        </span>
      </div>
    </section>
  );
}
