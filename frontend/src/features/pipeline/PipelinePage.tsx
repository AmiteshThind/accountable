import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { boardFigures } from "../../domain/deals";
import type { Stage } from "../../shared/api/types";
import { todayIso } from "../../shared/lib/format";
import { Button } from "../../shared/ui/Button";
import { QueryState } from "../../shared/ui/Loading";
import { PageHeader } from "../../shared/ui/PageHeader";
import { useDeals } from "../deals/api";
import { DealForm } from "../deals/DealForm";
import { Board } from "./Board";
import { BoardFigures } from "./BoardFigures";
import { PipelineFilter } from "./PipelineFilter";

export function PipelinePage() {
  const deals = useDeals();
  const [filter, setFilter] = useState("");
  const [adding, setAdding] = useState<Stage | null>(null);
  const figures = useMemo(() => boardFigures(deals.data ?? [], todayIso()), [deals.data]);

  return (
    <>
      <PageHeader
        title="Pipeline"
        subtitle="Each card's bar shows its probability of close."
        actions={
          <>
            <PipelineFilter value={filter} onChange={setFilter} />
            <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setAdding("new")}>
              Add deal
            </Button>
          </>
        }
      />
      {deals.data ? (
        <>
          <BoardFigures figures={figures} />
          <Board deals={deals.data} filter={filter} onAdd={setAdding} />
        </>
      ) : (
        <QueryState error={deals.error} what="pipeline" />
      )}
      {adding && <DealForm open onClose={() => setAdding(null)} defaults={{ stage: adding }} />}
    </>
  );
}
