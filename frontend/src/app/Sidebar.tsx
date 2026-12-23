import { Building, DollarSign, LayoutDashboard, SquareKanban, User } from "lucide-react";
import { NavLink } from "react-router";
import styles from "./Layout.module.css";
import { SignOutButton } from "./SignOutButton";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/pipeline", label: "Pipeline", icon: SquareKanban, end: false },
  { to: "/deals", label: "Deals", icon: DollarSign, end: false },
  { to: "/contacts", label: "Contacts", icon: User, end: false },
  { to: "/organizations", label: "Organizations", icon: Building, end: false },
];

export function Sidebar() {
  return (
    <aside className={styles.sidebar}>
      <NavLink to="/" className={styles.brand} aria-label="Accountable, go to the dashboard">
        <span className={styles.mark} aria-hidden="true" />
        Accountable
      </NavLink>
      <nav className={styles.nav} aria-label="Main">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ""}`}
          >
            <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className={styles.foot}>
        <ThemeToggle />
        <SignOutButton />
      </div>
    </aside>
  );
}
