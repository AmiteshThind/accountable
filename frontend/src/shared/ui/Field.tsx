import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import styles from "./Field.module.css";

interface FieldShellProps {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  required?: boolean | undefined;
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
    className: string;
  }) => ReactNode;
}

function FieldShell({ label, error, hint, required, children }: FieldShellProps) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {required && <span className={styles.required}> (required)</span>}
      </label>
      {children({
        id,
        "aria-invalid": Boolean(error),
        ...(error || hint ? { "aria-describedby": messageId } : {}),
        className: `${styles.control} ${error ? styles.invalid : ""}`,
      })}
      {error ? (
        <span id={messageId} className={styles.error}>
          {error}
        </span>
      ) : hint ? (
        <span id={messageId} className={styles.hint}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

type Common = { label: string; error?: string | undefined; hint?: string | undefined; required?: boolean };

export const TextField = forwardRef<HTMLInputElement, Common & InputHTMLAttributes<HTMLInputElement>>(
  function TextField({ label, error, hint, required, ...rest }, ref) {
    return (
      <FieldShell label={label} error={error} hint={hint} required={required}>
        {(props) => <input ref={ref} {...rest} {...props} />}
      </FieldShell>
    );
  },
);

export const TextAreaField = forwardRef<
  HTMLTextAreaElement,
  Common & TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextAreaField({ label, error, hint, required, ...rest }, ref) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required}>
      {(props) => <textarea ref={ref} {...rest} {...props} />}
    </FieldShell>
  );
});

export const SelectField = forwardRef<
  HTMLSelectElement,
  Common & SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }
>(function SelectField({ label, error, hint, required, children, ...rest }, ref) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required}>
      {(props) => (
        <select ref={ref} {...rest} {...props}>
          {children}
        </select>
      )}
    </FieldShell>
  );
});

export function FieldRow({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className={styles.formError} role="alert">
      {message}
    </p>
  );
}
