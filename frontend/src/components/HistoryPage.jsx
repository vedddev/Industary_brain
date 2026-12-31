import { useState } from "react";
import { MagnifyingGlassIcon, TrashIcon } from "@heroicons/react/24/outline";
import { findConversations, matchingTurn, questionsOf } from "../utils/history";
import ConfirmDialog from "./ConfirmDialog";
import QuestionEntry from "./QuestionEntry";

const dateOf = ({ createdAt }) => {
  const date = new Date(createdAt);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
};

function details(chat) {
  const count = questionsOf(chat).length;
  return [dateOf(chat), `${count} ${count === 1 ? "question" : "questions"}`].filter(Boolean).join(" · ");
}

/** Past conversations, which are saved only in this browser. `onOpen` receives the conversation and the question to show. */
export default function HistoryPage({ chats, onOpen, onDelete, onAsk }) {
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState(null);
  const all = findConversations(chats);
  const shown = findConversations(chats, query);

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-6 sm:px-7 md:py-10">
      <h1 className="page-title max-md:sr-only">History</h1>
      <p className="text-[var(--color-muted)] md:mt-2">Your past questions, saved in this browser.</p>
      {all.length === 0 ? (
        <div className="card mt-6 px-5 py-10 text-center">
          <p>You have not asked anything yet.</p>
          <button type="button" onClick={onAsk} className="button-primary mt-4">Ask a question</button>
        </div>
      ) : (
        <>
          <label className="relative mt-5 block md:w-96">
            <span className="sr-only">Search past questions</span>
            <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search past questions" className="text-field pl-9" />
          </label>
          {shown.length === 0 && <p role="status" className="mt-6">No past questions match your search.</p>}
          <ul className="card mt-5 divide-y divide-[var(--color-border)]" hidden={!shown.length}>
            {shown.map((chat) => {
              const entry = matchingTurn(chat, query);
              return (
                <li key={chat.id} className="flex items-center gap-2 pr-2 md:pr-4">
                  <QuestionEntry entry={entry} note={details(chat)} onOpen={() => onOpen(chat.id, entry.id)} />
                  <button type="button" onClick={() => setDeleting(chat)} aria-label={`Delete conversation: ${questionsOf(chat)[0]}`} title="Delete" className="icon-button shrink-0"><TrashIcon className="h-4 w-4" /></button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {deleting && (
        <ConfirmDialog title="Delete this conversation?" confirmLabel="Delete conversation" onConfirm={() => onDelete(deleting.id)} onClose={() => setDeleting(null)}>
          {`"${questionsOf(deleting)[0]}" and its answers will be removed. This cannot be undone. Your documents are not affected.`}
        </ConfirmDialog>
      )}
    </div>
  );
}
