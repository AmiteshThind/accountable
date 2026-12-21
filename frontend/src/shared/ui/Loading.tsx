import { errorMessage } from "../api/client";
import { EmptyState } from "./EmptyState";
import { NotFoundPage } from "./NotFoundPage";
import { ApiError } from "../api/client";

/** What to show while a page's data loads, or if it fails. */
export function QueryState({ error, what }: { error: unknown; what: string }) {
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage what={what} />;
  if (error) {
    return (
      <div className="panel">
        <EmptyState line={`Couldn't load the ${what}.`} hint={errorMessage(error)} />
      </div>
    );
  }
  return (
    <p className="muted" role="status" aria-live="polite">
      Loading…
    </p>
  );
}
