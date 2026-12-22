import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, IconButton } from "./Button";
import styles from "./DataTable.module.css";
import { EmptyState } from "./EmptyState";

export const PAGE_SIZE = 25;

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    numeric?: boolean;
    /** Hidden on narrower screens. */
    optional?: boolean;
  }
}

interface DataTableProps<T> {
  data: T[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: Array<ColumnDef<T, any>>;
  search: string;
  /** "deal" and "deals", for the empty states and the count. */
  noun: [string, string];
  onOpen: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  rowName: (row: T) => string;
  addAction?: ReactNode;
  initialSort?: SortingState;
}

/** "1–25 of 132" */
function cellClass(numeric?: boolean, optional?: boolean): string | undefined {
  return [numeric && styles.numeric, optional && styles.optional].filter(Boolean).join(" ") || undefined;
}

export function pageText(pageIndex: number, pageSize: number, total: number): string {
  if (total === 0) return "0 of 0";
  const first = pageIndex * pageSize + 1;
  const last = Math.min(total, first + pageSize - 1);
  return `${first.toLocaleString("en-US")}–${last.toLocaleString("en-US")} of ${total.toLocaleString("en-US")}`;
}

/**
 * A table with search (T1), sorting that cycles up, down and off (T2), Edit and Delete on each
 * row (T4), 25 rows a page (T5) and empty states (T7).
 */
export function DataTable<T>({
  data,
  columns,
  search,
  noun,
  onOpen,
  onEdit,
  onDelete,
  rowName,
  addAction,
  initialSort = [],
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: PAGE_SIZE });
  const [lastSearch, setLastSearch] = useState(search);
  if (search !== lastSearch) {
    setLastSearch(search);
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter: search, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    globalFilterFn: "includesString",
    getColumnCanGlobalFilter: () => true,
    sortDescFirst: false,
    enableSortingRemoval: true,
    autoResetPageIndex: false,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const [singular, pluralNoun] = noun;
  const total = table.getFilteredRowModel().rows.length;
  const hasActions = Boolean(onEdit || onDelete);

  if (data.length === 0) {
    return (
      <div className={styles.panel}>
        <EmptyState
          line={`No ${pluralNoun} yet.`}
          hint={`Add your first ${singular} to get started.`}
          action={addAction}
        />
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      {total === 0 ? (
        <EmptyState
          line={`No ${pluralNoun} match '${search.trim()}'.`}
          hint={`Try another search, or add a ${singular}.`}
          action={addAction}
        />
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    const numeric = header.column.columnDef.meta?.numeric;
                    const optional = header.column.columnDef.meta?.optional;
                    const title = flexRender(header.column.columnDef.header, header.getContext());
                    return (
                      <th
                        key={header.id}
                        className={cellClass(numeric, optional)}
                        aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                      >
                        {header.column.getCanSort() ? (
                          <button
                            type="button"
                            className={`${styles.sortButton} ${sorted ? styles.active : ""}`}
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            {title}
                            <span className={styles.arrow} aria-hidden="true">
                              {sorted === "asc" ? (
                                <ArrowUp size={13} />
                              ) : sorted === "desc" ? (
                                <ArrowDown size={13} />
                              ) : (
                                <ArrowUpDown size={13} />
                              )}
                            </span>
                          </button>
                        ) : (
                          <span className={styles.plainHeader}>{title}</span>
                        )}
                      </th>
                    );
                  })}
                  {hasActions && (
                    <th className={styles.actionsCell}>
                      <span className="visually-hidden">Actions</span>
                    </th>
                  )}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                // Clicking anywhere on the row opens the record (T4); keyboard users use the
                // link in the first cell, which Enter opens.
                <tr key={row.id} className={styles.row} onClick={() => onOpen(row.original)}>
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={cellClass(
                        cell.column.columnDef.meta?.numeric,
                        cell.column.columnDef.meta?.optional,
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                  {hasActions && (
                    <td className={styles.actionsCell}>
                      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
                      <span className={styles.actions} onClick={(event) => event.stopPropagation()}>
                        {onEdit && (
                          <IconButton
                            label={`Edit ${rowName(row.original)}`}
                            onClick={() => onEdit(row.original)}
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </IconButton>
                        )}
                        {onDelete && (
                          <IconButton
                            label={`Delete ${rowName(row.original)}`}
                            danger
                            onClick={() => onDelete(row.original)}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </IconButton>
                        )}
                      </span>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className={styles.footer}>
        <span className="mono" data-testid="page-count">
          {pageText(pagination.pageIndex, pagination.pageSize, total)}
        </span>
        {table.getPageCount() > 1 && (
          <div className={styles.pager}>
            <Button
              size="small"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              icon={<ChevronLeft size={14} aria-hidden="true" />}
            >
              Previous
            </Button>
            <Button size="small" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              Next
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export { styles as tableStyles };
