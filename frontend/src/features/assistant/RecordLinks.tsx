import { Building, DollarSign, User } from "lucide-react";
import { Link } from "react-router";
import styles from "./assistant.module.css";
import type { RecordKind, RecordRef } from "./types";

const KINDS: Record<RecordKind, { path: string; icon: typeof User }> = {
  organization: { path: "/organizations", icon: Building },
  contact: { path: "/contacts", icon: User },
  deal: { path: "/deals", icon: DollarSign },
};

export function RecordLinks({ records }: { records: RecordRef[] }) {
  if (records.length === 0) return null;
  return (
    <ul className={styles.links}>
      {records.map(({ kind, id, name }) => {
        const { path, icon: Icon } = KINDS[kind];
        return (
          <li key={`${kind}-${id}`}>
            <Link to={`${path}/${id}`}>
              <Icon size={14} aria-hidden="true" />
              {name}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
