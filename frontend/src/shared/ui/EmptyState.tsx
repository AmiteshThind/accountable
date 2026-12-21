import type { ReactNode } from "react";
import styles from "./EmptyState.module.css";

export function EmptyState({ line, hint, action }: { line: string; hint?: string; action?: ReactNode }) {
  return (
    <div className={styles.empty} role="status">
      <p className={styles.line}>{line}</p>
      {hint && <p className={styles.hint}>{hint}</p>}
      {action}
    </div>
  );
}
