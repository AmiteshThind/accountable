import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { totals } from "../../domain/deals";
import { isClosed, STAGE_LABELS, STAGE_PROBABILITY, stageColor } from "../../domain/stages";
import type { Deal, Stage } from "../../shared/api/types";
import { formatMoney } from "../../shared/lib/format";
import { isBoolean, readStored, writeStored } from "../../shared/lib/storage";
import { Button } from "../../shared/ui/Button";
import { DealCard } from "./DealCard";
import styles from "./pipeline.module.css";

/** B6: whether Won or Lost is collapsed, remembered in the browser. */
export function useCollapsed(stage: Stage): [boolean, (value: boolean) => void] {
  const key = `pipeline:collapsed:${stage}`;
  const [collapsed, setCollapsed] = useState(() => readStored(key, false, isBoolean));
  const set = useCallback(
    (value: boolean) => {
      setCollapsed(value);
      writeStored(key, value);
    },
    [key],
  );
  return [collapsed, set];
}

interface ColumnProps {
  stage: Stage;
  /** Every deal in this stage, for the header figures. */
  deals: Deal[];
  /** The cards shown, in order (narrowed by the filter, and moved while dragging). */
  visible: Deal[];
  filtered: boolean;
  collapsed?: boolean;
  onToggleCollapse?: (collapsed: boolean) => void;
  onAdd?: (stage: Stage) => void;
}

/** "3 of 14" while a filter is on (B9), otherwise "14". */
export function countText(shown: number, total: number, filtered: boolean): string {
  return filtered ? `${shown} of ${total}` : String(total);
}

export function Column({
  stage,
  deals,
  visible,
  filtered,
  collapsed = false,
  onToggleCollapse,
  onAdd,
}: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `column:${stage}` });
  const sum = totals(deals);
  const closed = isClosed(stage);
  const label = STAGE_LABELS[stage];
  const count = countText(visible.length, deals.length, filtered);

  if (collapsed) {
    return (
      <section
        ref={setNodeRef}
        className={`${styles.column} ${styles.collapsed} ${isOver ? styles.over : ""}`}
        aria-label={`${label}, collapsed, ${count} deals, ${formatMoney(sum.value)}`}
        data-testid={`column-${stage}`}
      >
        <button
          type="button"
          className={styles.collapseButton}
          style={{ marginLeft: 0 }}
          aria-label={`Expand ${label}`}
          onClick={() => onToggleCollapse?.(false)}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        <div className={styles.verticalLabel}>
          <span className="dot" style={{ background: stageColor(stage) }} aria-hidden="true" />
          {label}
          <span className="mono" data-testid="column-count">
            {count}
          </span>
          <span className="mono">{formatMoney(sum.value)}</span>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={setNodeRef}
      className={`${styles.column} ${closed ? styles.closedColumn : ""} ${isOver ? styles.over : ""}`}
      aria-labelledby={`column-title-${stage}`}
      data-testid={`column-${stage}`}
    >
      <header className={styles.head}>
        <div className={styles.headTop}>
          <span className="dot" style={{ background: stageColor(stage) }} aria-hidden="true" />
          <h2 id={`column-title-${stage}`} className={styles.stageName}>
            {label}
          </h2>
          <span
            className={styles.count}
            data-testid="column-count"
            aria-label={
              filtered ? `${visible.length} of ${deals.length} deals shown` : `${deals.length} deals`
            }
          >
            {count}
          </span>
          {closed ? (
            <button
              type="button"
              className={styles.collapseButton}
              aria-label={`Collapse ${label}`}
              onClick={() => onToggleCollapse?.(true)}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
          ) : (
            <span className={styles.usual} title="Usual probability of close">
              {STAGE_PROBABILITY[stage]}%
            </span>
          )}
        </div>
        <div className={styles.headTotals} data-testid="column-totals">
          {closed ? (
            <>
              {formatMoney(sum.value)} <span className={`muted ${styles.totalWord}`}>total</span>
            </>
          ) : (
            <>
              {formatMoney(sum.value)} <span className="muted">· {formatMoney(sum.expected)} exp.</span>
            </>
          )}
        </div>
        {!closed && (
          <div className={styles.stageBar} aria-hidden="true">
            <span style={{ width: `${STAGE_PROBABILITY[stage]}%`, background: stageColor(stage) }} />
          </div>
        )}
      </header>
      <SortableContext items={visible.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <ul className={styles.cards} aria-label={`${label} deals`}>
          {visible.map((deal) => (
            <DealCard key={deal.id} deal={deal} />
          ))}
          {visible.length === 0 && (
            <li className={styles.emptyColumn}>
              {filtered && deals.length > 0 ? "No matching deals" : "Drop a deal here"}
            </li>
          )}
        </ul>
      </SortableContext>
      {!closed && onAdd && (
        <Button
          variant="soft"
          icon={<Plus aria-hidden="true" />}
          onClick={() => onAdd(stage)}
          aria-label={`Add deal in ${label}`}
        >
          Add deal
        </Button>
      )}
    </section>
  );
}
