import { Outlet, ScrollRestoration } from "react-router";
import styles from "./Layout.module.css";
import { useSearchShortcut } from "./shortcuts";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

export function Layout() {
  useSearchShortcut();
  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skip}>
        Skip to content
      </a>
      <Sidebar />
      <div className={styles.page}>
        <TopBar />
        <main id="main" className={styles.main}>
          <div className={styles.content}>
            <Outlet />
          </div>
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
