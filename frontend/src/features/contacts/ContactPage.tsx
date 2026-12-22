import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { queryKeys } from "../../shared/api/queryKeys";
import { StatusChip } from "../../shared/ui/Badge";
import { Button } from "../../shared/ui/Button";
import { ConfirmDeleteDialog } from "../../shared/ui/ConfirmDeleteDialog";
import { QueryState } from "../../shared/ui/Loading";
import styles from "../../shared/ui/RecordPage.module.css";
import { useToast } from "../../shared/ui/Toast";
import { useTimeline } from "../activities/api";
import { LogActivityForm } from "../activities/LogActivityForm";
import { Timeline } from "../activities/Timeline";
import { DealList } from "../deals/DealList";
import { contactImpact, useContact, useDeleteContact } from "./api";
import { ContactForm } from "./ContactForm";

/** P2: a contact's details, organization, deals and timeline. */
export function ContactPage() {
  const id = Number(useParams().id);
  const contact = useContact(id);
  const timeline = useTimeline("contact", id);
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteContact();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const close = () => setDialog(null);

  const person = contact.data;
  if (!person) return <QueryState error={contact.error} what="contact" />;

  return (
    <>
      <Link to="/contacts" className={styles.back}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to Contacts
      </Link>
      <section className={`panel ${styles.header}`} aria-labelledby="record-title">
        <div className={styles.titleRow}>
          <div>
            <h1 id="record-title">{person.name}</h1>
            <p className={styles.kicker}>
              <StatusChip status={person.status} />
              {person.job_title && <span>{person.job_title}</span>}
            </p>
          </div>
          <div className={styles.buttons}>
            <Button icon={<Pencil aria-hidden="true" />} onClick={() => setDialog("edit")}>
              Edit
            </Button>
            <Button icon={<Trash2 aria-hidden="true" />} onClick={() => setDialog("delete")}>
              Delete
            </Button>
          </div>
        </div>
        <dl className={styles.facts}>
          <div className={styles.fact}>
            <dt>Organization</dt>
            <dd>
              {person.organization ? (
                <Link to={`/organizations/${person.organization.id}`}>{person.organization.name}</Link>
              ) : (
                <span className="muted">None</span>
              )}
            </dd>
          </div>
          <div className={styles.fact}>
            <dt>Email</dt>
            <dd>{person.email ?? <span className="muted">None</span>}</dd>
          </div>
          <div className={styles.fact}>
            <dt>Phone</dt>
            <dd className="mono">{person.phone ?? <span className="muted">None</span>}</dd>
          </div>
          <div className={styles.fact}>
            <dt>Deals</dt>
            <dd className={styles.factValue}>{person.deals.length}</dd>
          </div>
        </dl>
      </section>

      <div className={styles.columns}>
        <section className="panel" aria-labelledby="deals-title">
          <div className={styles.sectionHead}>
            <h2 id="deals-title">
              Deals<span className="count">{person.deals.length}</span>
            </h2>
          </div>
          <DealList deals={person.deals} show="organization" />
        </section>
        <section className="panel" aria-labelledby="timeline-title">
          <div className={styles.sectionHead}>
            <h2 id="timeline-title">Timeline</h2>
          </div>
          <LogActivityForm target={{ contact_id: person.id }} />
          {timeline.data ? (
            <Timeline activities={timeline.data} showRecordFor="deal" />
          ) : (
            <QueryState error={timeline.error} what="timeline" />
          )}
        </section>
      </div>

      {dialog === "edit" && <ContactForm open contact={person} onClose={close} />}
      <ConfirmDeleteDialog
        open={dialog === "delete"}
        name={person.name}
        impactKey={queryKeys.impact("contact", person.id)}
        loadImpact={() => contactImpact(person.id)}
        onClose={close}
        onConfirm={async () => {
          await remove.mutateAsync({ id: person.id, then: () => navigate("/contacts") });
          toast("Contact deleted");
        }}
      />
    </>
  );
}
