import { useState } from "react";
import { DocumentTextIcon } from "@heroicons/react/24/outline";
import { newestFirst } from "../utils/documents";
import { recentQuestions } from "../utils/history";
import { followLink } from "../utils/routes";
import { tagsInUse } from "../utils/tags";
import DocumentUpload from "./DocumentUpload";
import QuestionEntry from "./QuestionEntry";
import Suggestions from "./Suggestions";
import TagDialog from "./TagDialog";
import UploadList from "./UploadList";

const SHOWN = 5;

const locationOf = (doc) => [...(doc.tags?.plant ?? []), ...(doc.tags?.machine ?? [])].join(", ");

function SectionHead({ title, link, path, navigate }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="section-title">{title}</h2>
      {link && <a href={path} onClick={followLink(navigate, path)} className="text-link">{link}</a>}
    </div>
  );
}

function DocumentItem({ doc, onOpen, onLocate }) {
  const location = locationOf(doc);
  return (
    <li className="home-row">
      <span className="icon-tile h-10 w-10 shrink-0"><DocumentTextIcon className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} title={doc.name} className="home-link line-clamp-2">{doc.name}</button>
        <p className="flex min-w-0 flex-wrap gap-x-3 text-sm text-[var(--color-muted)]">
          {location ? <span className="truncate">{location}</span> : <button type="button" onClick={onLocate} aria-label={`Add location for ${doc.name}`} className="text-link inline-link">Add location</button>}
          {doc.pages && <span className="shrink-0">{`${doc.pages} ${doc.pages === 1 ? "page" : "pages"}`}</span>}
          {doc.sample && <span className="shrink-0 text-[var(--color-progress)]">Sample, not real</span>}
        </p>
      </div>
      <span className="status-ready">Ready</span>
    </li>
  );
}

function Documents({ documents, status, uploads, loadingSamples, onRetry, onUpload, onLoadSamples, onOpen, onLocate }) {
  if (!documents.length && status === "loading") return <p role="status" className="card px-5 py-8 text-[var(--color-muted)]">Loading your documents…</p>;
  if (!documents.length && status === "ready" && !uploads?.jobs.length) return (
    <div className="card px-5 py-7">
      <p className="font-semibold">No documents yet</p>
      <p className="mt-1 text-[var(--color-muted)]">Upload equipment manuals, SOPs, maintenance logs or safety reports. PDF, DOCX, TXT, MD and CSV files work.</p>
      <div className="mt-5 flex flex-wrap gap-2.5">
        <DocumentUpload compact onUpload={onUpload} />
        <button type="button" onClick={onLoadSamples} disabled={loadingSamples} className="button-secondary">{loadingSamples ? "Loading samples…" : "Load sample documents"}</button>
      </div>
    </div>
  );
  return (
    <>
      <UploadList uploads={uploads} className="mb-3" />
      {status === "error" && (
        <div role="alert" className="card mb-3 flex flex-wrap items-center gap-3 px-5 py-4">
          <p className="min-w-0 flex-1">{documents.length ? "The list could not be refreshed, so it may be out of date." : "Your documents could not be loaded."}</p>
          <button type="button" onClick={onRetry} className="button-secondary">Try again</button>
        </div>
      )}
      {documents.length > 0 && (
        <ul className="card divide-y divide-[var(--color-border)]">
          {newestFirst(documents).slice(0, SHOWN).map((doc) => <DocumentItem key={doc.id} doc={doc} onOpen={() => onOpen(doc)} onLocate={() => onLocate(doc)} />)}
        </ul>
      )}
    </>
  );
}

/** The Ask screen before a conversation is open. `questionBox` is the shared question box. */
export default function HomePage({ questionBox, documents, status, uploads, loadingSamples, chats, navigate, onSuggest, onRetry, onUpload, onLoadSamples, onOpenDocument, onSaveTags, onOpenChat }) {
  const [locating, setLocating] = useState(null);
  const recent = recentQuestions(chats, SHOWN);

  return (
    <>
      <section className="hero">
        <h1 className="page-title">Ask your manuals anything</h1>
        <p>Every answer shows the document and page it came from.</p>
      </section>
      <div className="hero-overlap">
        {questionBox}
        <div className="mt-5"><Suggestions onSelect={onSuggest} /></div>
      </div>
      <div className="home-columns">
        <section className="min-w-0">
          <SectionHead title="Documents" link={documents.length > 0 && "All documents"} path="/documents" navigate={navigate} />
          <Documents documents={documents} status={status} uploads={uploads} loadingSamples={loadingSamples} onRetry={onRetry} onUpload={onUpload} onLoadSamples={onLoadSamples} onOpen={onOpenDocument} onLocate={setLocating} />
        </section>
        <section className="min-w-0">
          <SectionHead title="Recent questions" link={recent.length > 0 && "All history"} path="/history" navigate={navigate} />
          {recent.length
            ? <ul className="card divide-y divide-[var(--color-border)]">{recent.map((entry) => <li key={entry.id} className="flex"><QuestionEntry entry={entry} onOpen={() => onOpenChat(entry.chatId, entry.id)} /></li>)}</ul>
            : <p className="card px-5 py-7 text-[var(--color-muted)]">Questions you ask will appear here with their answers.</p>}
        </section>
      </div>
      {locating && <TagDialog doc={locating} inUse={tagsInUse(documents.filter((doc) => doc.id !== locating.id))} onSave={(tags) => onSaveTags(locating, tags)} onClose={() => setLocating(null)} />}
    </>
  );
}
