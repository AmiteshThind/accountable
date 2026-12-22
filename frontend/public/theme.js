// Applies the remembered mode before the first paint, so a reload never flashes light mode (G8).
// A file, not an inline script, so the Content-Security-Policy can keep allowing only the app's own scripts (X7).
// It mirrors readTheme in src/shared/lib/theme.ts: the value is stored as JSON under "accountable:theme".
try {
  if (JSON.parse(window.localStorage.getItem("accountable:theme")) === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
  }
} catch {
  // Unreadable storage means light mode.
}
