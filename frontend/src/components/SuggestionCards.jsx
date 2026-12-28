import { ClipboardDocumentListIcon, DocumentMagnifyingGlassIcon, QuestionMarkCircleIcon, ScaleIcon } from "@heroicons/react/24/outline";

const SUGGESTIONS = [
  {
    icon: ClipboardDocumentListIcon,
    title: "Summarize the documents",
    subtitle: "Get the key points and takeaways",
    prompt: "Summarize the key points in the uploaded documents.",
  },
  {
    icon: DocumentMagnifyingGlassIcon,
    title: "Find a specific topic",
    subtitle: "Locate the most relevant passages",
    prompt: "What do the uploaded documents say about the main topic?",
  },
  {
    icon: QuestionMarkCircleIcon,
    title: "Explain a concept",
    subtitle: "Turn technical language into clear terms",
    prompt: "Explain the most important technical concept in simple language.",
  },
  {
    icon: ScaleIcon,
    title: "Compare viewpoints",
    subtitle: "Identify agreements and differences",
    prompt: "Compare the key viewpoints or recommendations in these documents.",
    minDocuments: 2,
  },
];

/** Choosing a card puts its question in the chat box, where it can be edited before sending. */
export default function SuggestionCards({ documentCount = 0, onSelect }) {
  return (
    <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
      {SUGGESTIONS.filter(({ minDocuments = 0 }) => documentCount >= minDocuments).map(({ icon: Icon, title, subtitle, prompt }) => (
        <button key={title} type="button" onClick={() => onSelect(prompt)} className="suggestion-card">
          <span className="icon-tile h-9 w-9 shrink-0"><Icon className="h-5 w-5" /></span>
          <span className="min-w-0">
            <span className="block text-sm font-medium">{title}</span>
            <span className="mt-0.5 block text-xs text-[var(--color-muted)]">{subtitle}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
