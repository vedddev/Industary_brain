import { useEffect, useRef } from "react";
import { PaperAirplaneIcon, PaperClipIcon } from "@heroicons/react/24/solid";
import { KeyIcon, MicrophoneIcon, StopIcon } from "@heroicons/react/24/outline";
import { toast } from "react-hot-toast";
import { useSpeech } from "../hooks/useSpeech";
import { UPLOAD_ACCEPT } from "../utils/uploads";
import ScopePicker from "./ScopePicker";
import Tooltip from "./Tooltip";

const LIMIT = 4000;

/** Where questions are typed. `home` gives the wide, one-line layout of the Ask screen. */
export default function QuestionBox({ ref: textarea, home = false, text, onTextChange, documents = [], scope, onScopeChange, onOpenDocuments, onSend, isLoading, onUpload, hasKey, providerLabel, onOpenSettings }) {
  const file = useRef(null);
  const speech = useSpeech({
    onText: (heard) => onTextChange((typed) => [typed.trimEnd(), heard].filter(Boolean).join(" ").slice(0, LIMIT)),
    onProblem: (message) => toast.error(message),
  });

  useEffect(() => {
    const el = textarea.current;
    if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; }
  }, [text, textarea]);

  const send = () => {
    const value = text.trim();
    if (!value || isLoading || !hasKey) return;
    if (speech.listening) speech.toggle();
    onSend(value);
    onTextChange("");
  };
  const onKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(); }
  };
  const onFiles = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length) onUpload(files);
    event.target.value = "";
  };

  return (
    <div>
      {!hasKey && (
        <div className="key-notice">
          <p id="key-needed" className="flex items-center gap-2.5 text-sm font-medium"><KeyIcon className="h-5 w-5 shrink-0" />Add your API key to start asking questions</p>
          <button type="button" onClick={onOpenSettings} className="button-primary shrink-0">Add key</button>
        </div>
      )}
      <div className="question-box" data-home={home}>
        <textarea ref={textarea} rows={1} maxLength={LIMIT} value={text} onChange={(event) => onTextChange(event.target.value)} onKeyDown={onKeyDown} aria-label="Your question" aria-describedby={hasKey ? undefined : "key-needed"} placeholder="Ask about your documents" />
        <div className="question-tools">
          {!home && (
            <>
              <input ref={file} type="file" accept={UPLOAD_ACCEPT} multiple hidden onChange={onFiles} />
              <Tooltip text="Add files without leaving this conversation" side="right">
                {(tip) => <button type="button" onClick={() => file.current?.click()} aria-label="Attach files" aria-describedby={tip} className="icon-button"><PaperClipIcon className="h-4 w-4" /></button>}
              </Tooltip>
            </>
          )}
          <ScopePicker documents={documents} scope={scope} onChange={onScopeChange} onOpenDocuments={onOpenDocuments} below={home} />
          {!home && <span className="hidden shrink-0 text-xs text-[var(--color-muted)] md:block">Enter to send · Shift + Enter for a line break</span>}
          <span className="flex-1" />
          {!home && <span className="hidden text-xs text-[var(--color-muted)] sm:block">{text.length}/{LIMIT}</span>}
          {speech.supported && <button type="button" onClick={speech.toggle} aria-pressed={speech.listening} aria-label={speech.listening ? "Stop listening" : "Speak your question"} className="icon-button md:hidden">{speech.listening ? <StopIcon className="h-5 w-5 text-[var(--color-progress)]" /> : <MicrophoneIcon className="h-5 w-5" />}</button>}
          <button type="button" onClick={send} disabled={isLoading || !hasKey || !text.trim()} title={hasKey ? undefined : `Add your ${providerLabel} key to send`} className={`button-primary ${home ? "md:px-6" : ""} max-md:p-0`} aria-label={home ? "Ask" : "Send message"}>
            <PaperAirplaneIcon className={`h-4 w-4 ${home ? "md:hidden" : ""}`} />{home && <span className="hidden md:inline">Ask</span>}
          </button>
        </div>
      </div>
      {speech.listening && <p role="status" className="speech-note">Listening… Your browser may send the sound to its own speech service.</p>}
    </div>
  );
}
