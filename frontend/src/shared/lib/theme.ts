// Light or dark mode (G8). public/theme.js applies the stored mode before the first paint, using the same key.
import { useState } from "react";
import { isOneOf, readStored, writeStored } from "./storage";

export type Theme = "light" | "dark";

const THEME_KEY = "theme";
const isTheme = isOneOf<Theme>("light", "dark");

export function readTheme(): Theme {
  return readStored(THEME_KEY, "light", isTheme);
}

export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  if (theme === "dark") root.setAttribute("data-theme", "dark");
  else root.removeAttribute("data-theme");
}

export function saveTheme(theme: Theme): void {
  writeStored(THEME_KEY, theme);
  applyTheme(theme);
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(readTheme);
  const change = (next: Theme) => {
    saveTheme(next);
    setTheme(next);
  };
  return [theme, change];
}
