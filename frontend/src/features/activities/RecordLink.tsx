import { Link } from "react-router";
import type { ActivityRecord } from "../../shared/api/types";

/** "Loyalty app · Maple & Rye", linking to the record. */
export function RecordLink({ record, className }: { record: ActivityRecord; className?: string }) {
  const to = record.kind === "deal" ? `/deals/${record.id}` : `/contacts/${record.id}`;
  return (
    <Link to={to} className={className}>
      {record.name}
      {record.organization_name ? ` · ${record.organization_name}` : ""}
    </Link>
  );
}
