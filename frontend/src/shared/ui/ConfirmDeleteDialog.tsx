import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { errorMessage } from "../api/client";
import { Button } from "./Button";
import { Dialog, DialogFooter, dialogStyles } from "./Dialog";

interface ConfirmDeleteDialogProps {
  open: boolean;
  onClose: () => void;
  /** e.g. "Northwind Ltd" */
  name: string;
  /** Builds the sentence about linked records from the server's counts (D5). */
  loadImpact?: () => Promise<string>;
  impactKey?: readonly unknown[];
  onConfirm: () => Promise<void>;
}

/** Asks before deleting, and says exactly what else will go. Nothing is deleted until confirmed. */
export function ConfirmDeleteDialog({
  open,
  onClose,
  name,
  loadImpact,
  impactKey,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const impact = useQuery({
    queryKey: impactKey ?? ["impact", name],
    queryFn: loadImpact ?? (async () => ""),
    enabled: open && Boolean(loadImpact),
    staleTime: 0,
    gcTime: 0,
  });

  const confirm = async () => {
    setDeleting(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setDeleting(false);
    }
  };

  const waiting = Boolean(loadImpact) && impact.isPending;
  return (
    <Dialog open={open} onClose={onClose} title={`Delete ${name}?`} role="alertdialog">
      <p className={dialogStyles.message} data-testid="delete-impact">
        {waiting
          ? "Checking what else this deletes…"
          : impact.isError
            ? "Couldn't check what else this deletes. Try again."
            : `${impact.data ? `${impact.data} ` : ""}This can't be undone.`}
      </p>
      {error && (
        <p className={dialogStyles.error} role="alert">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="danger" onClick={confirm} loading={deleting} disabled={waiting || impact.isError}>
          Delete
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/** "This also deletes 4 contacts, 3 deals and 27 activities." from a list of counts. */
export function describeImpact(parts: Array<[number, string, string?]>, verb = "deletes"): string {
  const listed = parts
    .filter(([count]) => count > 0)
    .map(([count, one, many]) => `${count} ${count === 1 ? one : (many ?? `${one}s`)}`);
  if (listed.length === 0) return "";
  const joined =
    listed.length === 1 ? listed[0] : `${listed.slice(0, -1).join(", ")} and ${listed[listed.length - 1]}`;
  return `This also ${verb} ${joined}.`;
}
