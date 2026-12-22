import { Link } from "react-router";
import type { Contact } from "../../shared/api/types";
import { StatusChip } from "../../shared/ui/Badge";
import styles from "../../shared/ui/RecordPage.module.css";

export function ContactList({ contacts }: { contacts: Contact[] }) {
  if (contacts.length === 0) return <p className={styles.emptyLine}>No contacts yet.</p>;
  return (
    <ul className={styles.list}>
      {contacts.map((contact) => (
        <li key={contact.id} className={styles.listItem}>
          <div className={styles.listMain}>
            <Link to={`/contacts/${contact.id}`}>{contact.name}</Link>
            <span className={styles.listSub}>
              {[contact.job_title, contact.email].filter(Boolean).join(" · ") || "No details"}
            </span>
          </div>
          <div className={styles.listSide}>
            <StatusChip status={contact.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}
