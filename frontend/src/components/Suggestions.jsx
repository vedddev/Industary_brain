const QUESTIONS = ["Find the torque spec for this pump", "List the lockout steps", "What caused past failures of this machine?"];

/** Choosing a question puts it in the question box, where it can be edited before sending. Phones show two. */
export default function Suggestions({ onSelect }) {
  return (
    <div role="group" aria-label="Suggested questions" className="flex flex-wrap gap-2.5">
      {QUESTIONS.map((question, i) => <button key={question} type="button" onClick={() => onSelect(question)} className={`suggestion ${i > 1 ? "max-md:hidden" : ""}`}>{question}</button>)}
    </div>
  );
}
