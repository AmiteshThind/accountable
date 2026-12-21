// Choices remembered in the browser, such as collapsed columns and the chart view.

const PREFIX = "accountable:";

export function readStored<T>(key: string, fallback: T, isValid: (value: unknown) => value is T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function writeStored(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage can be full or switched off; the choice just isn't remembered.
  }
}

export const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";
export const isOneOf =
  <T extends string>(...options: T[]) =>
  (value: unknown): value is T =>
    typeof value === "string" && (options as string[]).includes(value);
