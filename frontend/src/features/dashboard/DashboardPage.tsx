import { useState } from "react";
import { QueryState } from "../../shared/ui/Loading";
import { DealForm } from "../deals/DealForm";
import { useDashboard } from "./api";
import styles from "./dashboard.module.css";
import { FollowUps } from "./FollowUps";
import { Greeting } from "./Greeting";
import { KeyFigures } from "./KeyFigures";
import { PipelineFunnel } from "./PipelineFunnel";
import { RecentActivity } from "./RecentActivity";
import { TrendChart } from "./TrendChart";

export function DashboardPage() {
  const dashboard = useDashboard();
  const [adding, setAdding] = useState(false);
  const data = dashboard.data;
  return (
    <>
      <Greeting onAddDeal={() => setAdding(true)} />
      {data ? (
        <>
          <KeyFigures data={data} />
          <div className={styles.row}>
            <TrendChart data={data} />
            <PipelineFunnel funnel={data.funnel} />
          </div>
          <div className={styles.rowEven}>
            <FollowUps overdue={data.follow_ups.overdue} upcoming={data.follow_ups.upcoming} />
            <RecentActivity activities={data.recent_activity} />
          </div>
        </>
      ) : (
        <QueryState error={dashboard.error} what="dashboard" />
      )}
      {adding && <DealForm open onClose={() => setAdding(false)} />}
    </>
  );
}
