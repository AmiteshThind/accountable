import type { Change, ChangeItem, ChatMessage, Item } from "./types";

export const MAX_MESSAGE = 2_000;
const MAX_HISTORY = 20;

const OUTCOMES: Record<ChangeItem["state"], string> = {
  waiting: "It hasn't been confirmed.",
  saving: "It's being saved.",
  saved: "The person confirmed it and it was saved.",
  cancelled: "It was cancelled and nothing was saved.",
  gone: "The record had been deleted, so nothing was saved.",
};

function toMessage(item: Item): ChatMessage {
  if (item.kind === "question") return { role: "user", text: item.text };
  if (item.kind === "answer") return { role: "assistant", text: item.text, records: item.records };
  const { kind, id, name } = item.change.record;
  const record = item.saved ?? (id === null ? null : { kind, id, name });
  return {
    role: "assistant",
    text: `(Showed a card: ${item.change.title}. ${OUTCOMES[item.state]})`,
    records: record ? [record] : [],
  };
}

/** The latest messages, as the model gets them (C3). */
export function toHistory(items: Item[]): ChatMessage[] {
  return items.slice(-MAX_HISTORY).map(toMessage);
}

/** Whether confirming would still do exactly what the card shows (C13). */
export function isSameChange(shown: Change, now: Change): boolean {
  const everything = ({ title, about, fields, record, request }: Change) =>
    JSON.stringify([title, about, fields, record, request]);
  return everything(shown) === everything(now);
}

/** Activity times come in the person's local time, or empty for now. The API takes UTC. */
export function toRequestBody(body: Record<string, unknown>, now = new Date()): Record<string, unknown> {
  if (!("occurred_at" in body)) return body;
  const time = typeof body.occurred_at === "string" ? new Date(body.occurred_at) : now;
  return { ...body, occurred_at: time.toISOString() };
}
