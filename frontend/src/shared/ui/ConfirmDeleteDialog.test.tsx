import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { renderWithProviders } from "../../test/render";
import { ConfirmDeleteDialog, describeImpact } from "./ConfirmDeleteDialog";

describe("ConfirmDeleteDialog", () => {
  it("shows the counts and only deletes after confirming", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn(async () => {});
    const onClose = vi.fn();
    renderWithProviders(
      <ConfirmDeleteDialog
        open
        name="Northwind Ltd"
        onClose={onClose}
        loadImpact={async () =>
          describeImpact([
            [4, "contact"],
            [3, "deal"],
            [27, "activity", "activities"],
          ])
        }
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByRole("alertdialog", { name: "Delete Northwind Ltd?" })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId("delete-impact")).toHaveTextContent(
        "This also deletes 4 contacts, 3 deals and 27 activities. This can't be undone.",
      ),
    );
    expect(onConfirm).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
  });

  it("shows why a delete failed", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ConfirmDeleteDialog
        open
        name="this activity"
        onClose={() => {}}
        onConfirm={async () => {
          throw new ApiError(422, "Stage changes can't be deleted.");
        }}
      />,
    );
    expect(screen.getByTestId("delete-impact")).toHaveTextContent("This can't be undone.");
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Stage changes can't be deleted.")).toBeInTheDocument();
  });

  it("words the counts", () => {
    expect(
      describeImpact([
        [1, "contact"],
        [0, "deal"],
      ]),
    ).toBe("This also deletes 1 contact.");
    expect(describeImpact([[0, "contact"]])).toBe("");
    expect(
      describeImpact([
        [2, "deal"],
        [1, "activity", "activities"],
      ]),
    ).toBe("This also deletes 2 deals and 1 activity.");
  });
});
