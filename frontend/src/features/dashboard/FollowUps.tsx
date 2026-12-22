import { errorMessage } from "../../shared/api/client";
import type { Activity } from "../../shared/api/types";
import { formatDueDate } from "../../shared/lib/format";
import { EmptyState } from "../../shared/ui/EmptyState";
import { useToast } from "../../shared/ui/Toast";
import { RecordLink } from "../activities/RecordLink";
import { useUpdateActivity } from "../activities/api";
import styles from "./dashboard.module.css";

function FollowUpItem({ activity, overdue }: { activity: Activity; overdue: boolean }) {
  const update = useUpdateActivity();
  const toast = useToast();
  const id = `follow-up-${activity.id}`;
  return (
    <li className={styles.item} data-testid="follow-up">
      <input
        id={id}
        type="checkbox"
        className={styles.check}
        aria-label={`Mark done: ${activity.description}`}
        disabled={update.isPending}
        onChange={() =>
          update.mutate(
            { id: activity.id, done: true },
            {
              onSuccess: () => toast("Follow-up marked done"),
              onError: (e) => toast(errorMessage(e), "error"),
            },
          )
        }
      />
      <div className={styles.itemMain}>
        <span className={styles.itemTitle}>{activity.description}</span>
        <RecordLink record={activity.record} className={styles.itemLink} />
      </div>
      <span className={`${styles.itemSide} ${overdue ? styles.overdueDate : ""}`}>
        {overdue && <span className="dot" style={{ background: "var(--alert)" }} aria-hidden="true" />}
        {activity.follow_up_date && formatDueDate(activity.follow_up_date)}
      </span>
    </li>
  );
}

/** H5: overdue follow-ups first, then the next 14 days. */
export function FollowUps({ overdue, upcoming }: { overdue: Activity[]; upcoming: Activity[] }) {
  return (
    <section className="panel" aria-labelledby="follow-ups-title">
      <h2 id="follow-ups-title">Follow-ups</h2>
      <p className={styles.hint}>Overdue and due in the next 14 days</p>
      {overdue.length === 0 && upcoming.length === 0 ? (
        <EmptyState
          line="Nothing to follow up."
          hint="Add a follow-up date when you log an activity on a contact or deal."
        />
      ) : (
        <>
          {overdue.length > 0 && (
            <>
              <h3 className={`label ${styles.groupLabel}`} style={{ color: "var(--alert-text)" }}>
                Overdue · {overdue.length}
              </h3>
              <ul className={styles.list} aria-label="Overdue follow-ups" data-testid="overdue-list">
                {overdue.map((a) => (
                  <FollowUpItem key={a.id} activity={a} overdue />
                ))}
              </ul>
            </>
          )}
          {upcoming.length > 0 && (
            <>
              <h3 className={`label ${styles.groupLabel}`}>Upcoming</h3>
              <ul className={styles.list} aria-label="Upcoming follow-ups" data-testid="upcoming-list">
                {upcoming.map((a) => (
                  <FollowUpItem key={a.id} activity={a} overdue={false} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
