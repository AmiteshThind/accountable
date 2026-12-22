import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useEffect, useMemo, useRef, useState } from "react";
import { columns as toColumns, matchesFilter } from "../../domain/deals";
import { STAGE_LABELS, STAGES } from "../../domain/stages";
import type { Deal, Stage } from "../../shared/api/types";
import { Column, useCollapsed } from "./Column";
import { DealCardOverlay, suppressCardClicks } from "./DealCard";
import styles from "./pipeline.module.css";
import { useMoveDeal } from "./useMoveDeal";

type Layout = Record<Stage, number[]>;

const COLUMN_PREFIX = "column:";

function isColumnId(id: UniqueIdentifier): boolean {
  return typeof id === "string" && id.startsWith(COLUMN_PREFIX);
}

interface BoardProps {
  deals: Deal[];
  filter: string;
  onAdd: (stage: Stage) => void;
}

/** B1, B2, B8: six columns; drag cards between and within them, with the mouse or the keyboard. */
export function Board({ deals, filter, onAdd }: BoardProps) {
  const byId = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);
  const byStage = useMemo(() => toColumns(deals), [deals]);
  const filtered = filter.trim() !== "";
  const base = useMemo(
    () =>
      Object.fromEntries(
        STAGES.map((s) => [s, byStage[s].filter((d) => matchesFilter(d, filter)).map((d) => d.id)]),
      ) as Layout,
    [byStage, filter],
  );
  const [dragLayout, setDragLayout] = useState<Layout | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [wonCollapsed, setWonCollapsed] = useCollapsed("won");
  const [lostCollapsed, setLostCollapsed] = useCollapsed("lost");
  const collapsed: Partial<Record<Stage, boolean>> = { won: wonCollapsed, lost: lostCollapsed };
  const { move } = useMoveDeal();
  const layout = dragLayout ?? base;
  const layoutRef = useRef(layout);
  useEffect(() => {
    layoutRef.current = layout;
  });

  // Left and Right jump to the next column at the same height; Up and Down move within a column.
  const coordinateGetter: KeyboardCoordinateGetter = (event, args) => {
    const step = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
    if (step === 0) return sortableKeyboardCoordinates(event, args);
    event.preventDefault();
    const { active, collisionRect, droppableRects } = args.context;
    if (!active || !collisionRect) return undefined;
    const current = STAGES.find((s) => layoutRef.current[s].includes(Number(active.id)));
    const next = current ? STAGES[STAGES.indexOf(current) + step] : undefined;
    const rect = next ? droppableRects.get(`${COLUMN_PREFIX}${next}`) : undefined;
    if (!rect) return undefined;
    return {
      x: rect.left + Math.max(0, (rect.width - collisionRect.width) / 2),
      y: Math.min(Math.max(collisionRect.top, rect.top + 80), rect.bottom - collisionRect.height),
    };
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );

  const containerOf = (id: UniqueIdentifier, current: Layout): Stage | undefined => {
    if (isColumnId(id)) return String(id).slice(COLUMN_PREFIX.length) as Stage;
    return STAGES.find((s) => current[s].includes(Number(id)));
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(Number(active.id));
    setDragLayout(base);
  };

  // While dragging over another column, move the card into it so the placeholder shows there.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    setDragLayout((current) => {
      const now = current ?? base;
      const from = containerOf(active.id, now);
      const to = containerOf(over.id, now);
      if (!from || !to || from === to) return now;
      const id = Number(active.id);
      const target = now[to].filter((x) => x !== id);
      let index: number;
      if (isColumnId(over.id)) {
        index = collapsed[to] ? 0 : target.length;
      } else {
        const overIndex = target.indexOf(Number(over.id));
        const below =
          over.rect && active.rect.current.translated
            ? active.rect.current.translated.top > over.rect.top + over.rect.height / 2
            : false;
        index = overIndex < 0 ? target.length : overIndex + (below ? 1 : 0);
      }
      target.splice(index, 0, id);
      return { ...now, [from]: now[from].filter((x) => x !== id), [to]: target };
    });
  };

  const reset = () => {
    setDragLayout(null);
    setActiveId(null);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    suppressCardClicks();
    const current = dragLayout ?? base;
    const id = Number(active.id);
    const deal = byId.get(id);
    if (!over || !deal) return reset();
    const stage = containerOf(over.id, current);
    if (!stage) return reset();
    let list = current[stage];
    if (!isColumnId(over.id)) {
      const from = list.indexOf(id);
      const to = list.indexOf(Number(over.id));
      if (from >= 0 && to >= 0 && from !== to) list = arrayMove(list, from, to);
    }
    if (!list.includes(id)) list = [id, ...list];
    const index = list.indexOf(id);
    const beforeId = list[index - 1];
    const afterId = list[index + 1];

    const original = base[deal.stage];
    const originalIndex = original.indexOf(id);
    const unchanged =
      stage === deal.stage &&
      original[originalIndex - 1] === beforeId &&
      original[originalIndex + 1] === afterId;
    reset();
    if (!unchanged) move({ dealId: id, stage, beforeId, afterId });
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Picked up ${byId.get(Number(active.id))?.name ?? "deal"}. Use the arrow keys to move it, Space to drop it, Escape to cancel.`,
    onDragOver: ({ active, over }) => {
      if (!over) return `${byId.get(Number(active.id))?.name ?? "Deal"} is no longer over a column.`;
      const stage = containerOf(over.id, layout);
      return stage
        ? `${byId.get(Number(active.id))?.name ?? "Deal"} is over ${STAGE_LABELS[stage]}.`
        : undefined;
    },
    onDragEnd: ({ active, over }) => {
      const stage = over ? containerOf(over.id, layout) : undefined;
      return stage
        ? `${byId.get(Number(active.id))?.name ?? "Deal"} dropped in ${STAGE_LABELS[stage]}.`
        : "Move cancelled.";
    },
    onDragCancel: ({ active }) =>
      `Move cancelled. ${byId.get(Number(active.id))?.name ?? "The deal"} went back where it was.`,
  };

  const active = activeId !== null ? byId.get(activeId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={reset}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Press Enter to open this deal. To move it, press Space to pick it up, use the arrow keys to move it between and within columns, then press Space again to drop it, or Escape to cancel.",
        },
      }}
    >
      <div className={styles.board} data-testid="board">
        {STAGES.map((stage) => (
          <Column
            key={stage}
            stage={stage}
            deals={byStage[stage]}
            visible={layout[stage].map((id) => byId.get(id)).filter((d): d is Deal => d !== undefined)}
            filtered={filtered}
            collapsed={collapsed[stage] ?? false}
            onToggleCollapse={
              stage === "won" ? setWonCollapsed : stage === "lost" ? setLostCollapsed : undefined
            }
            onAdd={onAdd}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 160, easing: "ease" }}>
        {active ? <DealCardOverlay deal={active} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
