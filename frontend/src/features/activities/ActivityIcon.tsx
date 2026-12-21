import { ArrowRight, Mail, Phone, StickyNote } from "lucide-react";
import type { ActivityType } from "../../shared/api/types";

const LOOK: Record<ActivityType, { bg: string; fg: string; label: string }> = {
  note: { bg: "rgb(7 59 76 / 10%)", fg: "var(--ink)", label: "Note" },
  call: { bg: "rgb(17 138 178 / 16%)", fg: "var(--info-text)", label: "Call" },
  email: { bg: "rgb(255 193 69 / 22%)", fg: "var(--secondary-text)", label: "Email" },
  stage_change: { bg: "rgb(6 214 160 / 18%)", fg: "var(--primary-text)", label: "Stage change" },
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
