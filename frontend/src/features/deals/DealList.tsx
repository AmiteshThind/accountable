import { Link } from "react-router";
import type { Deal } from "../../shared/api/types";
import { formatMoney, formatCompactDate } from "../../shared/lib/format";
import { LateBadge, StageChip } from "../../shared/ui/Badge";
import styles from "../../shared/ui/RecordPage.module.css";

/** A compact list of deals for record pages. */
export function DealList({
  deals,
  show = "organization",
}: {
  deals: Deal[];
  show?: "organization" | "contact";
}) {
  if (deals.length === 0) return <p className={styles.emptyLine}>No deals yet.</p>;
  return (
    <ul className={styles.list}>
      {deals.map((deal) => (
        <li key={deal.id} className={styles.listItem}>
          <div className={styles.listMain}>
            <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
            <span className={styles.listSub}>
              {show === "organization" ? deal.organization_name : (deal.contact_name ?? "No main contact")}
              {deal.close_date && (
                <>
                  {" · "}
                  <span className={`mono ${deal.late ? "alert-text" : ""}`}>
                    {formatCompactDate(deal.close_date)}
                  </span>
                </>
              )}
            </span>
          </div>
          <div className={styles.listSide}>
            {deal.late && <LateBadge />}
            <StageChip stage={deal.stage} />
            <span>{formatMoney(deal.value)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
