import { RotateCcw, X } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { Button, IconButton } from "../../shared/ui/Button";
import styles from "./assistant.module.css";
import { ChangeCard } from "./ChangeCard";
import { MAX_MESSAGE } from "./messages";
import { RecordLinks } from "./RecordLinks";
import type { ChangeItem, Item } from "./types";
import type { Conversation } from "./useConversation";

const EXAMPLES = ["Which deals close this month?", "What makes a deal late?", "Log a call with a contact"];

interface AssistantPanelProps {
  id: string;
  conversation: Conversation;
  onClose: () => void;
}

export function AssistantPanel({ id, conversation, onClose }: AssistantPanelProps) {
  const { items, draft, setDraft, problem, isAsking, isSaving } = conversation;
  const panel = useRef<HTMLElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => box.current?.focus(), []);
  useEffect(() => {
    // Only from inside the panel, so Esc still belongs to an open dialog.
    const element = panel.current;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    element?.addEventListener("keydown", onKeyDown);
    return () => element?.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [items, isAsking, problem]);

  function onBoxKeyDown(event: KeyboardEvent) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void conversation.send();
  }

  // The card's buttons go once it's settled, so the focus moves somewhere useful.
  async function confirm(item: ChangeItem) {
    await conversation.confirm(item);
    box.current?.focus();
  }
  function cancel(item: ChangeItem) {
    conversation.cancel(item.id);
    box.current?.focus();
  }

  function fillBox(text: string) {
    setDraft(text);
    box.current?.focus();
  }

  return (
    <section ref={panel} id={id} className={styles.panel} aria-label="Assistant" data-assistant-panel>
      <header className={styles.header}>
        <h2>Assistant</h2>
        <IconButton label="New conversation" onClick={conversation.startAgain} disabled={isSaving}>
          <RotateCcw size={16} aria-hidden="true" />
        </IconButton>
        <IconButton label="Close" onClick={onClose}>
          <X size={16} aria-hidden="true" />
        </IconButton>
      </header>

      <div
        ref={log}
        className={styles.log}
        role="log"
        aria-label="Conversation"
        tabIndex={items.length > 0 ? 0 : undefined}
      >
        {items.length === 0 && !problem && (
          <div className={styles.empty}>
            <p>Ask about your deals, or how something works.</p>
            {EXAMPLES.map((example) => (
              <Button key={example} size="small" onClick={() => fillBox(example)}>
                {example}
              </Button>
            ))}
          </div>
        )}
        {items.map((item) => (
          <Message key={item.id} item={item} onConfirm={(change) => void confirm(change)} onCancel={cancel} />
        ))}
        {isAsking && (
          <p className={styles.waiting}>
            <span className={styles.spinner} aria-hidden="true" />
            Working on it
          </p>
        )}
        {problem && <p className={styles.problem}>{problem}</p>}
      </div>

      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void conversation.send();
        }}
      >
        <textarea
          ref={box}
          className={styles.box}
          aria-label="Message"
          placeholder="Ask a question or describe a change"
          rows={1}
          maxLength={MAX_MESSAGE}
          value={draft}
          readOnly={isAsking}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onBoxKeyDown}
        />
        {isAsking ? (
          // The keys keep these as two buttons. As one, it would turn into Send mid-click and submit.
          <Button key="stop" onClick={conversation.stop}>
            Stop
          </Button>
        ) : (
          <Button key="send" type="submit" variant="primary" disabled={!draft.trim() || isSaving}>
            Send
          </Button>
        )}
      </form>
      <p className={styles.notice}>
        Answers can be wrong. Your questions and the records they need go to an outside AI service.
      </p>
    </section>
  );
}

interface MessageProps {
  item: Item;
  onConfirm: (item: ChangeItem) => void;
  onCancel: (item: ChangeItem) => void;
}

function Message({ item, onConfirm, onCancel }: MessageProps) {
  if (item.kind === "question") return <p className={styles.question}>{item.text}</p>;
  if (item.kind === "change") {
    return <ChangeCard item={item} onConfirm={() => onConfirm(item)} onCancel={() => onCancel(item)} />;
  }
  return (
    <div className={styles.answer}>
      <p>{item.text}</p>
      <RecordLinks records={item.records} />
    </div>
  );
}
