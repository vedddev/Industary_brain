import { useEffect, useState } from "react";
import { ArrowTopRightOnSquareIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { getApiError, getDocumentPreview } from "../api/chatApi";
import { documentDetails } from "../utils/documents";
import Modal from "./Modal";

/** Shows a PDF in the browser's own viewer, and the readable text of every other file type. */
export default function DocumentPreview({ doc, onClose }) {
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
          setPreview({ status: "pdf", url });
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
          <p className="mt-0.5 text-xs text-[var(--color-muted)]">{documentDetails(doc)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {preview.status === "pdf" && <a href={preview.url} target="_blank" rel="noreferrer" className="button-secondary"><ArrowTopRightOnSquareIcon className="h-4 w-4" />Open in new tab</a>}
          <button type="button" onClick={onClose} aria-label="Close preview" className="icon-button"><XMarkIcon className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="mt-4 h-[68dvh] overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-background)]">
        {preview.status === "loading" && <p role="status" className="grid h-full place-items-center text-sm text-[var(--color-muted)]">Opening the document…</p>}
        {preview.status === "error" && (
          <div role="alert" className="grid h-full place-content-center justify-items-center gap-4 p-6 text-center text-sm">
            <p>{preview.message}</p>
            <button type="button" onClick={() => setAttempt((count) => count + 1)} className="button-secondary">Try again</button>
          </div>
        )}
        {preview.status === "pdf" && <iframe src={preview.url} title={`Preview of ${doc.name}`} className="h-full w-full" />}
        {preview.status === "text" && (
          <div tabIndex={0} role="region" aria-label={`Text of ${doc.name}`} className="h-full overflow-y-auto bg-white p-5">
            {preview.truncated && <p className="mb-4 text-sm font-medium">This file is long, so only the first part is shown.</p>}
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6">{preview.text}</pre>
          </div>
        )}
      </div>
    </Modal>
  );
}
