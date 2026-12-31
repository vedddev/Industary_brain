import { useEffect, useRef } from "react";
import MessageBubble from "./MessageBubble";
import Suggestions from "./Suggestions";

/** `focusId` is a question to show first; otherwise the latest one is in view. */
export default function ChatWindow({ messages, focusId, documents = [], onSelectSuggestion, onOpenDocuments, onOpenSource, onOpenSettings, onRegenerate, isLoading }) {
  const shownQuestion = useRef(null);
  const empty = messages.length === 0;

  useEffect(() => {
    // The short answer comes right under the question, so that is what should be in view.
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!empty) shownQuestion.current?.scrollIntoView?.({ behavior: calm ? "auto" : "smooth", block: "start" });
  }, [messages, isLoading, empty, focusId]);

  if (empty) return (
    <div className="mx-auto w-full max-w-[916px] px-4 py-10 md:px-7 md:py-14">
      <h2 className="section-title">{documents.length ? "What would you like to know?" : "Add a document first"}</h2>
      <p className="mt-2 leading-6 text-[var(--color-muted)]">{documents.length ? "Ask in your own words, or start from one of these." : "Answers come only from your own files, so there is nothing to ask about yet."}</p>
      <div className="mt-6">
        {documents.length
          ? <Suggestions onSelect={onSelectSuggestion} />
          : <button type="button" onClick={onOpenDocuments} className="button-primary">Go to documents</button>}
      </div>
    </div>
  );

  const shownId = (messages.find((message) => message.id === focusId) ?? messages.findLast((message) => message.role === "user"))?.id;
  const lastAssistantId = messages.findLast((message) => message.role === "assistant")?.id;
  return (
    <div role="log" aria-label="Conversation" className="mx-auto flex w-full max-w-[916px] flex-col gap-4 px-4 py-6 md:px-7 md:py-8">
      {messages.map((message) => (
        <MessageBubble key={message.id} ref={message.id === shownId ? shownQuestion : undefined} message={message} documents={documents} onOpenSource={onOpenSource} onOpenSettings={onOpenSettings} onRegenerate={message.id === lastAssistantId && !isLoading ? onRegenerate : undefined} />
      ))}
    </div>
  );
}
