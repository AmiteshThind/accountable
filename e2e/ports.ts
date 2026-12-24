import os from "node:os";
import path from "node:path";

/** The e2e tests use their own ports and database, so they never touch the person's real data. */
export const APP_PORT = 8791;
export const BASE_URL = `http://127.0.0.1:${APP_PORT}`;
export const AUTH_PORT = 8793;
export const AUTH_URL = `http://127.0.0.1:${AUTH_PORT}`;
export const AI_PORT = 8794;
export const AI_URL = `http://127.0.0.1:${AI_PORT}`;
export const DB_PATH = path.join(os.tmpdir(), "accountable-e2e", "accountable.db");
/** The tests' own build, because `npm start` uses the one in frontend/dist. */
export const BUILD_PATH = path.join(os.tmpdir(), "accountable-e2e", "dist");
/** The signed-in browser session the tests share. */
export const SESSION_PATH = path.join(os.tmpdir(), "accountable-e2e", "session.json");

export const databaseUrl = (file: string): string => `sqlite:///${file}`;
