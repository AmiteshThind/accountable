import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { STAGE_LABELS } from "../../domain/stages";
import { errorMessage } from "../../shared/api/client";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Stage } from "../../shared/api/types";
import { formatDate, formatDateTime, formatMoney, formatPercent } from "../../shared/lib/format";
import { LateBadge, StageChip } from "../../shared/ui/Badge";
import { Button } from "../../shared/ui/Button";
import { ConfirmDeleteDialog } from "../../shared/ui/ConfirmDeleteDialog";
import { QueryState } from "../../shared/ui/Loading";
import styles from "../../shared/ui/RecordPage.module.css";
import { useToast } from "../../shared/ui/Toast";
import { useTimeline } from "../activities/api";
import { LogActivityForm } from "../activities/LogActivityForm";
import { Timeline } from "../activities/Timeline";
import { dealImpact, useDeal, useDeleteDeal, useSaveDeal } from "./api";
import { DealForm } from "./DealForm";
import { StageStepper } from "./StageStepper";

/** P3: a deal's details, stage stepper and timeline. */
export function DealPage() {
  const id = Number(useParams().id);
  const deal = useDeal(id);
  const timeline = useTimeline("deal", id);
  const navigate = useNavigate();
  const toast = useToast();
  const save = useSaveDeal();
  const remove = useDeleteDeal();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const close = () => setDialog(null);

  const d = deal.data;
  if (!d) return <QueryState error={deal.error} what="deal" />;

  const changeStage = (stage: Stage) => {
    save.mutate(
      { id: d.id, body: { stage } },
      {
        onSuccess: () => toast(`Moved to ${STAGE_LABELS[stage]}`),
        onError: (e) => toast(`Couldn't move the deal. ${errorMessage(e)}`, "error"),
      },
    );
  };

  return (
    <>
      <Link to="/deals" className={styles.back}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to Deals
      </Link>
      <section className={`panel ${styles.header}`} aria-labelledby="record-title">
        <div className={styles.titleRow}>
          <div>
            <h1 id="record-title">{d.name}</h1>
            <p className={styles.kicker}>
              <StageChip stage={d.stage} />
              {d.late && <LateBadge />}
              <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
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
        <StageStepper stage={d.stage} onChange={changeStage} busy={save.isPending} />
        <dl className={styles.facts}>
          <div className={styles.fact}>
            <dt>Value</dt>
            <dd className={styles.factValue}>{formatMoney(d.value)}</dd>
          </div>
          <div className={styles.fact}>
            <dt>Probability</dt>
            <dd className={styles.factValue} data-testid="deal-probability">
              {formatPercent(d.probability)}
              {d.probability_manual && (
                <span className="muted" style={{ fontSize: 12, fontFamily: "var(--sans)" }}>
                  {" "}
                  set by hand
                </span>
              )}
            </dd>
          </div>
          <div className={styles.fact}>
            <dt>Expected</dt>
            <dd className={styles.factValue}>{formatMoney(d.expected)}</dd>
          </div>
          <div className={styles.fact}>
            <dt>Close date</dt>
            <dd className={`${styles.factValue} ${d.late ? "alert-text" : ""}`} data-testid="deal-close-date">
              {d.close_date ? formatDate(d.close_date) : <span className="muted">Not set</span>}
            </dd>
          </div>
        </dl>
      </section>

      <div className={styles.columns}>
        <section className="panel" aria-labelledby="details-title">
          <div className={styles.sectionHead}>
            <h2 id="details-title">Details</h2>
          </div>
          <dl className={styles.facts} style={{ gridTemplateColumns: "1fr" }}>
            <div className={styles.fact}>
              <dt>Organization</dt>
              <dd>
                <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
              </dd>
            </div>
            <div className={styles.fact}>
              <dt>Main contact</dt>
              <dd>
                {d.contact_id ? (
                  <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link>
                ) : (
                  <span className="muted">None</span>
                )}
              </dd>
            </div>
            <div className={styles.fact}>
              <dt>Added</dt>
              <dd className="mono">{formatDateTime(d.created_at)}</dd>
            </div>
          </dl>
        </section>
        <section className="panel" aria-labelledby="timeline-title">
          <div className={styles.sectionHead}>
            <h2 id="timeline-title">Timeline</h2>
          </div>
          <LogActivityForm target={{ deal_id: d.id }} />
          {timeline.data ? (
            <Timeline activities={timeline.data} />
          ) : (
            <QueryState error={timeline.error} what="timeline" />
          )}
        </section>
      </div>

      {dialog === "edit" && <DealForm open deal={d} onClose={close} />}
      <ConfirmDeleteDialog
        open={dialog === "delete"}
        name={d.name}
        impactKey={queryKeys.impact("deal", d.id)}
        loadImpact={() => dealImpact(d.id)}
        onClose={close}
        onConfirm={async () => {
          await remove.mutateAsync({ id: d.id, then: () => navigate("/deals") });
          toast("Deal deleted");
        }}
      />
    </>
  );
}
