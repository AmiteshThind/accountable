import { STAGE_LABELS } from "../../domain/stages";
import type { ContactStatus, Stage } from "../../shared/api/types";
import { formatDate, formatDateTime, formatMoney, formatPercent } from "../../shared/lib/format";
import { STATUS_LABELS } from "../../shared/ui/Badge";
import { Button } from "../../shared/ui/Button";
import styles from "./assistant.module.css";
import { RecordLinks } from "./RecordLinks";
import type { CardField, ChangeItem } from "./types";

const IN_MONO: CardField["kind"][] = ["money", "percent", "date", "time"];

function show(kind: CardField["kind"], value: CardField["after"]): string {
  if (value === null) return kind === "time" ? "Now" : "Empty";
  if (kind === "money") return formatMoney(Number(value));
  if (kind === "percent") return formatPercent(Number(value));
  if (kind === "date") return formatDate(String(value));
  if (kind === "time") return formatDateTime(String(value));
  if (kind === "stage") return STAGE_LABELS[value as Stage];
  if (kind === "status") return STATUS_LABELS[value as ContactStatus];
  if (kind === "yes_no") return value ? "Yes" : "No";
  const text = String(value);
  return kind === "activity" ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function FieldRow({ field, isNew }: { field: CardField; isNew: boolean }) {
  const font = IN_MONO.includes(field.kind) ? "mono" : "";
  return (
    <div className={styles.field}>
      <dt>{field.label}</dt>
      <dd className={font}>
        {!isNew && (
          <>
            <span className="visually-hidden">From </span>
            <span className={styles.before}>{show(field.kind, field.before)}</span>
            <span aria-hidden="true"> → </span>
            <span className="visually-hidden"> to </span>
          </>
        )}
        {show(field.kind, field.after)}
      </dd>
    </div>
  );
}

interface ChangeCardProps {
  item: ChangeItem;
  onConfirm: () => void;
  onCancel: () => void;
}

/** What a change would do. Nothing is saved until Confirm is pressed (C10, C11). */
export function ChangeCard({ item, onConfirm, onCancel }: ChangeCardProps) {
  const { change, state, notice, saved } = item;
  const titleId = `change-${item.id}`;
  return (
    <div className={styles.card} role="group" aria-labelledby={titleId}>
      <h3 id={titleId}>{change.title}</h3>
      {change.about && <p className={styles.about}>{change.about}</p>}
      <dl className={styles.fields}>
        {change.fields.map((field) => (
          <FieldRow key={field.label} field={field} isNew={change.request.method === "POST"} />
        ))}
      </dl>
      {notice && <p className={styles.problem}>{notice}</p>}
      {(state === "waiting" || state === "saving") && (
        <div className={styles.actions}>
          <Button size="small" onClick={onCancel} disabled={state === "saving"}>
            Cancel
          </Button>
          <Button size="small" variant="primary" onClick={onConfirm} loading={state === "saving"}>
            Confirm
          </Button>
        </div>
      )}
      {state === "cancelled" && <p className="muted">Cancelled</p>}
      {state === "saved" && (
        <div className={styles.saved}>
          <p>Saved</p>
          {saved && <RecordLinks records={[saved]} />}
        </div>
      )}
    </div>
  );
}
