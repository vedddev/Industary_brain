import { useEffect, useRef } from "react";
import { PaperAirplaneIcon, PaperClipIcon } from "@heroicons/react/24/solid";
import { KeyIcon } from "@heroicons/react/24/outline";
import { UPLOAD_ACCEPT } from "../utils/uploads";
import ScopePicker from "./ScopePicker";
import Tooltip from "./Tooltip";

const LIMIT = 4000;

/** `canAttach` is off on the documents page, which has its own button for adding files. */
export default function ChatInput({ ref: textarea, text, onTextChange, canAttach, documents = [], scope, onScopeChange, onSend, isLoading, onUpload, isUploading, hasKey, providerLabel, onOpenSettings }) {
  const file = useRef(null);

  useEffect(() => {
    const el = textarea.current;
    if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; }
  }, [text, textarea]);

  const send = () => {
    const value = text.trim();
    if (!value || isLoading || !hasKey) return;
    onSend(value);
    onTextChange("");
  };
  const onKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); }
  };
  const onFiles = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length) onUpload(files);
    event.target.value = "";
  };

  return (
    <div className="border-t border-[var(--color-border)] bg-[var(--color-background)] px-3 py-3 sm:px-7">
      <div className="mx-auto max-w-4xl">
        {!hasKey && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-[#e6cdb8] bg-[var(--color-warning)] px-4 py-2.5">
            <p id="key-needed" className="flex items-center gap-2.5 text-sm font-medium"><KeyIcon className="h-5 w-5 shrink-0" />{`Add your ${providerLabel} key to start asking questions`}</p>
            <button type="button" onClick={onOpenSettings} className="button-primary shrink-0">Add key</button>
          </div>
        )}
        <div className="chat-box">
          <textarea ref={textarea} rows={1} maxLength={LIMIT} value={text} onChange={(event) => onTextChange(event.target.value)} onKeyDown={onKeyDown} aria-label="Your question" aria-describedby={hasKey ? undefined : "key-needed"} placeholder="Ask a question about your documents" className="block max-h-40 w-full resize-none border-0 bg-transparent px-2 py-1.5 text-sm leading-6 outline-none placeholder:text-[var(--color-muted)]" />
          <div className="flex items-center justify-between gap-3 border-t border-[var(--color-border)] pt-2">
            <div className="flex min-w-0 items-center gap-2">
              {canAttach && (
                <>
                  <input ref={file} type="file" accept={UPLOAD_ACCEPT} multiple hidden onChange={onFiles} />
                  <Tooltip text="Add files without leaving this conversation" side="right">
                    {(tip) => <button type="button" onClick={() => file.current?.click()} disabled={isUploading} aria-label="Attach files" aria-describedby={tip} className="icon-button"><PaperClipIcon className="h-4 w-4" /></button>}
                  </Tooltip>
                </>
              )}
              <ScopePicker documents={documents} scope={scope} onChange={onScopeChange} />
              <span className="hidden shrink-0 text-xs text-[var(--color-muted)] md:block">{isUploading ? "Uploading documents…" : "Enter to send · Shift + Enter for a line break"}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden text-xs text-[var(--color-muted)] sm:block">{text.length}/{LIMIT}</span>
              <button type="button" onClick={send} disabled={isLoading || !hasKey || !text.trim()} title={hasKey ? undefined : `Add your ${providerLabel} key to send`} className="button-primary h-9 w-9 p-0" aria-label="Send message"><PaperAirplaneIcon className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
