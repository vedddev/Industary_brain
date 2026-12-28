import { useEffect, useRef } from "react";
import { AnimatePresence } from "framer-motion";
import MessageBubble from "./MessageBubble";
import SuggestionCards from "./SuggestionCards";

export default function ChatWindow({ messages, documents = [], onSelectSuggestion, onOpenDocuments, onOpenSource, onRegenerate, isLoading }) {
  const bottomRef = useRef(null);
  const empty = messages.length === 0;

  useEffect(() => {
    if (!empty) bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isLoading, empty]);

  if (empty) return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-7 lg:py-16">
      <h2 className="text-2xl font-semibold tracking-[-0.025em]">{documents.length ? "What would you like to know?" : "Add a document first"}</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--color-muted)]">{documents.length ? "Ask in your own words, or start from one of these." : "Answers come only from your own files, so there is nothing to ask about yet."}</p>
      <div className="mt-6">
        {documents.length
          ? <SuggestionCards onSelect={onSelectSuggestion} />
          : <button type="button" onClick={onOpenDocuments} className="button-primary">Go to documents</button>}
      </div>
    </div>
  );

  const lastAssistantId = messages.findLast((message) => message.role === "assistant")?.id;
  return (
    <div role="log" aria-label="Conversation" className="mx-auto flex w-full max-w-4xl flex-col gap-7 px-4 py-7 sm:px-7">
      <AnimatePresence initial={false}>
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} documents={documents} onOpenSource={onOpenSource} onRegenerate={message.id === lastAssistantId && !isLoading ? onRegenerate : undefined} />
        ))}
      </AnimatePresence>
      <div ref={bottomRef} />
    </div>
  );
}
