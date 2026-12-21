import * as RadixDialog from "@radix-ui/react-dialog";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Button } from "./Button";
import styles from "./Dialog.module.css";

const CloseContext = createContext<() => void>(() => {});

/** Asks the surrounding dialog to close, checking for unsaved changes first. */
export function useDialogClose(): () => void {
  return useContext(CloseContext);
}

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** When true, closing asks before throwing away changes. */
  dirty?: boolean;
  role?: "dialog" | "alertdialog";
  children: ReactNode;
}

/**
 * A centered dialog, 520px wide. Esc, clicking outside and Cancel all close it, but only after
 * asking when there are unsaved changes. Focus stays inside while it's open.
 */
export function Dialog({ open, onClose, title, dirty = false, role = "dialog", children }: DialogProps) {
  const [confirming, setConfirming] = useState(false);
  // These dialogs open without a Radix trigger, so remember what had focus to return to it.
  const [returnTo] = useState(() => document.activeElement as HTMLElement | null);

  const requestClose = useCallback(() => {
    if (dirty) setConfirming(true);
    else onClose();
  }, [dirty, onClose]);

  return (
    <RadixDialog.Root open={open} onOpenChange={(next) => (next ? undefined : requestClose())}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={styles.overlay} />
        <RadixDialog.Content
          className={styles.content}
          role={role}
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (returnTo?.isConnected) returnTo.focus();
          }}
        >
          <RadixDialog.Title className={styles.title}>{title}</RadixDialog.Title>
          {confirming && (
            <div className={styles.confirm} role="alert">
              <p>You have unsaved changes. Discard them?</p>
              <div className={styles.confirmActions}>
                <Button size="small" onClick={() => setConfirming(false)}>
                  Keep editing
                </Button>
                <Button
                  size="small"
                  variant="danger"
                  onClick={() => {
                    setConfirming(false);
                    onClose();
                  }}
                >
                  Discard changes
                </Button>
              </div>
            </div>
          )}
          <CloseContext.Provider value={requestClose}>
            <div className={styles.body}>{children}</div>
          </CloseContext.Provider>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

export function DialogFooter({ children }: { children: ReactNode }) {
  return <div className={styles.footer}>{children}</div>;
}

export { styles as dialogStyles };
