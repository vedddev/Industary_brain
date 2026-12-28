import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowPathIcon, CheckIcon, ClipboardIcon, DocumentTextIcon, FunnelIcon, UserIcon } from "@heroicons/react/24/outline";
import { CITE_PREFIX, linkCitations } from "../utils/citations";
import { tagNames } from "../utils/tags";
import TypingIndicator from "./TypingIndicator";

const fileName = (source) => source.file?.split(/[\\/]/).pop() || "Document";
const place = (source) => `${fileName(source)}${source.page ? ` · page ${source.page}` : ""}`;

function Answer({ content, sources, onOpen }) {
  const plugins = useMemo(() => [remarkGfm, [linkCitations, { known: new Set(sources.map((source) => source.index)) }]], [sources]);
  const components = {
    p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
    ul: ({ children }) => <ul className="ml-5 list-disc space-y-1">{children}</ul>,
    ol: ({ children }) => <ol className="ml-5 list-decimal space-y-1">{children}</ol>,
    table: ({ children }) => <div className="answer-table"><table>{children}</table></div>,
    code: ({ children }) => <code className="rounded bg-[var(--color-green-soft)] px-1 py-0.5 text-xs">{children}</code>,
    a: ({ href, children }) => {
      const source = href?.startsWith(CITE_PREFIX) && sources.find(({ index }) => index === Number(href.slice(CITE_PREFIX.length)));
      if (!source) return <a href={href} target="_blank" rel="noreferrer" className="text-[var(--color-primary)] underline">{children}</a>;
      if (!source.doc) return <span title={place(source)}>{children}</span>;
      return <button type="button" onClick={() => onOpen(source)} title={place(source)} aria-label={`Source ${source.index}: ${place(source)}`} className="citation">{source.index}</button>;
    },
  };
  return <ReactMarkdown remarkPlugins={plugins} components={components}>{content}</ReactMarkdown>;
}

function SourceCard({ source, onOpen }) {
  const text = (
    <>
      <strong className="block font-semibold">{`[${source.index}] ${place(source)}`}</strong>
      {source.content && <span className="mt-1 line-clamp-2 text-[var(--color-muted)]">{source.content}</span>}
      {source.doc_id && !source.doc && <span className="mt-1 block text-[var(--color-muted)]">This document is no longer in your workspace.</span>}
    </>
  );
  return source.doc
    ? <button type="button" onClick={() => onOpen(source)} className="source-card">{text}</button>
    : <div className="source-card">{text}</div>;
}

const actionClass = "inline-flex items-center gap-1 text-xs text-[var(--color-muted)] hover:text-[var(--color-primary)]";

/** `onOpenSource` receives { doc, page, passage } when someone follows a citation. */
export default function MessageBubble({ message, documents, onOpenSource, onRegenerate }) {
  const [copied, setCopied] = useState(false);
  const user = message.role === "user";
  const done = message.status === "done";
  // Only what the answer itself cites. Listing other matches as sources would suggest support that is not there.
  const sources = useMemo(() => (message.sources ?? [])
    .map((source, i) => ({ ...source, index: source.index ?? i + 1, doc: source.doc_id ? documents?.find((doc) => doc.doc_id === source.doc_id) : undefined }))
    .filter((source) => source.cited && message.grounded !== false), [message.sources, message.grounded, documents]);
  const open = ({ doc, page, passage, content }) => onOpenSource?.({ doc, page, passage: passage || content });
  const scope = tagNames(message.scope);
  const copy = async () => { await navigator.clipboard.writeText(message.content || ""); setCopied(true); setTimeout(() => setCopied(false), 1400); };

  return (
    <motion.article initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex gap-3 ${user ? "justify-end" : ""}`}>
      <span className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${user ? "order-2 bg-[var(--color-warning)] text-[var(--color-copper)]" : "bg-[var(--color-green-soft)] text-[var(--color-primary)]"}`}>{user ? <UserIcon className="h-4 w-4" /> : <DocumentTextIcon className="h-4 w-4" />}</span>
      <div className={`min-w-0 max-w-[88%] sm:max-w-[78%] ${user ? "order-1" : ""}`}>
        <p className="mb-1 text-xs font-semibold text-[var(--color-muted)]">{user ? "You" : "Knowledge workspace"}</p>
        <div className={`rounded-lg border px-4 py-3 text-sm leading-7 ${user ? "border-[#ead8cb] bg-[var(--color-warning)]" : "border-[var(--color-border)] bg-white"}`}>
          {message.status === "typing" && <TypingIndicator />}
          {user && <p className="whitespace-pre-wrap">{message.content}</p>}
          {!user && message.status !== "typing" && <Answer content={message.content} sources={sources} onOpen={open} />}
          {sources.length > 0 && (
            <div className="mt-4 grid gap-2 border-t border-[var(--color-border)] pt-3">
              <p className="text-xs font-semibold text-[var(--color-muted)]">Sources</p>
              {sources.map((source) => <SourceCard key={source.index} source={source} onOpen={open} />)}
            </div>
          )}
          {!user && done && message.grounded !== false && !sources.length && <p className="mt-3 border-t border-[var(--color-border)] pt-3 text-xs leading-5 text-[var(--color-muted)]">This answer does not name a source. Check it against your documents before relying on it.</p>}
        </div>
        {scope.length > 0 && <p className="mt-1.5 flex items-center gap-1 text-xs text-[var(--color-muted)]"><FunnelIcon className="h-3.5 w-3.5 shrink-0" />{`Only documents tagged ${scope.join(", ")}`}</p>}
        {!user && message.status !== "typing" && (
          <div className="mt-1.5 flex gap-3">
            <button type="button" onClick={copy} className={actionClass}>{copied ? <CheckIcon className="h-3.5 w-3.5" /> : <ClipboardIcon className="h-3.5 w-3.5" />}{copied ? "Copied" : "Copy response"}</button>
            {onRegenerate && <button type="button" onClick={onRegenerate} className={actionClass}><ArrowPathIcon className="h-3.5 w-3.5" />Regenerate</button>}
          </div>
        )}
      </div>
    </motion.article>
  );
}
