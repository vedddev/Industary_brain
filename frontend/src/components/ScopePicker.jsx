import { useCallback, useRef, useState } from "react";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { useDismiss } from "../hooks/useDismiss";
import { matchesTags, NO_TAGS, TAG_KINDS, tagLabel, tagNames, tagsInUse, toggleTag } from "../utils/tags";

/** Limits questions to documents with certain tags. `below` opens the menu downwards. */
export default function ScopePicker({ documents, scope, onChange, onOpenDocuments, below = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const inUse = tagsInUse(documents);
  if (!documents.length) return null;
  const tagged = TAG_KINDS.some(({ id }) => inUse[id].length);
  const chosen = tagNames(scope);
  const matching = documents.filter((doc) => matchesTags(doc, scope)).length;

  return (
    <div ref={ref} className="relative min-w-0">
      <button type="button" onClick={() => setOpen((shown) => !shown)} aria-expanded={open} aria-haspopup="dialog" aria-label={`Search in: ${chosen.join(", ") || "all documents"}`} className="scope-button" data-active={chosen.length > 0}>
        <span className="truncate"><span className="font-normal text-[var(--color-muted)] max-sm:hidden">Search in </span>{chosen.join(", ") || "All documents"}</span><ChevronDownIcon className="h-4 w-4 shrink-0" />
      </button>
      {open && (
        <div role="dialog" aria-label="Choose which documents to search" className="scope-panel" data-below={below}>
          {!tagged && (
            <>
              <p className="text-sm leading-6">Tag your documents with a plant, machine or type. Then you can search only some of them.</p>
              <button type="button" onClick={onOpenDocuments} className="button-secondary">Go to documents</button>
            </>
          )}
          {TAG_KINDS.filter(({ id }) => inUse[id].length).map(({ id, label }) => (
            <fieldset key={id}>
              <legend className="mb-1.5 text-xs font-semibold text-[var(--color-muted)]">{label}</legend>
              <div className="flex flex-wrap gap-1.5">
                {inUse[id].map((value) => <button key={value} type="button" aria-pressed={scope[id].includes(value)} onClick={() => onChange(toggleTag(scope, id, value))} className="filter-chip">{tagLabel(id, value)}</button>)}
              </div>
            </fieldset>
          ))}
          {tagged && <div className="flex items-center justify-between gap-3 border-t border-[var(--color-border)] pt-3">
            <p role="status" className="text-xs text-[var(--color-muted)]">{matching ? `Searching ${matching} of ${documents.length}` : "No documents match all of these"}</p>
            <button type="button" onClick={() => onChange(NO_TAGS)} disabled={!chosen.length} className="button-secondary">Clear</button>
          </div>}
        </div>
      )}
    </div>
  );
}
