import { useEffect, useRef, useState } from "react";
import { CheckCircleIcon, ExclamationCircleIcon, EyeIcon, EyeSlashIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { getApiError, testProviderKey } from "../api/chatApi";
import { PROVIDERS } from "../utils/providers";
import Modal from "./Modal";

/** Only the end of a long key is shown: enough to recognise it. */
const masked = (key) => `••••••••${key.length >= 12 ? key.slice(-4) : ""}`;
const fieldClass = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm placeholder:text-slate-600";

/** `settings` is the result of useProviderKey(). */
export default function SettingsModal({ settings, onClose }) {
  const { provider, setProvider, providerLabel, apiKey, hasKey, saveKey, removeKey } = settings;
  const [draft, setDraft] = useState("");
  const [showDraft, setShowDraft] = useState(false);
  const [notice, setNotice] = useState(null); // { ok, text }
  const [testing, setTesting] = useState(false);
  const keyRef = useRef(null);
  const request = useRef(null);

  useEffect(() => () => request.current?.abort(), []);

  // A result belongs to the key it was for, so any change drops it.
  const reset = (text) => {
    request.current?.abort();
    request.current = null;
    setTesting(false);
    setNotice(text ? { ok: true, text } : null);
  };
  const chooseProvider = (event) => { reset(); setDraft(""); setShowDraft(false); setProvider(event.target.value); };
  const edit = (event) => { reset(); setDraft(event.target.value); };
  const save = (event) => {
    event.preventDefault();
    if (!draft.trim()) return;
    saveKey(draft);
    setDraft("");
    setShowDraft(false);
    reset(`${providerLabel} key saved.`);
  };
  const remove = () => {
    removeKey();
    reset(`${providerLabel} key removed.`);
    keyRef.current?.focus(); // the button that had focus is gone
  };
  const test = async () => {
    reset();
    const controller = new AbortController();
    request.current = controller;
    setTesting(true);
    let result;
    try {
      await testProviderKey(provider, draft.trim() || apiKey, { signal: controller.signal });
      result = { ok: true, text: `This ${providerLabel} key works.` };
    } catch (error) {
      result = { ok: false, text: getApiError(error, "The key could not be tested. Please try again.") };
    }
    if (request.current !== controller) return;
    request.current = null;
    setTesting(false);
    setNotice(result);
  };

  const NoticeIcon = notice?.ok ? CheckCircleIcon : ExclamationCircleIcon;

  return (
    <Modal labelledBy="settings-title" focusRef={keyRef} onClose={onClose} className="max-w-lg">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="settings-title" className="text-lg font-semibold tracking-tight">Settings</h2>
          <p className="mt-1 text-sm text-slate-600">Choose the AI that writes your answers.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close settings" className="-mr-2 -mt-1 flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"><XMarkIcon className="h-5 w-5" /></button>
      </div>

      <form onSubmit={save} className="mt-6">
        <label htmlFor="provider" className="block text-sm font-medium">AI provider</label>
        <select id="provider" value={provider} onChange={chooseProvider} className={`mt-1.5 ${fieldClass}`}>
          {PROVIDERS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>

        {hasKey && (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <p className="min-w-0 text-sm"><span className="block text-slate-600">Saved key</span><span className="font-medium">{masked(apiKey)}</span></p>
            <button type="button" onClick={remove} className="button-secondary shrink-0">Remove key</button>
          </div>
        )}

        <label htmlFor="api-key" className="mt-5 block text-sm font-medium">{hasKey ? `New ${providerLabel} API key` : `${providerLabel} API key`}</label>
        <div className="relative mt-1.5">
          <input ref={keyRef} id="api-key" type={showDraft ? "text" : "password"} value={draft} onChange={edit} maxLength={512} autoComplete="off" spellCheck={false} aria-describedby="api-key-help" placeholder={hasKey ? "Paste a key to replace the saved one" : "Paste your key"} className={`${fieldClass} pr-11`} />
          <button type="button" onClick={() => setShowDraft((shown) => !shown)} aria-label={showDraft ? "Hide key" : "Show key"} className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded text-slate-600 hover:bg-slate-100">{showDraft ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}</button>
        </div>
        <p id="api-key-help" className="mt-2 text-xs leading-5 text-slate-600">Kept in this browser until you sign out. It is sent only when you ask a question or test it, and the server does not store it.</p>

        <div aria-live="polite" className="mt-4 min-h-6 text-sm">
          {testing && <p className="text-slate-600">Testing the key…</p>}
          {notice && <p className={`flex items-start gap-2 ${notice.ok ? "text-[var(--color-primary)]" : "text-red-700"}`}><NoticeIcon className="mt-0.5 h-4 w-4 shrink-0" />{notice.text}</p>}
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={test} disabled={testing || !(draft.trim() || hasKey)} className="button-secondary">Test key</button>
          <button type="submit" disabled={!draft.trim()} className="button-primary">Save key</button>
        </div>
      </form>
    </Modal>
  );
}
