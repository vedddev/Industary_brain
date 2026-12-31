import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownTrayIcon,
  CheckIcon,
  EllipsisHorizontalIcon,
  EnvelopeIcon,
  ClipboardIcon,
  PlusIcon,
  ShareIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { copyText } from "../utils/clipboard";
import { useDismiss } from "../hooks/useDismiss";
import ConfirmDialog from "./ConfirmDialog";
import Tooltip from "./Tooltip";

const cx = (...classes) => classes.filter(Boolean).join(" ");

function IconButton({ label, children, ...props }) {
  return <button type="button" {...props} title={label} aria-label={label} className="icon-button">{children}</button>;
}

const MAX_EMAIL_CHARS = 1500; // mail apps reject very long mailto links

/** Conversations live only in this browser, so sharing sends the text rather than a link. */
function ShareMenu({ chatTitle, transcript }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef(null);

  const title = chatTitle || "Conversation";
  const blocked = !transcript;
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const copy = async () => {
    await copyText(transcript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title, text: transcript });
      setOpen(false);
    } catch {
      /* user cancelled the share sheet */
    }
  };

  const emailText = () => {
    const subject = encodeURIComponent(title);
    const body = encodeURIComponent(transcript.length > MAX_EMAIL_CHARS ? `${transcript.slice(0, MAX_EMAIL_CHARS)}…` : transcript);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
    setOpen(false);
  };

  const itemClass =
    "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-[var(--color-text)] transition-colors hover:bg-[var(--color-background)] ";

  return (
    <div className="relative" ref={ref}>
      <Tooltip text={blocked ? "Ask a question first. There is no conversation to share yet." : ""} align="end">{(tip) => <button
        type="button"
        onClick={() => { if (!blocked) setOpen((v) => !v); }}
        aria-disabled={blocked}
        aria-describedby={tip}
        aria-label="Share"
        aria-haspopup="menu"
        aria-expanded={open}
        className={cx("button-secondary", blocked && "cursor-not-allowed opacity-60")}
      >
        <ShareIcon className="h-4 w-4" />
        <span className="max-sm:sr-only">Share</span>
      </button>}</Tooltip>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-72 origin-top-right rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-lg ring-1 ring-black/5"
        >
          <div className="px-3 pb-2 pt-1.5">
            <p className="text-sm font-semibold text-[var(--color-text)]">Share conversation</p>
            <p className="mt-0.5 truncate text-xs text-[var(--color-muted)]" title={title}>{title}</p>
          </div>

          <button type="button" role="menuitem" onClick={copy} className={itemClass}>
            {copied ? <CheckIcon className="h-4 w-4 text-[var(--color-primary)]" /> : <ClipboardIcon className="h-4 w-4 text-[var(--color-muted)]" />}
            <span className={copied ? "font-medium text-[var(--color-primary)]" : ""}>{copied ? "Conversation copied" : "Copy conversation"}</span>
          </button>
          <button type="button" role="menuitem" onClick={emailText} className={itemClass}>
            <EnvelopeIcon className="h-4 w-4 text-[var(--color-muted)]" />
            Share via email
          </button>
          {canNativeShare && (
            <button type="button" role="menuitem" onClick={nativeShare} className={itemClass}>
              <ShareIcon className="h-4 w-4 text-[var(--color-muted)]" />
              More options…
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Less common actions, kept away from the everyday buttons. */
function MoreMenu({ canClear, onClearChat }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const ref = useRef(null);
  const itemRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  useEffect(() => { if (open) itemRef.current?.focus(); }, [open]);

  return (
    <div className="relative" ref={ref}>
      <IconButton label="More actions" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}>
        <EllipsisHorizontalIcon className="h-5 w-5" />
      </IconButton>
      {open && (
        <div role="menu" aria-label="More actions" className="absolute right-0 z-30 mt-2 w-72 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-lg">
          <button
            ref={itemRef}
            type="button"
            role="menuitem"
            aria-disabled={!canClear}
            onClick={() => { if (canClear) { setOpen(false); setConfirming(true); } }}
            className={cx("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm", canClear ? "text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]" : "cursor-not-allowed text-[var(--color-muted)]")}
          >
            <TrashIcon className="h-4 w-4 shrink-0" />
            Clear messages in this conversation
          </button>
        </div>
      )}
      {confirming && (
        <ConfirmDialog title="Clear all messages?" confirmLabel="Clear messages" onConfirm={onClearChat} onClose={() => { setConfirming(false); ref.current?.querySelector("button")?.focus(); }}>
          Every question and answer in this conversation will be removed. This cannot be undone. Your documents are not affected.
        </ConfirmDialog>
      )}
    </div>
  );
}

/** The bar above an open conversation: its title and what can be done with it. */
export default function ChatActions({ title, transcript, canClear, onClearChat, onExportChat, onNewQuestion }) {
  return (
    <div className="chat-actions">
      <h1 className="min-w-0 flex-1 truncate font-semibold" title={title}>{title}</h1>
      <button type="button" onClick={onNewQuestion} className="button-secondary"><PlusIcon className="h-4 w-4" /><span className="max-sm:sr-only">New question</span></button>
      <ShareMenu chatTitle={title} transcript={transcript} />
      <IconButton label="Export conversation" onClick={onExportChat}><ArrowDownTrayIcon className="h-5 w-5" /></IconButton>
      <MoreMenu canClear={canClear} onClearChat={onClearChat} />
    </div>
  );
}
