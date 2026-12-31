import { useState } from "react";
import { getApiError } from "../api/chatApi";
import { DOCUMENT_TYPES, NO_TAGS, TAG_KINDS, toggleTag } from "../utils/tags";
import Modal from "./Modal";

const names = (text) => text.split(",").map((name) => name.trim()).filter(Boolean);
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/** `inUse` holds the tags already used on other documents, offered as one-click choices. `onSave` may reject. */
export default function TagDialog({ doc, inUse, onSave, onClose }) {
  const start = { ...NO_TAGS, ...doc.tags };
  const [text, setText] = useState({ plant: start.plant.join(", "), machine: start.machine.join(", ") });
  const [types, setTypes] = useState(start.type);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const toggleName = (kind, name) => setText((current) => {
    const list = names(current[kind]);
    return { ...current, [kind]: (list.some((item) => same(item, name)) ? list.filter((item) => !same(item, name)) : [...list, name]).join(", ") };
  });
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave({ plant: names(text.plant), machine: names(text.machine), type: types });
      onClose();
    } catch (problem) {
      setError(getApiError(problem, "The tags could not be saved. Please try again."));
      setSaving(false);
    }
  };

  return (
    <Modal labelledBy="tags-title" onClose={onClose}>
      <h2 id="tags-title" className="text-lg font-semibold tracking-tight">Tags</h2>
      <p className="mt-1 truncate text-sm text-[var(--color-muted)]" title={doc.name}>{doc.name}</p>
      <form onSubmit={save} className="mt-5 grid gap-5">
        {TAG_KINDS.filter(({ id }) => id !== "type").map(({ id, label }) => (
          <div key={id}>
            <label htmlFor={`tag-${id}`} className="block text-sm font-medium">{label}</label>
            <input id={`tag-${id}`} value={text[id]} onChange={(event) => setText({ ...text, [id]: event.target.value })} aria-describedby="tags-help" autoComplete="off" className="text-field mt-1.5 pl-3" />
            {inUse[id].length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {inUse[id].map((name) => <button key={name} type="button" aria-pressed={names(text[id]).some((item) => same(item, name))} onClick={() => toggleName(id, name)} className="filter-chip">{name}</button>)}
              </div>
            )}
          </div>
        ))}
        <p id="tags-help" className="-mt-2 text-xs text-[var(--color-muted)]">Separate several names with commas.</p>
        <fieldset>
          <legend className="text-sm font-medium">Document type</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {Object.entries(DOCUMENT_TYPES).map(([id, label]) => (
              <label key={id} className="flex items-center gap-2.5 text-sm">
                <input type="checkbox" checked={types.includes(id)} onChange={() => setTypes(toggleTag({ type: types }, "type", id).type)} className="checkbox" />{label}
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-sm text-[var(--color-danger)]">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="button-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="button-primary">{saving ? "Saving…" : "Save tags"}</button>
        </div>
      </form>
    </Modal>
  );
}
