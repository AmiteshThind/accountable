import os from "node:os";
import path from "node:path";

/** The e2e tests use their own ports and database, so they never touch the person's real data. */
export const API_PORT = 8791;
export const WEB_PORT = 5191;
export const BASE_URL = `http://127.0.0.1:${WEB_PORT}`;
export const API_URL = `http://127.0.0.1:${API_PORT}`;
export const DB_PATH = path.join(os.tmpdir(), "accountable-e2e", "accountable.db");
