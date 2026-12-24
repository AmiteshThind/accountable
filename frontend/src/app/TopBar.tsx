import { Assistant } from "../features/assistant/Assistant";
import styles from "./Layout.module.css";

export function TopBar() {
  return (
    <header className={styles.topBar}>
      <Assistant />
    </header>
  );
}
