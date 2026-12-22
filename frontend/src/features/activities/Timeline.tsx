import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { followUpState } from "../../domain/followups";
import { errorMessage } from "../../shared/api/client";
import type { Activity } from "../../shared/api/types";
import { formatDateTime, formatDueDate, todayIso } from "../../shared/lib/format";
import { IconButton } from "../../shared/ui/Button";
import { ConfirmDeleteDialog } from "../../shared/ui/ConfirmDeleteDialog";
import { EmptyState } from "../../shared/ui/EmptyState";
import { useToast } from "../../shared/ui/Toast";
import { ActivityForm } from "./ActivityForm";
import { ActivityIcon } from "./ActivityIcon";
import styles from "./activities.module.css";
import { useDeleteActivity, useUpdateActivity } from "./api";
import { RecordLink } from "./RecordLink";

interface TimelineProps {
  activities: Activity[];
  /** Show which record each entry came from (on a contact's timeline, for deal activities). */
  showRecordFor?: "deal";
}

/** A record's history, newest first (P4). */
export function Timeline({ activities, showRecordFor }: TimelineProps) {
  if (activities.length === 0) {
    return (
      <EmptyState line="Nothing logged yet." hint="Log a note, call or email above to start the history." />
    );
  }
  return (
    <ol className={styles.timeline} aria-label="Timeline">
      {activities.map((activity) => (
        <TimelineEntry
          key={activity.id}
          activity={activity}
          showRecord={showRecordFor === activity.record.kind}
        />
      ))}
    </ol>
  );
}

export function TimelineEntry({ activity, showRecord }: { activity: Activity; showRecord: boolean }) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const update = useUpdateActivity();
  const remove = useDeleteActivity();
  const toast = useToast();
  const system = activity.type === "stage_change";
  const today = todayIso();
  const state = followUpState(activity.follow_up_date, activity.done, today);

  const toggleDone = (done: boolean) => {
    update.mutate(
      { id: activity.id, done },
      {
        onSuccess: () => toast(done ? "Follow-up marked done" : "Follow-up marked not done"),
        onError: (e) => toast(errorMessage(e), "error"),
      },
    );
  };

  return (
    <li className={styles.entry} data-testid="timeline-entry">
      <ActivityIcon type={activity.type} />
      <div className={styles.entryBody}>
        <p className={styles.description}>{activity.description}</p>
        <p className={styles.meta}>
          <time dateTime={activity.occurred_at} className="mono">
            {formatDateTime(activity.occurred_at)}
          </time>
          {showRecord && (
            <>
              <span aria-hidden="true">·</span>
              <RecordLink record={activity.record} />
            </>
          )}
        </p>
        {activity.follow_up_date && (
          <label className={`${styles.followUp} ${state === "overdue" ? styles.overdue : ""}`}>
            <input
              type="checkbox"
              checked={activity.done}
              disabled={update.isPending}
              onChange={(event) => toggleDone(event.target.checked)}
            />
            <span className={activity.done ? styles.doneText : undefined}>
              Follow up <span className="mono">{formatDueDate(activity.follow_up_date)}</span>
              {state === "overdue" && " · overdue"}
            </span>
          </label>
        )}
      </div>
      {!system && (
        <div className={styles.entryActions}>
          <IconButton label="Edit activity" onClick={() => setEditing(true)}>
            <Pencil size={15} aria-hidden="true" />
          </IconButton>
          <IconButton label="Delete activity" danger onClick={() => setDeleting(true)}>
            <Trash2 size={15} aria-hidden="true" />
          </IconButton>
        </div>
      )}
      {editing && <ActivityForm activity={activity} open={editing} onClose={() => setEditing(false)} />}
      <ConfirmDeleteDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        name="this activity"
        onConfirm={async () => {
          await remove.mutateAsync({ id: activity.id });
          toast("Activity deleted");
        }}
      />
    </li>
  );
}
