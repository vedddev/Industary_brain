/** A past question with its short answer and source, as a button that opens it. `note` is an extra line below. */
export default function QuestionEntry({ entry, note, onOpen }) {
  return (
    <button type="button" onClick={onOpen} className="history-row">
      <span className="line-clamp-2 font-semibold">{entry.question}</span>
      <span className="mt-1 line-clamp-2 text-sm text-[var(--color-muted)]">{entry.answered ? entry.answer : "Not answered"}</span>
      {entry.source && (
        <span className="mt-1.5 flex text-sm font-medium text-[var(--color-primary-hover)]">
          <span className="truncate">{entry.source.file}</span>
          {entry.source.page && <span className="shrink-0 whitespace-pre">{`, page ${entry.source.page}`}</span>}
        </span>
      )}
      {note && <span className="mt-1.5 block text-sm text-[var(--color-muted)]">{note}</span>}
    </button>
  );
}
