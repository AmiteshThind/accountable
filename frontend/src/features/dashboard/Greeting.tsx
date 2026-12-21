import { Plus } from "lucide-react";
import { formatDate, todayIso } from "../../shared/lib/format";
import { Button } from "../../shared/ui/Button";
import { PageHeader } from "../../shared/ui/PageHeader";
import styles from "./dashboard.module.css";

export function greetingFor(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function Greeting({ onAddDeal, now = new Date() }: { onAddDeal: () => void; now?: Date }) {
  return (
    <PageHeader
      title={<h1 className={styles.greeting}>{greetingFor(now.getHours())}</h1>}
      subtitle={
        <>
          Here&apos;s how sales are going. <span className="mono">{formatDate(todayIso(now))}</span>
        </>
      }
      actions={
        <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={onAddDeal}>
          Add deal
        </Button>
      }
    />
  );
}
