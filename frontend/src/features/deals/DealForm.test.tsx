import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeContact, makeDeal, makeOrganization, mockApi, renderWithProviders } from "../../test/render";
import { contactsForOrganization, DealForm } from "./DealForm";

afterEach(() => vi.unstubAllGlobals());

const orgs = [
  makeOrganization({ id: 1, name: "Northwind Foods" }),
  makeOrganization({ id: 2, name: "Harbor Health" }),
];
const people = [
  makeContact({ id: 10, name: "Priya Shah", organization_id: 1 }),
  makeContact({ id: 11, name: "Marcus Bell", organization_id: 2 }),
  makeContact({ id: 12, name: "Nobody", organization_id: null }),
];

function api(extra?: (url: URL, init: RequestInit) => { status?: number; body?: unknown } | undefined) {
  return mockApi((url, init) => {
    if (url.pathname === "/api/organizations") return { body: orgs };
    if (url.pathname === "/api/contacts") return { body: people };
    return extra?.(url, init);
  });
}

describe("DealForm", () => {
  it("requires a name and an organization", async () => {
    const user = userEvent.setup();
    api();
    renderWithProviders(<DealForm open onClose={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Name is required.")).toBeInTheDocument();
    expect(screen.getByText("Organization is required.")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Value/), "12.5");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Value must be a whole number.")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Probability/), "150");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Probability must be 100 or less.")).toBeInTheDocument();
  });

  it("starts at the stage of the column it was opened from", async () => {
    api();
    renderWithProviders(<DealForm open onClose={() => {}} defaults={{ stage: "proposal" }} />);
    expect(screen.getByLabelText(/Stage/)).toHaveValue("proposal");
    expect(screen.getByText("Leave blank for the usual 40% at Proposal.")).toBeInTheDocument();
  });

  it("limits the main contact picker to the organization's contacts", async () => {
    const user = userEvent.setup();
    api();
    renderWithProviders(<DealForm open onClose={() => {}} />);
    const picker = screen.getByLabelText("Main contact");
    expect(picker).toBeDisabled();
    await screen.findByRole("option", { name: "Northwind Foods" });
    await user.selectOptions(screen.getByLabelText(/Organization/), "1");
    await waitFor(() => expect(picker).toBeEnabled());
    expect(
      within(picker)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["No main contact", "Priya Shah"]);
    await user.selectOptions(picker, "10");
    await user.selectOptions(screen.getByLabelText(/Organization/), "2");
    await waitFor(() => expect(picker).toHaveValue(""));
    expect(
      within(picker)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["No main contact", "Marcus Bell"]);
    expect(contactsForOrganization(people, "")).toEqual([]);
  });

  it("creates a deal with the right body", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const fetch = api((_url, init) =>
      init.method === "POST" ? { status: 201, body: makeDeal() } : undefined,
    );
    renderWithProviders(
      <DealForm open onClose={onClose} defaults={{ organization_id: 1, stage: "qualified" }} />,
    );
    await screen.findByRole("option", { name: "Priya Shah" });
    await user.type(screen.getByLabelText(/Name/), "Data warehouse");
    await user.type(screen.getByLabelText(/Value/), "96,000");
    await user.selectOptions(screen.getByLabelText("Main contact"), "10");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [, init] = fetch.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(JSON.parse(String(init!.body))).toEqual({
      name: "Data warehouse",
      organization_id: 1,
      contact_id: 10,
      stage: "qualified",
      value: 96000,
      close_date: null,
    });
  });

  it("only sends changed fields when editing", async () => {
    const user = userEvent.setup();
    const fetch = api((_url, init) => (init.method === "PATCH" ? { body: makeDeal() } : undefined));
    renderWithProviders(
      <DealForm
        open
        onClose={() => {}}
        deal={makeDeal({ id: 5, organization_id: 1, contact_id: 10, contact_name: "Priya Shah" })}
      />,
    );
    await screen.findByRole("option", { name: "Priya Shah" });
    await user.selectOptions(screen.getByLabelText(/Stage/), "won");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fetch.mock.calls.some(([, i]) => i?.method === "PATCH")).toBe(true));
    const [, init] = fetch.mock.calls.find(([, i]) => i?.method === "PATCH")!;
    expect(JSON.parse(String(init!.body))).toEqual({ stage: "won" });
  });
});
