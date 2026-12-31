import { useState } from "react";
import { recentQuestions } from "../utils/history";
import { followLink } from "../utils/routes";
import { tagsInUse } from "../utils/tags";
import DocumentCards from "./DocumentCards";
import DocumentUpload from "./DocumentUpload";
import QuestionEntry from "./QuestionEntry";
import Suggestions from "./Suggestions";
import TagDialog from "./TagDialog";
import UploadList from "./UploadList";

const SHOWN = 5;

function SectionHead({ title, link, path, navigate, children }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2">
      <h2 className="section-title mr-auto">{title}</h2>
      {link && <a href={path} onClick={followLink(navigate, path)} className="text-link">{link}</a>}
      {children}
    </div>
  );
}

function Documents({ documents, status, uploads, loadingSamples, onRetry, onUpload, onLoadSamples, onOpen, onLocate }) {
  if (!documents.length && status === "loading") return <p role="status" className="py-8 text-[var(--color-muted)]">Loading your documents…</p>;
  if (!documents.length && status === "ready" && !uploads?.jobs.length) return (
    <div className="card empty-docs">
      <p className="text-lg font-semibold">No documents yet</p>
      <p className="mx-auto mt-1.5 max-w-[56ch] text-[var(--color-muted)]">Upload equipment manuals, SOPs, maintenance logs or safety reports. PDF, DOCX, TXT, MD and CSV files work.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2.5">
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
      {documents.length > 0 && <DocumentCards documents={documents} onOpen={onOpen} onLocate={onLocate} />}
    </>
  );
}

/** The Ask screen before a conversation is open. `questionBox` is the shared question box. */
export default function HomePage({ questionBox, documents, status, uploads, loadingSamples, chats, navigate, onSuggest, onRetry, onUpload, onLoadSamples, onOpenDocument, onSaveTags, onOpenChat }) {
  const [locating, setLocating] = useState(null);
  const recent = recentQuestions(chats, SHOWN);

  return (
    <div className="home">
      <section className="home-ask">
        <h1>What do you need to know?</h1>
        <div className="mt-7 md:mt-9">{questionBox}</div>
        <div className="mt-4"><Suggestions onSelect={onSuggest} /></div>
      </section>
      <section className="home-documents">
        <SectionHead title="Documents" link={documents.length > 0 && "All documents"} path="/documents" navigate={navigate}>
          {documents.length > 0 && <DocumentUpload compact onUpload={onUpload} />}
        </SectionHead>
        <Documents documents={documents} status={status} uploads={uploads} loadingSamples={loadingSamples} onRetry={onRetry} onUpload={onUpload} onLoadSamples={onLoadSamples} onOpen={onOpenDocument} onLocate={setLocating} />
      </section>
      {/* Wide screens list these in the side menu. */}
      {recent.length > 0 && (
        <section className="lg:hidden">
          <SectionHead title="Recent questions" link="All history" path="/history" navigate={navigate} />
          <ul className="card recent divide-y divide-[var(--color-border)]">{recent.map((entry) => <li key={entry.id} className="flex"><QuestionEntry entry={entry} onOpen={() => onOpenChat(entry.chatId, entry.id)} /></li>)}</ul>
        </section>
      )}
      {locating && <TagDialog doc={locating} inUse={tagsInUse(documents.filter((doc) => doc.id !== locating.id))} onSave={(tags) => onSaveTags(locating, tags)} onClose={() => setLocating(null)} />}
    </div>
  );
}
