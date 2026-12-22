import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import { stageColor } from "../../domain/stages";
import type { Deal } from "../../shared/api/types";
import { formatMoney, formatPercent, formatCompactDate } from "../../shared/lib/format";
import { LateBadge } from "../../shared/ui/Badge";
import styles from "./pipeline.module.css";

/** After a drop, the browser may still send a click; this stops it opening the deal. */
let suppressClicksUntil = 0;
export function suppressCardClicks(): void {
  suppressClicksUntil = Date.now() + 300;
}

export function CardBody({ deal }: { deal: Deal }) {
  return (
    <>
      <div className={styles.cardTop}>
        <span className={styles.cardName}>{deal.name}</span>
        {deal.late && <LateBadge />}
      </div>
      <span className={styles.cardOrg}>{deal.organization_name}</span>
      <span className={styles.cardValue}>{formatMoney(deal.value)}</span>
      <div className={styles.bar} aria-hidden="true">
        <span style={{ width: `${deal.probability}%`, background: stageColor(deal.stage) }} />
      </div>
      <div className={styles.cardFoot}>
        <span className={styles.footFigures}>
          {formatPercent(deal.probability)} · {formatMoney(deal.expected)} exp.
        </span>
        {deal.close_date && (
          <span className={deal.late ? styles.lateDate : styles.date}>
            {formatCompactDate(deal.close_date)}
          </span>
        )}
      </div>
    </>
  );
}

/**
 * A draggable deal card (B7, B8, B10). Click or press Enter to open the deal. Press Space to pick
 * it up, the arrow keys to move it, and Space again to drop it.
 */
export function DealCard({ deal }: { deal: Deal }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
  });
  const style = { transform: CSS.Translate.toString(transform), transition };
  const open = () => navigate(`/deals/${deal.id}`);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    listeners?.onKeyDown?.(event);
    if (event.key === "Enter" && !isDragging && !event.defaultPrevented) open();
  };

  return (
    <li>
      <div
        ref={setNodeRef}
        style={style}
        className={`${styles.card} ${isDragging ? styles.placeholder : ""}`}
        data-testid="deal-card"
        data-deal-id={deal.id}
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        aria-roledescription="draggable deal"
        onKeyDown={onKeyDown}
        onClick={() => {
          if (Date.now() > suppressClicksUntil) open();
        }}
      >
        <CardBody deal={deal} />
      </div>
    </li>
  );
}

/** The card that follows the pointer while dragging: tilted, with a stronger shadow. */
export function DealCardOverlay({ deal }: { deal: Deal }) {
  return (
    <div className={`${styles.card} ${styles.lifted}`}>
      <CardBody deal={deal} />
    </div>
  );
}
