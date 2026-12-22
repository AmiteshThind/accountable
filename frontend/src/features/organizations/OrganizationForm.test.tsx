import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeOrganization, mockApi, renderWithProviders } from "../../test/render";
import { OrganizationForm } from "./OrganizationForm";

afterEach(() => vi.unstubAllGlobals());

describe("OrganizationForm", () => {
  it("requires a name and shows errors under the fields", async () => {
    const user = userEvent.setup();
    const fetch = mockApi(() => undefined);
    renderWithProviders(<OrganizationForm open onClose={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Name is required.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Name/)).toHaveAttribute("aria-invalid", "true");
    await user.type(screen.getByLabelText(/Name/), "Acme");
    await waitFor(() => expect(screen.queryByText("Name is required.")).not.toBeInTheDocument());
    await user.type(screen.getByLabelText("Website"), "javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Websites must start with http:// or https://.")).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("creates an organization", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const fetch = mockApi((url, init) =>
      url.pathname === "/api/organizations" && init.method === "POST"
        ? { status: 201, body: makeOrganization() }
        : undefined,
    );
    renderWithProviders(<OrganizationForm open onClose={onClose} />);
    await user.type(screen.getByLabelText(/Name/), "Northwind Foods");
    await user.type(screen.getByLabelText("Website"), "northwind.example");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [, init] = fetch.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(JSON.parse(String(init!.body))).toEqual({
      name: "Northwind Foods",
      website: "northwind.example",
      industry: null,
      notes: null,
    });
    expect((init!.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });

  it("sends only the changed fields when editing, and shows server errors", async () => {
    const user = userEvent.setup();
    const fetch = mockApi((_url, init) =>
      init.method === "PATCH"
        ? { status: 422, body: { detail: "Name is taken.", fields: { name: "Name is taken." } } }
        : undefined,
    );
    renderWithProviders(
      <OrganizationForm open onClose={() => {}} organization={makeOrganization({ id: 7 })} />,
    );
    await user.clear(screen.getByLabelText("Industry"));
    await user.type(screen.getByLabelText("Industry"), "Wholesale");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Couldn't save the organization. Name is taken.")).toBeInTheDocument();
    const [url, init] = fetch.mock.calls.find(([, i]) => i?.method === "PATCH")!;
    expect(String(url)).toContain("/api/organizations/7");
    expect(JSON.parse(String(init!.body))).toEqual({ industry: "Wholesale" });
  });
});
