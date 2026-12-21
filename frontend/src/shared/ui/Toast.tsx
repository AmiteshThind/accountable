import * as RadixToast from "@radix-ui/react-toast";
import { X } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import styles from "./Toast.module.css";

type ToastKind = "success" | "error";
interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

const ToastContext = createContext<(message: string, kind?: ToastKind) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

let nextId = 1;

/** Toasts, bottom right, gone after 4 seconds. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const show = useCallback((message: string, kind: ToastKind = "success") => {
    const id = nextId++;
    setItems((current) => [...current.slice(-2), { id, message, kind }]);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      <RadixToast.Provider duration={4000} swipeDirection="right" label="Notification">
        {children}
        {items.map((item) => (
          <RadixToast.Root
            key={item.id}
            className={`${styles.toast} ${item.kind === "error" ? styles.error : ""}`}
            type={item.kind === "error" ? "foreground" : "background"}
            onOpenChange={(open) => {
              if (!open) setItems((current) => current.filter((t) => t.id !== item.id));
            }}
          >
            <RadixToast.Title className={styles.title}>{item.message}</RadixToast.Title>
            <RadixToast.Close className={styles.close} aria-label="Dismiss">
              <X size={16} aria-hidden="true" />
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport className={styles.viewport} />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}
