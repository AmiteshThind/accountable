// What the assistant's API sends and takes.

export type RecordKind = "organization" | "contact" | "deal";

export interface RecordRef {
  kind: RecordKind;
  id: number;
  name: string;
}

export interface CardField {
  label: string;
  kind: "text" | "money" | "percent" | "date" | "time" | "stage" | "status" | "activity" | "yes_no";
  before: string | number | boolean | null;
  after: string | number | boolean | null;
}

/** A change the assistant proposes: what the card shows, and what Confirm sends. */
export interface Change {
  tool: string;
  arguments: Record<string, unknown>;
  title: string;
  about?: string;
  fields: CardField[];
  record: { kind: RecordKind; id: number | null; name: string };
  request: { method: "POST" | "PATCH"; path: string; body: Record<string, unknown> };
}

export interface AssistantReply {
  text: string | null;
  records: RecordRef[];
  change: Change | null;
}

export type ChangeState = "waiting" | "saving" | "saved" | "cancelled" | "gone";

export type Item =
  | { id: number; kind: "question"; text: string }
  | { id: number; kind: "answer"; text: string; records: RecordRef[] }
  | { id: number; kind: "change"; change: Change; state: ChangeState; notice?: string; saved?: RecordRef };

export type ChangeItem = Extract<Item, { kind: "change" }>;

export interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  records?: RecordRef[];
}
