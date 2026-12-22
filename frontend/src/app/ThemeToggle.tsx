import { Moon, Sun } from "lucide-react";
import { useTheme } from "../shared/lib/theme";
import styles from "./ThemeToggle.module.css";

/** The "Dark mode" switch at the foot of the sidebar (Decision 13). */
export function ThemeToggle() {
  const [theme, setTheme] = useTheme();
  const dark = theme === "dark";
  const Icon = dark ? Moon : Sun;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      className={styles.toggle}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <Icon size={18} strokeWidth={1.8} aria-hidden="true" data-icon={dark ? "moon" : "sun"} />
      <span className={styles.label}>Dark mode</span>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.knob} />
      </span>
    </button>
  );
}
