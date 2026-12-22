import { createColumnHelper, type Row } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { STAGE_LABELS, STAGES } from "../../domain/stages";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Deal } from "../../shared/api/types";
import { formatDate, formatMoney, formatPercent } from "../../shared/lib/format";
import { LateBadge, StageChip } from "../../shared/ui/Badge";
import { Button } from "../../shared/ui/Button";
import { ConfirmDeleteDialog } from "../../shared/ui/ConfirmDeleteDialog";
import { DataTable, tableStyles } from "../../shared/ui/DataTable";
import { QueryState } from "../../shared/ui/Loading";
import { PageHeader, Toolbar } from "../../shared/ui/PageHeader";
import { SearchBox } from "../../shared/ui/SearchBox";
import { useToast } from "../../shared/ui/Toast";
import { dealImpact, useDeals, useDeleteDeal } from "./api";
import { DealForm } from "./DealForm";

const column = createColumnHelper<Deal>();
const byStageOrder = (a: Row<Deal>, b: Row<Deal>) =>
  STAGES.indexOf(a.original.stage) - STAGES.indexOf(b.original.stage);

export function DealsPage() {
  const deals = useDeals();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const remove = useDeleteDeal();
  const toast = useToast();

  const columns = useMemo(
    () => [
      column.accessor("name", {
        header: "Name",
        cell: (info) => (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Link
              to={`/deals/${info.row.original.id}`}
              className={tableStyles.primaryLink}
              onClick={(e) => e.stopPropagation()}
            >
              {info.getValue()}
            </Link>
            {info.row.original.late && <LateBadge />}
          </span>
        ),
      }),
      column.accessor("organization_name", { header: "Organization" }),
      column.accessor((d) => d.contact_name ?? "", {
        id: "contact",
        header: "Main contact",
        meta: { optional: true },
      }),
      column.accessor((d) => STAGE_LABELS[d.stage], {
        id: "stage",
        header: "Stage",
        sortingFn: byStageOrder,
        cell: (info) => <StageChip stage={info.row.original.stage} />,
      }),
      column.accessor("value", {
        header: "Value",
        meta: { numeric: true },
        cell: (info) => formatMoney(info.getValue()),
      }),
      column.accessor("probability", {
        header: "Probability",
        meta: { numeric: true },
        cell: (info) => formatPercent(info.getValue()),
      }),
      column.accessor("expected", {
        header: "Expected",
        meta: { numeric: true, optional: true },
        cell: (info) => formatMoney(info.getValue()),
      }),
      column.accessor((d) => d.close_date ?? "", {
        id: "close_date",
        header: "Close date",
        meta: { numeric: true },
        cell: (info) => (
          <span className={info.row.original.late ? "alert-text" : undefined}>
            {formatDate(info.row.original.close_date)}
          </span>
        ),
      }),
    ],
    [],
  );

  const add = (
    <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setAdding(true)}>
      Add deal
    </Button>
  );

  return (
    <>
      <PageHeader title="Deals" subtitle="Every potential sale, open and closed." actions={add} />
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} placeholder="Search deals" />
      </Toolbar>
      {deals.data ? (
        <DataTable
          data={deals.data}
          columns={columns}
          search={search}
          noun={["deal", "deals"]}
          onOpen={(d) => navigate(`/deals/${d.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          rowName={(d) => d.name}
          addAction={add}
        />
      ) : (
        <QueryState error={deals.error} what="deals" />
      )}
      {adding && <DealForm open onClose={() => setAdding(false)} />}
      {editing && <DealForm open deal={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDeleteDialog
          open
          name={deleting.name}
          impactKey={queryKeys.impact("deal", deleting.id)}
          loadImpact={() => dealImpact(deleting.id)}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await remove.mutateAsync({ id: deleting.id });
            toast("Deal deleted");
          }}
        />
      )}
    </>
  );
}
