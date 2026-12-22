import type { Activity } from "../../shared/api/types";
import { formatDateTime, formatRelative } from "../../shared/lib/format";
import { EmptyState } from "../../shared/ui/EmptyState";
import { ActivityIcon } from "../activities/ActivityIcon";
import { RecordLink } from "../activities/RecordLink";
import styles from "./dashboard.module.css";

/** H6: the 8 latest activities, including stage changes. */
export function RecentActivity({ activities }: { activities: Activity[] }) {
  return (
    <section className="panel" aria-labelledby="recent-title">
      <h2 id="recent-title">Recent activity</h2>
      <p className={styles.hint}>Latest across all deals and contacts</p>
      {activities.length === 0 ? (
        <EmptyState line="No activity yet." hint="Notes, calls, emails and stage changes will show here." />
      ) : (
        <ul className={styles.list} style={{ marginTop: 8 }} data-testid="recent-activity">
          {activities.map((a) => (
            <li key={a.id} className={styles.item}>
              <ActivityIcon type={a.type} />
              <div className={styles.itemMain}>
                <span className={styles.itemTitle}>{a.description}</span>
                <RecordLink record={a.record} className={styles.itemLink} />
              </div>
              <time
                className={styles.itemSide}
                style={{ fontFamily: "var(--sans)" }}
                dateTime={a.occurred_at}
                title={formatDateTime(a.occurred_at)}
              >
                {formatRelative(a.occurred_at)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
