import type { ReactNode } from "react";
import type { ContactStatus, Stage } from "../api/types";
import { STAGE_LABELS, stageColor } from "../../domain/stages";
import styles from "./Badge.module.css";

export type Tone = "alert" | "info" | "primary" | "secondary" | "tertiary" | "midnight" | "neutral";

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}

export function LateBadge() {
  return <Badge tone="alert">Late</Badge>;
}

const STAGE_TONES: Record<Stage, Tone> = {
  new: "info",
  qualified: "secondary",
  proposal: "tertiary",
  negotiation: "midnight",
  won: "primary",
  lost: "neutral",
};

export function StageChip({ stage }: { stage: Stage }) {
  return (
    <Badge tone={STAGE_TONES[stage]}>
      <span className="dot" style={{ background: stageColor(stage) }} aria-hidden="true" />
      {STAGE_LABELS[stage]}
    </Badge>
  );
}

const STATUS_TONES: Record<ContactStatus, Tone> = {
  lead: "info",
  qualified: "secondary",
  customer: "primary",
};
export const STATUS_LABELS: Record<ContactStatus, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export function StatusChip({ status }: { status: ContactStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Badge>;
}
