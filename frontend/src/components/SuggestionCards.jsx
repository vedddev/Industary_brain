import { ClockIcon, LockClosedIcon, WrenchScrewdriverIcon } from "@heroicons/react/24/outline";

const SUGGESTIONS = [
  { icon: WrenchScrewdriverIcon, prompt: "Find the torque spec for this pump" },
  { icon: LockClosedIcon, prompt: "List the lockout steps" },
  { icon: ClockIcon, prompt: "What caused past failures of this machine?" },
];

/** Choosing a card puts its question in the chat box, where it can be edited before sending. */
export default function SuggestionCards({ onSelect }) {
  return (
    <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
      {SUGGESTIONS.map(({ icon: Icon, prompt }) => (
        <button key={prompt} type="button" onClick={() => onSelect(prompt)} className="suggestion-card">
          <span className="icon-tile h-9 w-9 shrink-0"><Icon className="h-5 w-5" /></span>
          <span className="min-w-0 text-sm font-medium">{prompt}</span>
        </button>
      ))}
    </div>
  );
}
