import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowPathIcon, CheckIcon, ClipboardIcon, DocumentTextIcon, ExclamationCircleIcon, FunnelIcon } from "@heroicons/react/24/outline";
import { CITE_PREFIX, linkCitations } from "../utils/citations";
import { copyText } from "../utils/clipboard";
import { tagNames } from "../utils/tags";
import AnswerLoading from "./AnswerLoading";

const LEAD_LIMIT = 280; // a longer first paragraph is not a short answer

const fileName = (source) => source.file?.split(/[\\/]/).pop() || "Document";
const place = (source) => `${fileName(source)}${source.page ? `, page ${source.page}` : ""}`;
const pageLabel = (source) => (source.page ? `Page ${source.page}` : "Open");

/** The answer's markdown. A short first paragraph is the short answer and stands out. */
function Answer({ content, sources, onOpen }) {
  const plugins = useMemo(() => [remarkGfm, [linkCitations, { known: new Set(sources.map((source) => source.index)) }]], [sources]);
  const components = {
    table: ({ children }) => <div className="answer-table"><table>{children}</table></div>,
    a: ({ href, children }) => {
      const source = href?.startsWith(CITE_PREFIX) && sources.find(({ index }) => index === Number(href.slice(CITE_PREFIX.length)));
      if (!source) return <a href={href} target="_blank" rel="noreferrer" className="text-[var(--color-primary-hover)] underline">{children}</a>;
      if (!source.doc) return <span title={place(source)}>{children}</span>;
      return <button type="button" onClick={() => onOpen(source)} title={place(source)} aria-label={`Source ${source.index}: ${place(source)}`} className="citation">{source.index}</button>;
    },
  };
  return (
    <div className="answer" data-lead={content.trim().split(/\n\s*\n/)[0].length <= LEAD_LIMIT}>
      <ReactMarkdown remarkPlugins={plugins} components={components}>{content}</ReactMarkdown>
    </div>
  );
}

/** The pages an answer cites, one line per document. The numbers are those in the answer. */
function Sources({ sources, onOpen }) {
  const files = new Map();
  for (const source of sources) {
    const id = source.doc_id ?? fileName(source);
    files.set(id, [...(files.get(id) ?? []), source]);
  }
  return (
    <section aria-label="Sources" className="sources">
      <h3 className="text-sm text-[var(--color-muted)]">Where this answer comes from</h3>
      {[...files].map(([id, cited]) => (
        <div key={id} className="source-file">
          <span className="flex min-w-0 items-center gap-2"><DocumentTextIcon className="h-5 w-5 shrink-0 text-[var(--color-muted)]" /><span className="truncate font-medium" title={fileName(cited[0])}>{fileName(cited[0])}</span></span>
          {cited[0].doc
            ? <span className="flex flex-wrap gap-2">{cited.map((source) => <button key={source.index} type="button" onClick={() => onOpen(source)} aria-label={`${pageLabel(source)} in ${fileName(source)}, source ${source.index}`} className="source-page"><span className="source-number">{source.index}</span>{pageLabel(source)}</button>)}</span>
            : <span className="text-sm text-[var(--color-progress)]">{cited[0].doc_id ? "This document is no longer in your workspace." : cited.map(pageLabel).join(", ")}</span>}
        </div>
      ))}
    </section>
  );
}

function Question({ ref, message }) {
  const scope = tagNames(message.scope);
  return (
    <article ref={ref} className="question">
      <h2 className="section-title whitespace-pre-wrap break-words">{message.content}</h2>
      {scope.length > 0 && <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[var(--color-muted)]"><FunnelIcon className="h-4 w-4 shrink-0" />{`Only documents tagged ${scope.join(", ")}`}</p>}
    </article>
  );
}

function Failure({ message, onRetry, onOpenSettings }) {
  const reason = message.content.replace(/^Unable to answer this question: /, ""); // saved by an earlier version
  return (
    <article role="alert" className="card px-5 py-4 md:px-6 md:py-5">
      <h3 className="flex items-center gap-2 font-semibold text-[var(--color-danger)]"><ExclamationCircleIcon className="h-5 w-5 shrink-0" />No answer this time</h3>
      <p className="mt-1.5">{reason}</p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        {onRetry && <button type="button" onClick={onRetry} className="button-primary"><ArrowPathIcon className="h-4 w-4" />Try again</button>}
        {/API key/i.test(reason) && onOpenSettings && <button type="button" onClick={onOpenSettings} className="button-secondary">Check your key</button>}
      </div>
    </article>
  );
}

/** One question, or one answer with its sources. `onOpenSource` receives { doc, page, passage }. */
export default function MessageBubble({ ref, message, documents, onOpenSource, onOpenSettings, onRegenerate }) {
  const [copied, setCopied] = useState(false);
  // Only what the answer itself cites. Listing other matches as sources would suggest support that is not there.
  const sources = useMemo(() => (message.sources ?? [])
    .map((source, i) => ({ ...source, index: source.index ?? i + 1, doc: source.doc_id ? documents?.find((doc) => doc.doc_id === source.doc_id) : undefined }))
    .filter((source) => source.cited && message.grounded !== false), [message.sources, message.grounded, documents]);
  if (message.role === "user") return <Question ref={ref} message={message} />;
  if (message.status === "typing") return <AnswerLoading />;
  if (message.status === "error") return <Failure message={message} onRetry={onRegenerate} onOpenSettings={onOpenSettings} />;

  const open = ({ doc, page, passage, content }) => onOpenSource?.({ doc, page, passage: passage || content });
  const copy = async () => { await copyText(message.content || ""); setCopied(true); setTimeout(() => setCopied(false), 1400); };
  const missing = message.status === "done" && message.grounded === false;

  return (
    <article>
      <div className="card px-5 py-4 md:px-6 md:py-5">
        {missing && <h3 className="mb-1.5 font-semibold text-[var(--color-progress)]">Not found in your documents</h3>}
        <Answer content={message.content} sources={sources} onOpen={open} />
        {missing && <p className="mt-2 text-sm text-[var(--color-muted)]">Try other words, or add a document that covers this.</p>}
        {message.status === "done" && !missing && !sources.length && <p className="mt-4 border-t border-[var(--color-border)] pt-3 text-sm text-[var(--color-muted)]">This answer does not name a source. Check it against your documents before relying on it.</p>}
        {sources.length > 0 && <Sources sources={sources} onOpen={open} />}
      </div>
      <div className="mt-2 flex gap-1">
        <button type="button" onClick={copy} className="message-action">{copied ? <CheckIcon className="h-4 w-4" /> : <ClipboardIcon className="h-4 w-4" />}{copied ? "Copied" : "Copy answer"}</button>
        {onRegenerate && <button type="button" onClick={onRegenerate} className="message-action"><ArrowPathIcon className="h-4 w-4" />Regenerate</button>}
      </div>
    </article>
  );
}
