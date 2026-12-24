import { MessageSquare } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "../../shared/ui/Button";
import styles from "./assistant.module.css";
import { AssistantPanel } from "./AssistantPanel";
import { useConversation } from "./useConversation";

/** The top bar's button and the panel it opens. The conversation outlives closing the panel (C1, C2). */
export function Assistant() {
  const [isOpen, setIsOpen] = useState(false);
  const conversation = useConversation();
  const opener = useRef<HTMLDivElement>(null);
  const panelId = useId();

  function close() {
    setIsOpen(false);
    opener.current?.querySelector("button")?.focus();
  }

  return (
    <>
      <div ref={opener}>
        <Button
          icon={<MessageSquare aria-hidden="true" />}
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          onClick={() => (isOpen ? close() : setIsOpen(true))}
        >
          <span className={styles.openerLabel}>Assistant</span>
        </Button>
      </div>
      {isOpen && <AssistantPanel id={panelId} conversation={conversation} onClose={close} />}
    </>
  );
}
