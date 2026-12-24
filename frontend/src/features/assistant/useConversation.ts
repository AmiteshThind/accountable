import { format } from "date-fns";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, errorMessage } from "../../shared/api/client";
import { useSave } from "../../shared/api/hooks";
import { isSameChange, toHistory, toRequestBody } from "./messages";
import type { AssistantReply, Change, ChangeItem, Item, RecordRef } from "./types";

const CHANGED = "This record has changed. Check the new values, then confirm again.";

interface Saved {
  id: number;
  name?: string;
}

/** The conversation, kept in memory only, so a reload or signing out drops it (C2). */
export function useConversation() {
  const [items, setItems] = useState<Item[]>([]);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState<AbortController | null>(null);
  const nextId = useRef(1);
  const current = useRef<AbortController | null>(null);
  const isOpen = useRef(true);
  const save = useSave(({ method, path, body }: Change["request"]) =>
    method === "POST" ? api.post<Saved>(path, body) : api.patch<Saved>(path, body),
  );

  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
      current.current?.abort();
    };
  }, []);

  const isSaving = items.some((item) => item.kind === "change" && item.state === "saving");

  function settle(id: number, changes: Partial<ChangeItem>) {
    setItems((all) =>
      all.map((item) => (item.id === id && item.kind === "change" ? { ...item, ...changes } : item)),
    );
  }

  async function send() {
    const text = draft.trim();
    if (!text || asking || isSaving) return;
    // A new message drops a change that's still waiting (C11).
    const earlier = items.map((item) =>
      item.kind === "change" && item.state === "waiting" ? { ...item, state: "cancelled" as const } : item,
    );
    const asked = [...earlier, { id: nextId.current++, kind: "question" as const, text }];
    const controller = new AbortController();
    current.current = controller;
    setItems(asked);
    setDraft("");
    setProblem(null);
    setAsking(controller);
    try {
      const body = { messages: toHistory(asked), now: format(new Date(), "yyyy-MM-dd'T'HH:mm:ss") };
      const reply = await api.post<AssistantReply>("/assistant", body, controller.signal);
      if (controller.signal.aborted) return;
      setItems([...asked, toItem(nextId.current++, reply)]);
    } catch (error) {
      if (controller.signal.aborted) return;
      // Puts the question back in the box, so it can be sent again (C21).
      setItems(earlier);
      setDraft(text);
      setProblem(errorMessage(error));
    }
    setAsking(null);
  }

  function stop() {
    asking?.abort();
    setAsking(null);
    const last = items.at(-1);
    if (last?.kind !== "question") return;
    setItems(items.slice(0, -1));
    setDraft(last.text);
  }

  function startAgain() {
    asking?.abort();
    setAsking(null);
    setItems([]);
    setDraft("");
    setProblem(null);
  }

  async function confirm({ id, change }: ChangeItem) {
    settle(id, { state: "saving", notice: undefined });
    try {
      const { tool, arguments: args } = change;
      const now = await api.post<Change>("/assistant/preview", { tool, arguments: args });
      if (!isOpen.current) return; // signed out while checking, so the next person mustn't save it
      if (!isSameChange(change, now)) {
        settle(id, { state: "waiting", change: now, notice: CHANGED });
        return;
      }
      const saved = await save.mutateAsync({ ...change.request, body: toRequestBody(change.request.body) });
      settle(id, { state: "saved", saved: savedRecord(change, saved) });
    } catch (error) {
      const isGone = error instanceof ApiError && error.status === 404;
      settle(id, { state: isGone ? "gone" : "waiting", notice: errorMessage(error) });
    }
  }

  return {
    items,
    draft,
    setDraft,
    problem,
    isAsking: asking !== null,
    isSaving,
    send,
    stop,
    startAgain,
    confirm,
    cancel: (id: number) => settle(id, { state: "cancelled", notice: undefined }),
  };
}

export type Conversation = ReturnType<typeof useConversation>;

function toItem(id: number, reply: AssistantReply): Item {
  if (reply.change) return { id, kind: "change", change: reply.change, state: "waiting" };
  return { id, kind: "answer", text: reply.text ?? "", records: reply.records };
}

function savedRecord({ record }: Change, saved: Saved): RecordRef {
  // Only a new record has no ID yet. An activity links to the contact or deal it's on.
  return { kind: record.kind, id: record.id ?? saved.id, name: saved.name ?? record.name };
}
