import { todayIso } from "../lib/format";

/** An error from the API, with a message fit to show to the person. */
export class ApiError extends Error {
  readonly status: number;
  readonly fields: Record<string, string>;

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

export const OFFLINE_MESSAGE = "Couldn't reach the app. Check it's still running and try again.";

type Method = "GET" | "POST" | "PATCH" | "DELETE";

/**
 * Calls the backend. Every request carries the browser's local date as `?today=`, so the
 * browser and the server agree on what today is. Bodies are always JSON (spec X3).
 */
export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const separator = path.includes("?") ? "&" : "?";
  const url = `/api${path}${separator}today=${todayIso()}`;
  const init: RequestInit = { method, headers: { Accept: "application/json" } };
  if (body !== undefined) {
    init.headers = { ...init.headers, "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError(0, OFFLINE_MESSAGE);
  }
  if (response.status === 204) return undefined as T;
  const data = await readJson(response);
  if (!response.ok) throw errorFromReply(response.status, data);
  return data as T;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function errorFromReply(status: number, data: unknown): ApiError {
  const reply = data && typeof data === "object" ? (data as { detail?: unknown; fields?: unknown }) : {};
  const detail = typeof reply.detail === "string" ? reply.detail : "Something went wrong. Try again.";
  const fields =
    reply.fields && typeof reply.fields === "object" ? (reply.fields as Record<string, string>) : {};
  return new ApiError(status, detail, fields);
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Something went wrong. Try again.";
}
