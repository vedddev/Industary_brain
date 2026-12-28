import { useState } from "react";
import { motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowPathIcon, CheckIcon, ClipboardIcon, DocumentTextIcon, UserIcon } from "@heroicons/react/24/outline";
import TypingIndicator from "./TypingIndicator";

const numbered = (sources = []) => sources.map((source, i) => ({ ...source, index: source.index ?? i + 1 }));

/** Cited sources; for answers without citations, the closest matches. */
function visibleSources({ sources, grounded }) {
  const all = numbered(sources);
  const cited = all.filter((source) => source.cited);
  if (cited.length) return cited;
  return grounded === false ? [] : all.slice(0, 3);
}

export default function MessageBubble({ message, onRegenerate }) {
  const sources = visibleSources(message);
  const user = message.role === "user"; const [copied, setCopied] = useState(false);
  const copy = async () => { await navigator.clipboard.writeText(message.content || ""); setCopied(true); setTimeout(() => setCopied(false), 1400); };
  return <motion.article initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex gap-3 ${user ? "justify-end" : ""}`}><span className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${user ? "order-2 bg-[var(--color-warning)] text-[var(--color-copper)]" : "bg-[var(--color-green-soft)] text-[var(--color-primary)]"}`}>{user ? <UserIcon className="h-4 w-4" /> : <DocumentTextIcon className="h-4 w-4" />}</span><div className={`min-w-0 max-w-[88%] sm:max-w-[78%] ${user ? "order-1" : ""}`}><p className="mb-1 text-xs font-semibold text-[var(--color-muted)]">{user ? "You" : "Knowledge workspace"}</p><div className={`rounded-lg border px-4 py-3 text-sm leading-7 ${user ? "border-[#ead8cb] bg-[var(--color-warning)]" : "border-[var(--color-border)] bg-white"}`}>{message.status === "typing" ? <TypingIndicator /> : user ? <p className="whitespace-pre-wrap">{message.content}</p> : <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>, ul: ({ children }) => <ul className="ml-5 list-disc space-y-1">{children}</ul>, ol: ({ children }) => <ol className="ml-5 list-decimal space-y-1">{children}</ol>, code: ({ children }) => <code className="rounded bg-[var(--color-green-soft)] px-1 py-0.5 text-xs">{children}</code>, a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer" className="text-[var(--color-primary)] underline">{children}</a> }}>{message.content}</ReactMarkdown>}{!user && sources.length > 0 && <div className="mt-4 border-t border-[var(--color-border)] pt-3"><p className="eyebrow mb-2">Sources</p>{sources.map((source) => <div key={source.index} className="mb-2 rounded-md bg-[var(--color-green-soft)] px-3 py-2 text-xs"><strong>{`[${source.index}] ${source.file?.split(/[\\/]/).pop() || "Document"}${source.page ? ` · page ${source.page}` : ""}`}</strong>{source.content && <p className="mt-1 line-clamp-2 text-[var(--color-muted)]">{source.content}</p>}</div>)}</div>}</div>{!user && message.status !== "typing" && <button type="button" onClick={copy} className="mt-1.5 inline-flex items-center gap-1 text-xs text-[var(--color-muted)] hover:text-[var(--color-primary)]">{copied ? <CheckIcon className="h-3.5 w-3.5" /> : <ClipboardIcon className="h-3.5 w-3.5" />}{copied ? "Copied" : "Copy response"}</button>}{!user && message.status !== "typing" && onRegenerate && <button type="button" onClick={onRegenerate} className="ml-3 mt-1.5 inline-flex items-center gap-1 text-xs text-[var(--color-muted)] hover:text-[var(--color-primary)]"><ArrowPathIcon className="h-3.5 w-3.5" />Regenerate</button>}</div></motion.article>;
}
