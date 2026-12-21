// The same checks as the backend (R6), so forms can say what's wrong before saving.

const SCHEME_MESSAGE = "Websites must start with http:// or https://.";
const WEBSITE_MESSAGE = "Enter a web address like example.com.";

/** Why a website isn't acceptable, or null if it's fine (or empty). */
export function websiteProblem(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (/\s/.test(value)) return "Enter a web address like example.com, with no spaces.";
  if (value.includes("://")) {
    if (!/^https?:\/\//i.test(value)) return SCHEME_MESSAGE;
  } else {
    const match = /^([a-z][a-z0-9+.-]*):/i.exec(value);
    if (match) {
      const scheme = match[1] ?? "";
      const port = value.slice(match[0].length).split("/")[0] ?? "";
      const isHostWithPort = scheme.includes(".") || (scheme.toLowerCase() === "localhost" && /^\d+$/.test(port));
      if (!isHostWithPort) return SCHEME_MESSAGE;
    }
  }
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    const host = url.hostname;
    if (!host || (!host.includes(".") && host !== "localhost")) return WEBSITE_MESSAGE;
  } catch {
    return WEBSITE_MESSAGE;
  }
  return null;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/;

export function emailProblem(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  return EMAIL.test(value) ? null : "Enter an email address like name@example.com.";
}
