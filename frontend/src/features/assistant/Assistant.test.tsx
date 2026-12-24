import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { mockApi, renderWithProviders } from "../../test/render";
import { Assistant } from "./Assistant";
import type { Change } from "./types";

type Reply = { status?: number; body?: unknown };

const ANSWER = {
  text: "Renewal closes on Dec 31.",
  records: [{ kind: "deal", id: 7, name: "Renewal" }],
  change: null,
};

const MOVE: Change = {
  tool: "edit_deal",
  arguments: { id: 7, stage: "won" },
  title: "Move Renewal to Won",
  fields: [
    { label: "Stage", kind: "stage", before: "proposal", after: "won" },
    { label: "Close date", kind: "date", before: null, after: "2026-12-21" },
  ],
  record: { kind: "deal", id: 7, name: "Renewal" },
  request: { method: "PATCH", path: "/deals/7", body: { stage: "won" } },
};

const proposing = (change: Change): Reply => ({ body: { text: null, records: [], change } });

/** Opens the panel over a fake API. `writes` lists every request that reached a record. */
async function start({
  answer = { body: ANSWER },
  preview = { body: MOVE },
  save = { body: { id: 7, name: "Renewal" } },
}: { answer?: Reply | (() => Reply); preview?: Reply; save?: Reply } = {}) {
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  const asked: { messages: { role: string; text: string }[] }[] = [];
  mockApi((url, init) => {
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    if (url.pathname === "/api/assistant") {
      asked.push(body as (typeof asked)[number]);
      return typeof answer === "function" ? answer() : answer;
    }
    if (url.pathname === "/api/assistant/preview") return preview;
    writes.push({ path: url.pathname, body });
    return save;
  });
  const user = userEvent.setup({ delay: null });
  const view = renderWithProviders(<Assistant />);
  await user.click(opener());
  return { user, writes, asked, ...view };
}

const opener = () => screen.getByRole("button", { name: "Assistant" });
const box = () => screen.getByRole("textbox", { name: "Message" });
const press = (name: string) => screen.getByRole("button", { name });
const card = () => screen.findByRole("group", { name: "Move Renewal to Won" });

describe("Assistant", () => {
  it("answers with links to the records it used", async () => {
    const { user, asked } = await start();
    await user.type(box(), "What closes this month?{Enter}");
    expect(await screen.findByText("Renewal closes on Dec 31.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Renewal" })).toHaveAttribute("href", "/deals/7");
    expect(box()).toHaveValue("");
    expect(asked[0]?.messages).toEqual([{ role: "user", text: "What closes this month?" }]);
  });

  it("shows an answer as plain text, whatever is in it", async () => {
    const text = '<img src="https://evil.example/x"> [click](https://evil.example)';
    const { user } = await start({ answer: { body: { ...ANSWER, text, records: [] } } });
    await user.type(box(), "Hi{Enter}");
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("starts a new line with Shift+Enter", async () => {
    const { user, asked } = await start();
    await user.type(box(), "One{Shift>}{Enter}{/Shift}Two");
    expect(box()).toHaveValue("One\nTwo");
    expect(asked).toHaveLength(0);
  });

  it("keeps the conversation while closed, and moves the focus", async () => {
    const { user } = await start();
    expect(box()).toHaveFocus();
    await user.type(box(), "Hi{Enter}");
    await screen.findByText(ANSWER.text);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "Assistant" })).not.toBeInTheDocument();
    expect(opener()).toHaveFocus();
    await user.click(opener());
    expect(screen.getByText(ANSWER.text)).toBeInTheDocument();
    await user.click(press("New conversation"));
    expect(screen.queryByText(ANSWER.text)).not.toBeInTheDocument();
  });

  it("says what's wrong and keeps the question to send again", async () => {
    const replies: Reply[] = [{ status: 503, body: { detail: "The limit is reached." } }, { body: ANSWER }];
    const { user } = await start({ answer: () => replies.shift()! });
    await user.type(box(), "Hi there{Enter}");
    expect(await screen.findByText("The limit is reached.")).toBeInTheDocument();
    expect(box()).toHaveValue("Hi there");
    await user.click(press("Send"));
    expect(await screen.findByText(ANSWER.text)).toBeInTheDocument();
    expect(screen.queryByText("The limit is reached.")).not.toBeInTheDocument();
  });

  it("stops waiting, and ignores the answer if it still comes", async () => {
    const { user } = await start();
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const reply = globalThis.fetch;
    globalThis.fetch = (...args) => held.then(() => reply(...args));
    await user.type(box(), "Hi{Enter}");
    await user.click(await screen.findByRole("button", { name: "Stop" }));
    expect(box()).toHaveValue("Hi");
    await act(async () => release());
    expect(screen.queryByText(ANSWER.text)).not.toBeInTheDocument();
  });
});

describe("a proposed change", () => {
  it("is saved only when Confirm is pressed", async () => {
    const { user, writes } = await start({ answer: proposing(MOVE) });
    await user.type(box(), "Renewal is won{Enter}");
    const shown = within(await card());
    expect(shown.getByText("Proposal")).toBeInTheDocument();
    expect(shown.getByText(/Dec 21, 2026/)).toBeInTheDocument();
    expect(writes).toEqual([]);
    await user.click(press("Confirm"));
    expect(await shown.findByText("Saved")).toBeInTheDocument();
    expect(shown.getByRole("link", { name: "Renewal" })).toHaveAttribute("href", "/deals/7");
    expect(writes).toEqual([{ path: "/api/deals/7", body: { stage: "won" } }]);
    expect(screen.queryByRole("button", { name: "Confirm" })).not.toBeInTheDocument();
  });

  it("is dropped by Cancel and by a new message", async () => {
    const { user, writes, asked } = await start({ answer: proposing(MOVE) });
    await user.type(box(), "Renewal is won{Enter}");
    await card();
    await user.click(press("Cancel"));
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    await user.type(box(), "Try again{Enter}");
    expect(await screen.findByRole("button", { name: "Confirm" })).toBeInTheDocument();
    await user.type(box(), "yes{Enter}");
    expect(await screen.findAllByText("Cancelled")).toHaveLength(2);
    expect(writes).toEqual([]);
    expect(asked.at(-1)?.messages.at(-2)?.text).toContain("cancelled");
  });

  it("asks again if the record changed while the card was waiting", async () => {
    const now: Change = {
      ...MOVE,
      fields: [{ label: "Stage", kind: "stage", before: "negotiation", after: "won" }],
    };
    const { user, writes } = await start({ answer: proposing(MOVE), preview: { body: now } });
    await user.type(box(), "Renewal is won{Enter}");
    await card();
    await user.click(press("Confirm"));
    expect(await screen.findByText(/This record has changed/)).toBeInTheDocument();
    expect(screen.getByText("Negotiation")).toBeInTheDocument();
    expect(writes).toEqual([]);
    await user.click(press("Confirm"));
    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });

  it("asks again if the record was renamed while the card was waiting", async () => {
    const now = {
      ...MOVE,
      title: "Move Renewal 2027 to Won",
      record: { ...MOVE.record, name: "Renewal 2027" },
    };
    const { user, writes } = await start({ answer: proposing(MOVE), preview: { body: now } });
    await user.type(box(), "Renewal is won{Enter}");
    await card();
    await user.click(press("Confirm"));
    expect(await screen.findByText(/This record has changed/)).toBeInTheDocument();
    expect(screen.getByText("Move Renewal 2027 to Won")).toBeInTheDocument();
    expect(writes).toEqual([]);
  });

  it("can't be confirmed once the record is deleted", async () => {
    const preview = { status: 404, body: { detail: "That deal doesn't exist." } };
    const { user, writes } = await start({ answer: proposing(MOVE), preview });
    await user.type(box(), "Renewal is won{Enter}");
    await card();
    await user.click(press("Confirm"));
    expect(await screen.findByText("That deal doesn't exist.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm" })).not.toBeInTheDocument();
    expect(writes).toEqual([]);
  });

  it("gives the reason if saving fails, and can be tried again", async () => {
    const save = { status: 500, body: { detail: "Something went wrong." } };
    const { user } = await start({ answer: proposing(MOVE), save });
    await user.type(box(), "Renewal is won{Enter}");
    await card();
    await user.click(press("Confirm"));
    expect(await screen.findByText("Something went wrong.")).toBeInTheDocument();
    expect(press("Confirm")).toBeEnabled();
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("isn't saved if the person signs out while it's being checked", async () => {
    const { user, writes, unmount } = await start({ answer: proposing(MOVE) });
    await user.type(box(), "Renewal is won{Enter}");
    await card();
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const reply = globalThis.fetch;
    globalThis.fetch = (...args) => held.then(() => reply(...args));
    await user.click(press("Confirm"));
    unmount();
    await act(async () => {
      release();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(writes).toEqual([]);
  });
});
