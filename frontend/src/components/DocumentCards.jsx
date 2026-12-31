import { newestFirst, typeLabel } from "../utils/documents";

const SHOWN = 8;
const COLOURED = ["PDF", "DOCX", "CSV"];

const locationOf = (doc) => [...(doc.tags?.plant ?? []), ...(doc.tags?.machine ?? [])].join(", ");

/** The newest documents, each with a small drawing of a page in the colour of its file type. */
export default function DocumentCards({ documents, onOpen, onLocate }) {
  return (
    <ul aria-label="Newest documents" className="doc-cards">
      {newestFirst(documents).slice(0, SHOWN).map((doc) => {
        const type = doc.file_type ? typeLabel(doc) : doc.name.split(".").pop().toUpperCase();
        const location = locationOf(doc);
        return (
          <li key={doc.id} className="doc-card" style={{ "--type": `var(--type-${COLOURED.includes(type) ? type.toLowerCase() : "other"})` }}>
            <div className="doc-art" aria-hidden="true"><span className="doc-sheet" data-table={type === "CSV"}><i /><i /><i /><i /><i /><i /></span></div>
            <span className="doc-type">{type}</span>
            <div className="min-w-0 p-4 pt-3">
              <button type="button" onClick={() => onOpen(doc)} title={doc.name} className="home-link line-clamp-2">{doc.name}</button>
              <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-[var(--color-muted)]">
                {doc.pages && <span>{`${doc.pages} ${doc.pages === 1 ? "page" : "pages"}`}</span>}
                {location ? <span className="truncate">{location}</span> : <button type="button" onClick={() => onLocate(doc)} aria-label={`Add location for ${doc.name}`} className="text-link inline-link">Add location</button>}
              </p>
              {doc.sample && <p className="text-sm text-[var(--color-progress)]">Sample, not real</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
