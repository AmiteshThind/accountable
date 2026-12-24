import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8765";
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? "5173");

// The frontend gets these two settings by name, so no other can end up in it (X14).
const PUBLIC_SETTINGS = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"] as const;

function publicSettings(mode: string): Record<(typeof PUBLIC_SETTINGS)[number], string> {
  const found = loadEnv(mode, fileURLToPath(new URL("..", import.meta.url)), [...PUBLIC_SETTINGS]);
  const read = (name: (typeof PUBLIC_SETTINGS)[number]) => {
    const value = found[name];
    if (!value) throw new Error(`Accountable can't start without ${name}. Set it in .env.`);
    return value;
  };
  if (read("SUPABASE_PUBLISHABLE_KEY").startsWith("sb_secret_")) {
    throw new Error(
      "SUPABASE_PUBLISHABLE_KEY holds a secret key, which every visitor could read. Use the publishable one.",
    );
  }
  return {
    SUPABASE_URL: read("SUPABASE_URL").replace(/\/+$/, ""),
    SUPABASE_PUBLISHABLE_KEY: read("SUPABASE_PUBLISHABLE_KEY"),
  };
}

// X7: what the backend sends with the built app, plus only what Vite's hot reload needs: its inline
// React preamble and its websocket.
const devCsp = (supabase: string) => ({
  "default-src": "'self'",
  "script-src": "'self' 'unsafe-inline'",
  "style-src": "'self' 'unsafe-inline'",
  "img-src": "'self' data:",
  "font-src": "'self' data:",
  "connect-src": `'self' ${supabase} ws://127.0.0.1:* ws://localhost:*`,
  "object-src": "'none'",
  "base-uri": "'none'",
  "form-action": "'self'",
  "frame-ancestors": "'none'",
});

const toHeader = (csp: Record<string, string>) =>
  Object.entries(csp)
    .map(([key, value]) => `${key} ${value}`)
    .join("; ");

const securityHeaders = (csp: Record<string, string>) => ({
  "Content-Security-Policy": toHeader(csp),
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
});

export default defineConfig(({ mode }) => {
  const settings = publicSettings(mode);
  const supabase = new URL(settings.SUPABASE_URL).origin;
  return {
    plugins: [react()],
    define: {
      __SUPABASE_URL__: JSON.stringify(settings.SUPABASE_URL),
      __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(settings.SUPABASE_PUBLISHABLE_KEY),
    },
    server: {
      // Test runs write reports here, and each one would reload the page and clear a half-filled form.
      watch: { ignored: ["**/coverage/**"] },
      host: "127.0.0.1",
      port: webPort,
      strictPort: true,
      headers: securityHeaders(devCsp(supabase)),
      proxy: {
        "/api": `http://127.0.0.1:${apiPort}`,
      },
    },
  };
});
