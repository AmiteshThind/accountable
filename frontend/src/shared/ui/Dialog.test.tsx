import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import { Dialog, useDialogClose } from "./Dialog";

function CancelButton() {
  const close = useDialogClose();
  return <Button onClick={close}>Cancel</Button>;
}

describe("Dialog", () => {
  it("closes straight away with no changes", async () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="Add deal">
        <CancelButton />
      </Dialog>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("warns before closing with unsaved changes", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="Add deal" dirty>
        <input aria-label="Name" />
        <CancelButton />
      </Dialog>,
    );
    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("You have unsaved changes. Discard them?");
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("has an accessible name", () => {
    render(
      <Dialog open onClose={() => {}} title="Edit contact">
        <p>Body</p>
      </Dialog>,
    );
    expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
  });
});
