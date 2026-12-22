import { QueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { Providers } from "../app/providers";
import type { Contact, Deal, Organization } from "../shared/api/types";

export function renderWithProviders(ui: ReactElement, { client }: { client?: QueryClient } = {}) {
  const queryClient =
    client ?? new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return {
    queryClient,
    ...render(
      <Providers client={queryClient}>
        <MemoryRouter>{ui}</MemoryRouter>
      </Providers>,
    ),
  };
}

type Handler = (url: URL, init: RequestInit) => { status?: number; body?: unknown } | undefined;

/** Replaces fetch with a fake API. Returns the mock so tests can check the calls. */
export function mockApi(handler: Handler) {
  const fn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), "http://127.0.0.1");
    const reply = handler(url, init) ?? { status: 404, body: { detail: "Not found" } };
    const status = reply.status ?? 200;
    return new Response(status === 204 ? null : JSON.stringify(reply.body ?? null), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

export function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 1,
    name: "Data warehouse",
    organization_id: 1,
    organization_name: "Northwind Foods",
    contact_id: null,
    contact_name: null,
    stage: "new",
    value: 10_000,
    probability: 10,
    probability_manual: false,
    close_date: "2027-01-15",
    position: 0,
    expected: 1_000,
    late: false,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

export function makeOrganization(overrides: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: "Northwind Foods",
    website: "https://northwind.example",
    industry: "Food",
    notes: null,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
    ...overrides,
  };
}

export function makeContact(overrides: Partial<Contact> = {}): Contact {
  return {
    id: 1,
    name: "Priya Shah",
    email: null,
    phone: null,
    job_title: null,
    organization_id: 1,
    organization_name: "Northwind Foods",
    status: "lead",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}
