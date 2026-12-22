import { ArrowRight, Mail, Phone, StickyNote } from "lucide-react";
import type { ActivityType } from "../../shared/api/types";

const LOOK: Record<ActivityType, { bg: string; fg: string; label: string }> = {
  note: { bg: "var(--ink-tint)", fg: "var(--ink)", label: "Note" },
  call: { bg: "var(--info-tint)", fg: "var(--info-text)", label: "Call" },
  email: { bg: "var(--secondary-tint)", fg: "var(--secondary-text)", label: "Email" },
  stage_change: { bg: "var(--primary-tint)", fg: "var(--primary-text)", label: "Stage change" },
};

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  stage_change: "Stage change",
};

/** A round icon for an activity's type: note Midnight, call Cerulean, email Marigold, stage change Sea Green. */
export function ActivityIcon({ type }: { type: ActivityType }) {
  const look = LOOK[type];
  const Icon = type === "call" ? Phone : type === "email" ? Mail : type === "note" ? StickyNote : ArrowRight;
  return (
    <span
      role="img"
      aria-label={look.label}
      style={{
        width: 30,
        height: 30,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        flex: "none",
        background: look.bg,
        color: look.fg,
      }}
    >
      <Icon size={15} strokeWidth={2} aria-hidden="true" />
    </span>
  );
}
