import { Check, ChevronRight } from "lucide-react";
import { Fragment } from "react";
import { OPEN_STAGES, STAGE_LABELS, stageColor } from "../../domain/stages";
import type { Stage } from "../../shared/api/types";
import styles from "./StageStepper.module.css";

interface StageStepperProps {
  stage: Stage;
  onChange: (stage: Stage) => void;
  busy?: boolean;
}

/** New → Negotiation as steps, with Won and Lost as buttons on the right (P3). */
export function StageStepper({ stage, onChange, busy }: StageStepperProps) {
  const currentIndex = OPEN_STAGES.indexOf(stage);
  const closedClass = (s: Stage) =>
    s === stage ? (s === "won" ? styles.wonCurrent : styles.lostCurrent) : "";
  return (
    <nav className={styles.stepper} aria-label="Stage">
      <ol className={styles.steps}>
        {OPEN_STAGES.map((s, i) => {
          const current = s === stage;
          const done = currentIndex > i || stage === "won";
          return (
            <Fragment key={s}>
              {i > 0 && <ChevronRight size={14} className={styles.chevron} aria-hidden="true" />}
              <li>
                <button
                  type="button"
                  className={`${styles.step} ${current ? styles.current : ""} ${done ? styles.done : ""}`}
                  aria-current={current ? "step" : undefined}
                  disabled={busy || current}
                  onClick={() => onChange(s)}
                >
                  {done ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <span
                      className="dot"
                      style={{ background: current ? "var(--inverse-ink)" : stageColor(s) }}
                      aria-hidden="true"
                    />
                  )}
                  {STAGE_LABELS[s]}
                </button>
              </li>
            </Fragment>
          );
        })}
      </ol>
      <ul className={styles.closed}>
        {(["won", "lost"] as const).map((s) => (
          <li key={s}>
            <button
              type="button"
              className={`${styles.step} ${closedClass(s)}`}
              aria-current={s === stage ? "step" : undefined}
              disabled={busy || s === stage}
              onClick={() => onChange(s)}
            >
              <span
                className="dot"
                style={{ background: s === stage ? "currentColor" : stageColor(s) }}
                aria-hidden="true"
              />
              {s === stage ? STAGE_LABELS[s] : `Mark ${STAGE_LABELS[s].toLowerCase()}`}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
