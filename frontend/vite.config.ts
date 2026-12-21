import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8765";
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? "5173");

// X7: the page's own Content-Security-Policy. Only the app's own origin is allowed.
const baseCsp = {
  "default-src": "'self'",
  "script-src": "'self'",
  "style-src": "'self' 'unsafe-inline'",
  "img-src": "'self' data:",
  "font-src": "'self' data:",
  "connect-src": "'self'",
  "object-src": "'none'",
  "base-uri": "'none'",
  "form-action": "'self'",
  "frame-ancestors": "'none'",
};

// In development, add only what Vite's hot reload needs: its inline React preamble and its websocket.
const devCsp = {
  ...baseCsp,
  "script-src": "'self' 'unsafe-inline'",
  "connect-src": "'self' ws://127.0.0.1:* ws://localhost:*",
};

const toHeader = (csp: Record<string, string>) =>
  Object.entries(csp)
    .map(([key, value]) => `${key} ${value}`)
    .join("; ");

const securityHeaders = (csp: Record<string, string>) => ({
  "Content-Security-Policy": toHeader(csp),
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
});

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: webPort,
    strictPort: true,
    headers: securityHeaders(devCsp),
    proxy: {
      "/api": `http://127.0.0.1:${apiPort}`,
    },
  },
  preview: {
    host: "127.0.0.1",
    port: webPort,
    strictPort: true,
    headers: securityHeaders(baseCsp),
    proxy: {
      "/api": `http://127.0.0.1:${apiPort}`,
    },
  },
});
