import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeContact, makeOrganization, mockApi, renderWithProviders } from "../../test/render";
import { statusCounts } from "./ContactsPage";
import { ContactForm } from "./ContactForm";

afterEach(() => vi.unstubAllGlobals());

const orgs = [
  makeOrganization({ id: 1, name: "Northwind Foods" }),
  makeOrganization({ id: 2, name: "Harbor Health" }),
];

describe("ContactForm", () => {
  it("requires a name and checks the email", async () => {
    const user = userEvent.setup();
    mockApi((url) => (url.pathname === "/api/organizations" ? { body: orgs } : undefined));
    renderWithProviders(<ContactForm open onClose={() => {}} />);
    await user.type(screen.getByLabelText("Email"), "nope");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Name is required.")).toBeInTheDocument();
    expect(screen.getByText("Enter an email address like name@example.com.")).toBeInTheDocument();
  });

  it("starts as a lead at the given organization", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const fetch = mockApi((url, init) => {
      if (url.pathname === "/api/organizations") return { body: orgs };
      if (init.method === "POST") return { status: 201, body: makeContact() };
      return undefined;
    });
    renderWithProviders(<ContactForm open onClose={onClose} defaults={{ organization_id: 2 }} />);
    await screen.findByRole("option", { name: "Harbor Health" });
    expect(screen.getByLabelText("Status")).toHaveValue("lead");
    await user.type(screen.getByLabelText(/Name/), "Priya Shah");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [, init] = fetch.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(JSON.parse(String(init!.body))).toMatchObject({
      name: "Priya Shah",
      organization_id: 2,
      status: "lead",
      email: null,
    });
  });

  it("counts contacts by status for the filter", () => {
    const counts = statusCounts([
      makeContact({ status: "lead" }),
      makeContact({ status: "lead" }),
      makeContact({ status: "customer" }),
    ]);
    expect(counts).toEqual({ all: 3, lead: 2, qualified: 0, customer: 1 });
  });
});
