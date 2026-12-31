import { useEffect, useRef, useState } from "react";
import { CheckCircleIcon, ExclamationCircleIcon, EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";
import { getApiError, testProviderKey } from "../api/chatApi";
import { useInstall } from "../hooks/useInstall";
import { PROVIDERS } from "../utils/providers";
import ThemePicker from "./ThemePicker";

/** Only the end of a long key is shown: enough to recognise it. */
const masked = (key) => `••••••••${key.length >= 12 ? key.slice(-4) : ""}`;
const fieldClass = "text-field pl-3";

/** `settings` is the result of useProviderKey(). */
export default function SettingsPage({ settings, serviceStatus, theme, onThemeChange }) {
  const { provider, setProvider, providerLabel, apiKey, hasKey, saveKey, removeKey } = settings;
  const [draft, setDraft] = useState("");
  const [showDraft, setShowDraft] = useState(false);
  const [notice, setNotice] = useState(null); // { ok, text }
  const [testing, setTesting] = useState(false);
  const install = useInstall();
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
    <div className="mx-auto w-full max-w-[680px] px-4 py-6 sm:px-7 md:py-10">
      <h1 className="page-title max-md:sr-only">Settings</h1>
      <p className="text-[var(--color-muted)] md:mt-2">Choose the AI that writes your answers.</p>

      <form onSubmit={save} className="card mt-6 p-5 md:p-6">
        <label htmlFor="provider" className="block font-medium">AI provider</label>
        <select id="provider" value={provider} onChange={chooseProvider} className={`mt-1.5 ${fieldClass}`}>
          {PROVIDERS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>

        {hasKey && (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2.5">
            <p className="min-w-0 text-sm"><span className="block text-[var(--color-muted)]">Saved key</span><span className="font-medium">{masked(apiKey)}</span></p>
            <button type="button" onClick={remove} className="button-secondary shrink-0">Remove key</button>
          </div>
        )}

        <label htmlFor="api-key" className="mt-6 block font-medium">{hasKey ? `New ${providerLabel} API key` : `${providerLabel} API key`}</label>
        <div className="relative mt-1.5">
          <input ref={keyRef} id="api-key" type={showDraft ? "text" : "password"} value={draft} onChange={edit} maxLength={512} autoComplete="off" spellCheck={false} aria-describedby="api-key-help" placeholder={hasKey ? "Paste a key to replace the saved one" : "Paste your key"} className={`${fieldClass} pr-11`} />
          <button type="button" onClick={() => setShowDraft((shown) => !shown)} aria-label={showDraft ? "Hide key" : "Show key"} className="absolute right-0 top-0 flex h-12 w-12 md:h-10 md:w-10 items-center justify-center rounded text-[var(--color-muted)] hover:bg-[var(--color-background)]">{showDraft ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}</button>
        </div>
        <p id="api-key-help" className="mt-2 text-sm leading-6 text-[var(--color-muted)]">Kept in this browser until you sign out. It is sent only when you ask a question or test it, and the server does not store it.</p>

        <div aria-live="polite" className="mt-3 min-h-6 text-sm">
          {testing && <p className="text-[var(--color-muted)]">Testing the key…</p>}
          {notice && <p className={`flex items-start gap-2 ${notice.ok ? "text-[var(--color-primary)]" : "text-[var(--color-danger)]"}`}><NoticeIcon className="mt-0.5 h-4 w-4 shrink-0" />{notice.text}</p>}
        </div>

        <div className="mt-3 flex justify-end gap-2.5 max-sm:[&>button]:flex-1">
          <button type="button" onClick={test} disabled={testing || !(draft.trim() || hasKey)} className="button-secondary">Test key</button>
          <button type="submit" disabled={!draft.trim()} className="button-primary">Save key</button>
        </div>
      </form>
      <ThemePicker theme={theme} onChange={onThemeChange} />
      {install && (
        <section className="card mt-5 flex flex-wrap items-center justify-between gap-4 p-5 md:p-6">
          <div><h2 className="font-semibold">Install the app</h2><p className="mt-1 text-sm text-[var(--color-muted)]">Open it from your home screen, like any other app.</p></div>
          <button type="button" onClick={install} className="button-secondary">Install</button>
        </section>
      )}
      {serviceStatus === "healthy" && <p className="mt-5 text-sm text-[var(--color-muted)]">The document service is available.</p>}
    </div>
  );
}
