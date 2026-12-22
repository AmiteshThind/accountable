import type { ReactNode } from "react";

/** Only http and https addresses become links (X5). */
export function safeHref(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

/** The address without its scheme, for display: northwind.example/about */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

interface SafeLinkProps {
  href: string | null | undefined;
  children?: ReactNode;
  className?: string;
}

/** An outside link that opens in a new tab, or plain text if the address isn't http/https. */
export function SafeLink({ href, children, className }: SafeLinkProps) {
  const safe = safeHref(href);
  const text = children ?? (href ? displayUrl(href) : "");
  if (!safe) return <span className={className}>{text}</span>;
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={(e) => e.stopPropagation()}
    >
      {text}
    </a>
  );
}
