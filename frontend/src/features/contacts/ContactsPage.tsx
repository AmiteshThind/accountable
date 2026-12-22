import { createColumnHelper } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Contact, ContactStatus } from "../../shared/api/types";
import { StatusChip } from "../../shared/ui/Badge";
import { Button } from "../../shared/ui/Button";
import { ConfirmDeleteDialog } from "../../shared/ui/ConfirmDeleteDialog";
import { DataTable, tableStyles } from "../../shared/ui/DataTable";
import { QueryState } from "../../shared/ui/Loading";
import { PageHeader, Toolbar } from "../../shared/ui/PageHeader";
import { SearchBox } from "../../shared/ui/SearchBox";
import { SegmentedControl } from "../../shared/ui/SegmentedControl";
import { useToast } from "../../shared/ui/Toast";
import { contactImpact, useContacts, useDeleteContact } from "./api";
import { ContactForm } from "./ContactForm";

const column = createColumnHelper<Contact>();
type StatusFilter = "all" | ContactStatus;

export function statusCounts(contacts: Contact[]): Record<StatusFilter, number> {
  const counts: Record<StatusFilter, number> = { all: contacts.length, lead: 0, qualified: 0, customer: 0 };
  for (const contact of contacts) counts[contact.status] += 1;
  return counts;
}

export function ContactsPage() {
  const contacts = useContacts();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const remove = useDeleteContact();
  const toast = useToast();

  const columns = useMemo(
    () => [
      column.accessor("name", {
        header: "Name",
        cell: (info) => (
          <Link
            to={`/contacts/${info.row.original.id}`}
            className={tableStyles.primaryLink}
            onClick={(e) => e.stopPropagation()}
          >
            {info.getValue()}
          </Link>
        ),
      }),
      column.accessor((c) => c.organization_name ?? "", { id: "organization", header: "Organization" }),
      column.accessor((c) => c.job_title ?? "", {
        id: "job_title",
        header: "Job title",
        meta: { optional: true },
      }),
      column.accessor((c) => c.email ?? "", { id: "email", header: "Email" }),
      column.accessor((c) => c.phone ?? "", {
        id: "phone",
        header: "Phone",
        meta: { optional: true },
        cell: (info) => <span className="mono">{info.getValue()}</span>,
      }),
      column.accessor("status", {
        header: "Status",
        cell: (info) => <StatusChip status={info.getValue()} />,
      }),
    ],
    [],
  );

  const all = useMemo(() => contacts.data ?? [], [contacts.data]);
  const counts = statusCounts(all);
  const visible = useMemo(
    () => (status === "all" ? all : all.filter((c) => c.status === status)),
    [all, status],
  );

  const add = (
    <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setAdding(true)}>
      Add contact
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Contacts"
        subtitle="Everyone you deal with, from leads to customers."
        actions={add}
      />
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} placeholder="Search contacts" />
        <SegmentedControl
          label="Filter by status"
          value={status}
          onChange={setStatus}
          onPanel
          options={[
            { value: "all", label: "All", count: counts.all },
            { value: "lead", label: "Lead", count: counts.lead },
            { value: "qualified", label: "Qualified", count: counts.qualified },
            { value: "customer", label: "Customer", count: counts.customer },
          ]}
        />
      </Toolbar>
      {contacts.data ? (
        <DataTable
          key={status}
          data={visible}
          columns={columns}
          search={search}
          noun={status === "all" ? ["contact", "contacts"] : [status, `${status}s`]}
          onOpen={(c) => navigate(`/contacts/${c.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          rowName={(c) => c.name}
          addAction={add}
        />
      ) : (
        <QueryState error={contacts.error} what="contacts" />
      )}
      {adding && <ContactForm open onClose={() => setAdding(false)} />}
      {editing && <ContactForm open contact={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDeleteDialog
          open
          name={deleting.name}
          impactKey={queryKeys.impact("contact", deleting.id)}
          loadImpact={() => contactImpact(deleting.id)}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await remove.mutateAsync({ id: deleting.id });
            toast("Contact deleted");
          }}
        />
      )}
    </>
  );
}
