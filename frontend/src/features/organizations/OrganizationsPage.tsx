import { createColumnHelper } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Organization } from "../../shared/api/types";
import { queryKeys } from "../../shared/api/queryKeys";
import { formatMoney } from "../../shared/lib/format";
import { Button } from "../../shared/ui/Button";
import { ConfirmDeleteDialog } from "../../shared/ui/ConfirmDeleteDialog";
import { DataTable, tableStyles } from "../../shared/ui/DataTable";
import { QueryState } from "../../shared/ui/Loading";
import { PageHeader, Toolbar } from "../../shared/ui/PageHeader";
import { displayUrl, SafeLink } from "../../shared/ui/SafeLink";
import { SearchBox } from "../../shared/ui/SearchBox";
import { useToast } from "../../shared/ui/Toast";
import { organizationImpact, useDeleteOrganization, useOrganizations } from "./api";
import { OrganizationForm } from "./OrganizationForm";

const column = createColumnHelper<Organization>();

export function OrganizationsPage() {
  const organizations = useOrganizations();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);
  const remove = useDeleteOrganization();
  const toast = useToast();

  const columns = useMemo(
    () => [
      column.accessor("name", {
        header: "Name",
        cell: (info) => (
          <Link
            to={`/organizations/${info.row.original.id}`}
            className={tableStyles.primaryLink}
            onClick={(e) => e.stopPropagation()}
          >
            {info.getValue()}
          </Link>
        ),
      }),
      column.accessor((o) => o.industry ?? "", { id: "industry", header: "Industry" }),
      column.accessor((o) => (o.website ? displayUrl(o.website) : ""), {
        id: "website",
        header: "Website",
        cell: (info) => <SafeLink href={info.row.original.website} />,
      }),
      column.accessor("contact_count", { header: "Contacts", meta: { numeric: true } }),
      column.accessor("open_deal_count", { header: "Open deals", meta: { numeric: true } }),
      column.accessor("open_value", {
        header: "Open value",
        meta: { numeric: true },
        cell: (info) => formatMoney(info.getValue()),
      }),
    ],
    [],
  );

  const add = (
    <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setAdding(true)}>
      Add organization
    </Button>
  );

  return (
    <>
      <PageHeader title="Organizations" subtitle="The companies you do business with." actions={add} />
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} placeholder="Search organizations" />
      </Toolbar>
      {organizations.data ? (
        <DataTable
          data={organizations.data}
          columns={columns}
          search={search}
          noun={["organization", "organizations"]}
          onOpen={(o) => navigate(`/organizations/${o.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          rowName={(o) => o.name}
          addAction={add}
        />
      ) : (
        <QueryState error={organizations.error} what="organizations" />
      )}
      {adding && <OrganizationForm open onClose={() => setAdding(false)} />}
      {editing && <OrganizationForm open organization={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDeleteDialog
          open
          name={deleting.name}
          impactKey={queryKeys.impact("organization", deleting.id)}
          loadImpact={() => organizationImpact(deleting.id)}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await remove.mutateAsync({ id: deleting.id });
            toast("Organization deleted");
          }}
        />
      )}
    </>
  );
}
