import { request, type APIRequestContext } from "@playwright/test";
import { BASE_URL } from "../ports";
import { bearer } from "./people";

/** Today's date on this computer, as the browser sends it. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y!, m! - 1, d! + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Reads and writes through the API, so tests don't hard-code numbers from the sample data. */
export class Api {
  private constructor(private readonly ctx: APIRequestContext) {}

  static async open(): Promise<Api> {
    return new Api(await request.newContext({ baseURL: BASE_URL, extraHTTPHeaders: await bearer("jane") }));
  }

  async close(): Promise<void> {
    await this.ctx.dispose();
  }

  private url(path: string): string {
    return `${path}${path.includes("?") ? "&" : "?"}today=${today()}`;
  }

  async get<T = any>(path: string): Promise<T> {
    const res = await this.ctx.get(this.url(path));
    if (!res.ok()) throw new Error(`GET ${path} failed: ${res.status()} ${await res.text()}`);
    return (await res.json()) as T;
  }

  async post<T = any>(path: string, data: unknown): Promise<T> {
    const res = await this.ctx.post(this.url(path), { data });
    if (!res.ok()) throw new Error(`POST ${path} failed: ${res.status()} ${await res.text()}`);
    return (await res.json()) as T;
  }

  async patch<T = any>(path: string, data: unknown): Promise<T> {
    const res = await this.ctx.patch(this.url(path), { data });
    if (!res.ok()) throw new Error(`PATCH ${path} failed: ${res.status()} ${await res.text()}`);
    return (await res.json()) as T;
  }

  async status(path: string): Promise<number> {
    return (await this.ctx.get(this.url(path))).status();
  }

  organizations = () => this.get<any[]>("/api/organizations");
  contacts = () => this.get<any[]>("/api/contacts");
  deals = () => this.get<any[]>("/api/deals");
  dashboard = () => this.get<any>("/api/dashboard");

  async createOrganization(name: string, extra: Record<string, unknown> = {}) {
    return this.post("/api/organizations", { name, ...extra });
  }

  async createContact(name: string, extra: Record<string, unknown> = {}) {
    return this.post("/api/contacts", { name, status: "lead", ...extra });
  }

  async createDeal(name: string, organizationId: number, extra: Record<string, unknown> = {}) {
    return this.post("/api/deals", { name, organization_id: organizationId, stage: "new", value: 1000, ...extra });
  }
}

export function money(value: number): string {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}
