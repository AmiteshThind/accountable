// The same stage rules as the backend's domain (R1, R2), for showing figures straight away.
import type { Stage } from "../shared/api/types";

export const STAGES: readonly Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
export const OPEN_STAGES: readonly Stage[] = ["new", "qualified", "proposal", "negotiation"];
export const CLOSED_STAGES: readonly Stage[] = ["won", "lost"];

export const STAGE_LABELS: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const STAGE_PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 20,
  proposal: 40,
  negotiation: 70,
  won: 100,
  lost: 0,
};

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

export function isClosed(stage: Stage): boolean {
  return CLOSED_STAGES.includes(stage);
}

/** CSS colors for a stage (Decision 1). */
export function stageColor(stage: Stage): string {
  return `var(--stage-${stage})`;
}

export function stageTextColor(stage: Stage): string {
  return `var(--stage-${stage}-text)`;
}
