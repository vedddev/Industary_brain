import { useState } from "react";
import { DocumentTextIcon, ExclamationTriangleIcon, EyeIcon, MagnifyingGlassIcon, TagIcon, TrashIcon } from "@heroicons/react/24/outline";
import { documentDetails, filterDocuments, typeLabel } from "../utils/documents";
import { tagNames, tagsInUse } from "../utils/tags";
import ConfirmDialog from "./ConfirmDialog";
import DocumentPreview from "./DocumentPreview";
import DocumentUpload from "./DocumentUpload";
import SuggestionCards from "./SuggestionCards";
import TagDialog from "./TagDialog";

const plural = (count) => `${count} ${count === 1 ? "document" : "documents"}`;
const NAMES_SHOWN = 5;

function Page({ children }) {
  return <div className="workspace-scroll mx-auto w-full max-w-5xl px-4 py-7 sm:px-7 lg:px-10 lg:py-10">{children}</div>;
}

function DocumentRow({ doc, selected, onSelect, onTag, onPreview, onDelete }) {
  return (
    <article className="document-row" data-selected={selected}>
      <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Select ${doc.name}`} className="checkbox" />
      <span className="icon-tile hidden h-9 w-9 shrink-0 sm:inline-flex"><DocumentTextIcon className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-sm font-medium" title={doc.name}>{doc.name}</h2>
        <p className="mt-0.5 text-xs text-[var(--color-muted)]">{documentDetails(doc)}</p>
        {(doc.sample || tagNames(doc.tags).length > 0) && (
          <ul aria-label="Tags" className="mt-2 flex flex-wrap gap-1.5">
            {doc.sample && <li className="tag tag-sample">Sample, not real</li>}
            {tagNames(doc.tags).map((name) => <li key={name} className="tag">{name}</li>)}
          </ul>
        )}
      </div>
      <div className="document-actions">
      <button type="button" onClick={onTag} aria-label={`Tag ${doc.name}`} title="Tags" className="icon-button"><TagIcon className="h-4 w-4" /></button>
      <button type="button" onClick={onPreview} aria-label={`Preview ${doc.name}`} title="Preview" className="icon-button"><EyeIcon className="h-4 w-4" /></button>
      <button type="button" onClick={onDelete} aria-label={`Delete ${doc.name}`} title="Delete" className="icon-button"><TrashIcon className="h-4 w-4" /></button>
      </div>
    </article>
  );
}

function DocumentList({ documents, onDeleteDocuments, onSaveTags }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [selected, setSelected] = useState(() => new Set());
  const [deleting, setDeleting] = useState(null);
  const [previewing, setPreviewing] = useState(null);
  const [tagging, setTagging] = useState(null);

  const types = [...new Set(documents.map(typeLabel))].sort();
  const activeType = types.includes(type) ? type : ""; // its last document may have been deleted
  const shown = filterDocuments(documents, { query, type: activeType });
  // Only documents on screen count, so a filter can never hide something about to be deleted.
  const chosen = shown.filter((doc) => selected.has(doc.id));
  const allChosen = shown.length > 0 && chosen.length === shown.length;

  const toggle = (docs, on) => setSelected((current) => {
    const next = new Set(current);
    for (const { id } of docs) { if (on) next.add(id); else next.delete(id); }
    return next;
  });

  return (
    <>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block sm:w-72">
          <span className="sr-only">Search documents</span>
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search documents" className="text-field pl-9" />
        </label>
        <div role="group" aria-label="File type" className="flex flex-wrap gap-2">
          {["", ...types].map((name) => <button key={name} type="button" aria-pressed={activeType === name} onClick={() => setType(name)} className="filter-chip">{name || "All types"}</button>)}
        </div>
      </div>

      {shown.length > 0 ? (
        <>
          <div className="mt-4 flex min-h-9 items-center justify-between gap-3 px-4">
            <label className="flex items-center gap-3 text-sm text-[var(--color-muted)]">
              <input type="checkbox" checked={allChosen} ref={(box) => { if (box) box.indeterminate = chosen.length > 0 && !allChosen; }} onChange={() => toggle(shown, !allChosen)} className="checkbox" />
              Select all shown
            </label>
            {chosen.length > 0 && <button type="button" onClick={() => setDeleting(chosen)} className="button-secondary text-red-700"><TrashIcon className="h-4 w-4" />{`Delete ${chosen.length} selected`}</button>}
          </div>
          <div className="mt-2 grid gap-2.5">
            {shown.map((doc) => <DocumentRow key={doc.id} doc={doc} selected={selected.has(doc.id)} onSelect={(event) => toggle([doc], event.target.checked)} onTag={() => setTagging(doc)} onPreview={() => setPreviewing(doc)} onDelete={() => setDeleting([doc])} />)}
          </div>
        </>
      ) : (
        <div className="mt-6 rounded-lg border border-dashed border-[var(--color-border-strong)] px-4 py-10 text-center text-sm">
          <p>No documents match your search.</p>
          <button type="button" onClick={() => { setQuery(""); setType(""); }} className="button-secondary mt-4">Clear search and filters</button>
        </div>
      )}

      {deleting && (
        <ConfirmDialog title={`Delete ${deleting.length === 1 ? "this document" : plural(deleting.length)}?`} confirmLabel="Delete" onConfirm={() => onDeleteDocuments(deleting)} onClose={() => setDeleting(null)}>
          {deleting.slice(0, NAMES_SHOWN).map((doc) => <strong key={doc.id} className="block truncate font-medium text-[var(--color-text)]">{doc.name}</strong>)}
          {deleting.length > NAMES_SHOWN && <span className="block">{`and ${deleting.length - NAMES_SHOWN} more`}</span>}
          <span className="mt-2 block">{`${deleting.length === 1 ? "It" : "They"} will no longer be used to answer questions. This cannot be undone.`}</span>
        </ConfirmDialog>
      )}
      {tagging && <TagDialog doc={tagging} inUse={tagsInUse(documents.filter((doc) => doc.id !== tagging.id))} onSave={(tags) => onSaveTags(tagging, tags)} onClose={() => setTagging(null)} />}
      {previewing && <DocumentPreview doc={previewing} onClose={() => setPreviewing(null)} />}
    </>
  );
}

/** The documents page. `status` is "loading", "error" or "ready". */
export default function WorkspaceHome({ documents, status, onRetry, onUpload, isUploading, onSelectSuggestion, onDeleteDocuments, onSaveTags, onLoadSamples }) {
  const samples = onLoadSamples && <button type="button" onClick={onLoadSamples} disabled={isUploading} className="button-secondary">Load sample documents</button>;
  const failed = status === "error" && (
    <div role="alert" className="mt-6 flex flex-wrap items-center gap-3 rounded-lg border border-[#e6cdb8] bg-[var(--color-warning)] px-4 py-3 text-sm">
      <ExclamationTriangleIcon className="h-5 w-5 shrink-0" />
      <p className="min-w-0 flex-1">{documents.length ? "The list could not be refreshed, so it may be out of date." : "Your documents could not be loaded. Check your connection and try again."}</p>
      <button type="button" onClick={onRetry} className="button-secondary">Try again</button>
    </div>
  );

  if (!documents.length && status === "loading") return (
    <Page>
      <p role="status" className="text-sm text-[var(--color-muted)]">Loading your documents…</p>
      <div className="mt-5 grid animate-pulse gap-2.5" aria-hidden="true">{[0, 1, 2].map((row) => <div key={row} className="h-16 rounded-lg border border-[var(--color-border)] bg-white" />)}</div>
    </Page>
  );

  if (!documents.length && status === "error") return <Page><h1 className="text-2xl font-semibold tracking-[-0.025em]">Documents</h1>{failed}</Page>;

  if (!documents.length) return (
    <Page>
      <section className="max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-[-0.03em]">Start with your technical documents.</h1>
        <p className="mt-3 max-w-xl text-base leading-7 text-[var(--color-muted)]">Add manuals, SOPs, reports or technical references, then ask questions across all of them.</p>
        <div className="mt-7"><DocumentUpload onUpload={onUpload} isUploading={isUploading} /></div>
        <p className="mt-3 text-xs leading-5 text-[var(--color-muted)]">PDF, DOCX, TXT, MD and CSV files are supported. Scanned documents need readable text.</p>
        <div className="mt-8 flex flex-col items-start gap-3 border-t border-[var(--color-border)] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-6 text-[var(--color-muted)]">No files at hand? Try the app with four made-up documents about a pump. They are marked as samples.</p>
          <div className="shrink-0">{samples}</div>
        </div>
      </section>
    </Page>
  );

  return (
    <Page>
      <div className="flex flex-col gap-5 border-b border-[var(--color-border)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em]">Documents</h1>
          <p role="status" className="mt-1.5 text-sm text-[var(--color-muted)]">{isUploading ? "Reading your files. Large ones can take a minute." : `${plural(documents.length)} ready for questions`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!documents.some((doc) => doc.sample) && samples}
          <DocumentUpload compact onUpload={onUpload} isUploading={isUploading} />
        </div>
      </div>
      {failed}
      <DocumentList documents={documents} onDeleteDocuments={onDeleteDocuments} onSaveTags={onSaveTags} />
      <section className="mt-10">
        <h2 className="mb-3 text-base font-semibold">Ask about these documents</h2>
        <SuggestionCards onSelect={onSelectSuggestion} />
      </section>
    </Page>
  );
}
