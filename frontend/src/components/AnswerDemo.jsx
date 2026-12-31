import { useState } from "react";
import { DocumentTextIcon } from "@heroicons/react/24/outline";

// Taken word for word from the fictional documents in backend/samples.
const EXAMPLES = [
  {
    question: "What torque do the bearing housing cover bolts need?",
    answer: "45 Nm.", more: "Tighten the M12 bolts in a cross pattern, in three equal steps.",
    file: "Pump P-101 manual.pdf", place: "Page 2", title: "2. Tightening torques",
    lines: ["Tighten all bolts in a cross pattern, in three equal steps.", "Bearing housing cover, M12: 45 Nm", "Casing cover, M16: 110 Nm", "Coupling hub, M10: 38 Nm", "Foundation bolts, M16: 120 Nm"], found: 1,
  },
  {
    question: "How do I prove the pump is locked out?",
    answer: "Try to start it.", more: "Press start on panel LP-4 to prove that the pump cannot start, then press stop.",
    file: "Pump P-101 lockout SOP.md", place: "Step 7", title: "Lockout steps",
    lines: ["5. Close suction valve V-101 and discharge valve V-102, then chain and lock both.", "6. Open drain valve V-103 slowly and wait until pressure gauge PG-101 reads 0 bar.", "7. Press the start button on panel LP-4 to prove that the pump cannot start, then press stop.", "8. Test for zero voltage at the motor terminals before touching any wiring."], found: 2,
  },
  {
    question: "Why did the seal fail in January?",
    answer: "It ran dry.", more: "Suction valve V-101 was left half closed. The repair took 6 hours.",
    file: "Pump P-101 maintenance log.csv", place: "14 January 2026", title: "Maintenance log",
    lines: ["14 Jan: Mechanical seal leaking. Seal ran dry after suction valve V-101 was left half closed. 6 hours.", "2 Mar: High vibration at drive end. Coupling misaligned by 0.4 mm after motor change. 4 hours.", "19 May: Drive end bearing failed. Bearing was not greased for 3400 hours. 11 hours."], found: 0,
  },
];

/** Shows what the app does: choosing a question gives its answer and marks the line it came from. */
export default function AnswerDemo() {
  const [chosen, setChosen] = useState(0);
  const { answer, more, file, place, title, lines, found } = EXAMPLES[chosen];
  return (
    <figure className="demo">
      <div className="demo-window">
        <div className="demo-ask">
          <div role="group" aria-label="Example questions" className="grid gap-2">
            {EXAMPLES.map(({ question }, i) => <button key={question} type="button" aria-pressed={i === chosen} onClick={() => setChosen(i)} className="demo-question">{question}</button>)}
          </div>
          <div aria-live="polite" className="demo-answer">
            <p className="text-[34px] font-semibold leading-tight tracking-tight">{answer}</p>
            <p className="mt-2 leading-relaxed">{more}</p>
            <p className="demo-source"><span className="source-number">1</span><span className="min-w-0"><span className="block truncate font-semibold">{file}</span>{place}</span></p>
          </div>
        </div>
        <div className="demo-page">
          <div key={chosen} className="demo-sheet">
            <p className="flex items-center gap-2 text-sm text-[#5b6863]"><DocumentTextIcon className="h-4 w-4 shrink-0" /><span className="truncate">{file}</span></p>
            <p className="mt-5 text-xl font-semibold">{title}</p>
            <ul className="mt-4 grid gap-3.5 leading-normal">{lines.map((line, i) => <li key={line}>{i === found ? <mark className="demo-mark">{line}</mark> : line}</li>)}</ul>
          </div>
        </div>
      </div>
      <figcaption>An example that uses the fictional sample documents in the app.</figcaption>
    </figure>
  );
}
