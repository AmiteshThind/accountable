import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { queryKeys } from "../../shared/api/queryKeys";
import { formatMoney } from "../../shared/lib/format";
import { Button } from "../../shared/ui/Button";
import { ConfirmDeleteDialog } from "../../shared/ui/ConfirmDeleteDialog";
import { QueryState } from "../../shared/ui/Loading";
import styles from "../../shared/ui/RecordPage.module.css";
import { SafeLink } from "../../shared/ui/SafeLink";
import { useToast } from "../../shared/ui/Toast";
import { ContactForm } from "../contacts/ContactForm";
import { ContactList } from "../contacts/ContactList";
import { DealForm } from "../deals/DealForm";
import { DealList } from "../deals/DealList";
import { organizationImpact, useDeleteOrganization, useOrganization } from "./api";
import { OrganizationForm } from "./OrganizationForm";

/** P1: an organization's details, contacts and deals. */
export function OrganizationPage() {
  const id = Number(useParams().id);
  const organization = useOrganization(id);
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteOrganization();
  const [dialog, setDialog] = useState<"edit" | "delete" | "contact" | "deal" | null>(null);
  const close = () => setDialog(null);

  const org = organization.data;
  if (!org) return <QueryState error={organization.error} what="organization" />;

  return (
    <>
      <Link to="/organizations" className={styles.back}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to Organizations
      </Link>
      <section className={`panel ${styles.header}`} aria-labelledby="record-title">
        <div className={styles.titleRow}>
          <div>
            <h1 id="record-title">{org.name}</h1>
            {org.industry && <p className={styles.kicker}>{org.industry}</p>}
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
            <dt>Website</dt>
            <dd>{org.website ? <SafeLink href={org.website} /> : <span className="muted">None</span>}</dd>
          </div>
          <div className={styles.fact}>
            <dt>Contacts</dt>
            <dd className={styles.factValue}>{org.contact_count}</dd>
          </div>
          <div className={styles.fact}>
            <dt>Open deals</dt>
            <dd className={styles.factValue}>{org.open_deal_count}</dd>
          </div>
          <div className={styles.fact}>
            <dt>Open value</dt>
            <dd className={styles.factValue}>{formatMoney(org.open_value)}</dd>
          </div>
        </dl>
      </section>

      <div className={styles.columns}>
        <div className={styles.stack}>
          <section className="panel" aria-labelledby="notes-title">
            <div className={styles.sectionHead}>
              <h2 id="notes-title">Notes</h2>
            </div>
            {org.notes ? (
              <p className={styles.notes}>{org.notes}</p>
            ) : (
              <p className={styles.emptyLine}>No notes yet.</p>
            )}
          </section>
          <section className="panel" aria-labelledby="contacts-title">
            <div className={styles.sectionHead}>
              <h2 id="contacts-title">
                Contacts<span className="count">{org.contacts.length}</span>
              </h2>
              <Button size="small" icon={<Plus aria-hidden="true" />} onClick={() => setDialog("contact")}>
                Add contact
              </Button>
            </div>
            <ContactList contacts={org.contacts} />
          </section>
        </div>
        <section className="panel" aria-labelledby="deals-title">
          <div className={styles.sectionHead}>
            <h2 id="deals-title">
              Deals<span className="count">{org.deals.length}</span>
            </h2>
            <Button size="small" icon={<Plus aria-hidden="true" />} onClick={() => setDialog("deal")}>
              Add deal
            </Button>
          </div>
          <DealList deals={org.deals} show="contact" />
        </section>
      </div>

      {dialog === "edit" && <OrganizationForm open organization={org} onClose={close} />}
      {dialog === "contact" && <ContactForm open onClose={close} defaults={{ organization_id: org.id }} />}
      {dialog === "deal" && <DealForm open onClose={close} defaults={{ organization_id: org.id }} />}
      <ConfirmDeleteDialog
        open={dialog === "delete"}
        name={org.name}
        impactKey={queryKeys.impact("organization", org.id)}
        loadImpact={() => organizationImpact(org.id)}
        onClose={close}
        onConfirm={async () => {
          await remove.mutateAsync({ id: org.id, then: () => navigate("/organizations") });
          toast("Organization deleted");
        }}
      />
    </>
  );
}
