import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowTopRightOnSquareIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { getApiError, getDocumentPreview } from "../api/chatApi";
import { documentDetails } from "../utils/documents";
import { findPassage, markPieces } from "../utils/passage";
import Modal from "./Modal";
import PassageNotFound from "./PassageNotFound";

const PdfPages = lazy(() => import("./PdfPages")); // the PDF library is large: load it on demand

const Opening = () => <p role="status" className="grid h-full place-items-center text-sm text-[var(--color-muted)]">Opening the document…</p>;

function TextFile({ name, text, truncated, passage }) {
  const markRef = useRef(null);
  const pieces = useMemo(() => markPieces(text, passage ? findPassage(text, passage) : []), [text, passage]);
  const first = pieces.findIndex((piece) => piece.marked);
  useEffect(() => { markRef.current?.scrollIntoView?.({ block: "center" }); }, [pieces]);
  return (
    <div className="flex h-full flex-col">
      {passage && first < 0 && <PassageNotFound passage={passage} />}
      <div tabIndex={0} role="region" aria-label={`Text of ${name}`} className="min-h-0 flex-1 overflow-y-auto bg-[var(--color-surface)] p-5">
        {truncated && <p className="mb-4 text-sm font-medium">This file is long, so only the first part is shown.</p>}
        <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6">
          {pieces.map((piece, i) => (piece.marked ? <mark key={i} ref={i === first ? markRef : undefined}>{piece.text}</mark> : piece.text))}
        </pre>
      </div>
    </div>
  );
}

/** Opens a document. With `page` and `passage` it goes to a cited passage and marks it. */
export default function DocumentPreview({ doc, page, passage, onClose }) {
  const [preview, setPreview] = useState({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let url;
    setPreview({ status: "loading" });
    getDocumentPreview(doc, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data instanceof Blob) {
          url = URL.createObjectURL(data);
          setPreview({ status: "pdf", url, blob: data });
        } else setPreview({ status: "text", ...data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setPreview({ status: "error", message: getApiError(error, "The preview could not be loaded.") });
      });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [doc, attempt]);

  return (
    <Modal labelledBy="preview-title" onClose={onClose} className="max-w-4xl">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="preview-title" className="truncate text-lg font-semibold tracking-tight" title={doc.name}>{doc.name}</h2>
          <p className="mt-0.5 text-xs text-[var(--color-muted)]">{passage ? `Cited passage${page ? `, page ${page}` : ""}` : documentDetails(doc)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {preview.status === "pdf" && <a href={`${preview.url}${page ? `#page=${page}` : ""}`} target="_blank" rel="noreferrer" aria-label="Open in new tab" className="button-secondary"><ArrowTopRightOnSquareIcon className="h-4 w-4" /><span className="hidden sm:inline">Open in new tab</span></a>}
          <button type="button" onClick={onClose} aria-label="Close preview" className="icon-button"><XMarkIcon className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="mt-4 h-[68dvh] overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-background)]">
        {preview.status === "loading" && <Opening />}
        {preview.status === "error" && (
          <div role="alert" className="grid h-full place-content-center justify-items-center gap-4 p-6 text-center text-sm">
            <p>{preview.message}</p>
            <button type="button" onClick={() => setAttempt((count) => count + 1)} className="button-secondary">Try again</button>
          </div>
        )}
        {preview.status === "pdf" && <Suspense fallback={<Opening />}><PdfPages blob={preview.blob} page={page || 1} passage={passage} name={doc.name} /></Suspense>}
        {preview.status === "text" && <TextFile name={doc.name} text={preview.text} truncated={preview.truncated} passage={passage} />}
      </div>
    </Modal>
  );
}
