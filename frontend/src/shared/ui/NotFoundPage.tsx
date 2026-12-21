import { PageHeader } from "./PageHeader";
import { Link } from "react-router";
import { EmptyState } from "./EmptyState";

export function NotFoundPage({ what = "page" }: { what?: string }) {
  return (
    <>
      <PageHeader title="Not found" />
      <div className="panel">
        <EmptyState
          line={`That ${what} doesn't exist.`}
          hint="It may have been deleted, or the address is wrong."
          action={<Link to="/">Go to the dashboard</Link>}
        />
      </div>
    </>
  );
}
