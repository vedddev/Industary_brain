import { useEffect, useState } from "react";

const SLOW_AFTER = 12_000;

/** Shown in place of an answer that is on its way. */
export default function AnswerLoading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => clearTimeout(timer);
  }, []);
  return (
    <article className="card answer-loading px-5 py-4 md:px-6 md:py-5">
      <p role="status" className="font-medium text-[var(--color-progress)]">{slow ? "Still working. Some answers take up to a minute." : "Searching your documents and writing an answer…"}</p>
      <div className="mt-4 grid animate-pulse gap-2.5" aria-hidden="true"><i className="w-11/12" /><i className="w-full" /><i className="w-2/3" /></div>
    </article>
  );
}
