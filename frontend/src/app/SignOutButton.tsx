import { LogOut } from "lucide-react";
import { signOut } from "../shared/api/session";
import styles from "./ThemeToggle.module.css";

/** At the foot of the sidebar until the user menu takes over (U3). */
export function SignOutButton() {
  return (
    <button type="button" className={styles.toggle} onClick={() => void signOut()}>
      <LogOut size={18} strokeWidth={1.8} aria-hidden="true" />
      <span className={styles.label}>Sign out</span>
    </button>
  );
}
