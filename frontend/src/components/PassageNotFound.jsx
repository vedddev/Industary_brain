/** Shown instead of guessing when a cited passage cannot be located in the document. */
export default function PassageNotFound({ passage }) {
  return (
    <div role="status" className="max-h-40 shrink-0 overflow-y-auto border-b border-[var(--color-warning-border)] bg-[var(--color-warning)] px-4 py-3 text-sm">
      <p className="font-medium">The passage could not be marked here. This is the text the answer used:</p>
      <p className="mt-1 whitespace-pre-wrap">{passage}</p>
    </div>
  );
}
