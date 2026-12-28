import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownTrayIcon,
  Bars3Icon,
  CheckIcon,
  EllipsisHorizontalIcon,
  EnvelopeIcon,
  ClipboardIcon,
  ShareIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { initials } from "../utils/user";
import ConfirmDialog from "./ConfirmDialog";
import Tooltip from "./Tooltip";

const cx = (...classes) => classes.filter(Boolean).join(" ");

function IconButton({ label, children, className, ...props }) {
  return (
    <button
      type="button"
      {...props}
      title={label}
      aria-label={label}
      className={cx(
        "inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors",
        "hover:bg-slate-100 hover:text-slate-900",
        className
      )}
    >
      {children}
    </button>
  );
}

/** Closes a menu on an outside click or Escape. */
function useDismiss(ref, open, close) {
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && close();
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      close();
      ref.current?.querySelector("button")?.focus(); // back to the button that opened it
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, open, close]);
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

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(transcript);
    } catch {
      // Fallback for browsers/contexts without the Clipboard API.
      const input = document.createElement("textarea");
      input.value = transcript;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
    }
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
    "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50 ";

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
        className={cx(
          "inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition-colors",
          "hover:bg-slate-50 ",
          blocked && "cursor-not-allowed opacity-60",
          open && "bg-slate-50"
        )}
      >
        <ShareIcon className="h-4 w-4" />
        <span className="hidden sm:inline">Share</span>
      </button>}</Tooltip>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-72 origin-top-right rounded-xl border border-slate-200 bg-white p-2 shadow-lg ring-1 ring-black/5"
        >
          <div className="px-3 pb-2 pt-1.5">
            <p className="text-sm font-semibold text-slate-900">Share conversation</p>
            <p className="mt-0.5 truncate text-xs text-slate-600" title={title}>{title}</p>
          </div>

          <button type="button" role="menuitem" onClick={copyText} className={itemClass}>
            {copied ? <CheckIcon className="h-4 w-4 text-[var(--color-primary)]" /> : <ClipboardIcon className="h-4 w-4 text-slate-600" />}
            <span className={copied ? "font-medium text-[var(--color-primary)]" : ""}>{copied ? "Conversation copied" : "Copy conversation"}</span>
          </button>
          <button type="button" role="menuitem" onClick={emailText} className={itemClass}>
            <EnvelopeIcon className="h-4 w-4 text-slate-600" />
            Share via email
          </button>
          {canNativeShare && (
            <button type="button" role="menuitem" onClick={nativeShare} className={itemClass}>
              <ShareIcon className="h-4 w-4 text-slate-600" />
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
        <div role="menu" aria-label="More actions" className="absolute right-0 z-30 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          <button
            ref={itemRef}
            type="button"
            role="menuitem"
            aria-disabled={!canClear}
            onClick={() => { if (canClear) { setOpen(false); setConfirming(true); } }}
            className={cx("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm", canClear ? "text-red-700 hover:bg-red-50" : "cursor-not-allowed text-slate-600")}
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

export default function Header({
  title,
  serviceStatus,
  transcript,
  user,
  canClear,
  onClearChat,
  onExportChat,
  onOpenSidebar,
  onOpenProfile,
}) {
  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
      {/* Left: navigation + title */}
      <div className="flex min-w-0 items-center gap-3">
        <IconButton label="Open navigation" onClick={onOpenSidebar} className="lg:hidden">
          <Bars3Icon className="h-5 w-5" />
        </IconButton>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">Workspace</p>
          <h1 className="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
            {title}
          </h1>
        </div>
      </div>

      {/* Right: status + actions */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {serviceStatus === "healthy" && (
          <span className="mr-1 hidden items-center gap-1.5 rounded-full bg-[var(--color-green-soft)] px-2.5 py-1 text-xs font-medium text-[var(--color-primary)] md:inline-flex">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--color-primary)] opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]" />
            </span>
            Service available
          </span>
        )}

        <ShareMenu chatTitle={title} transcript={transcript} />

        <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" aria-hidden="true" />

        <IconButton label="Export conversation" onClick={onExportChat}>
          <ArrowDownTrayIcon className="h-5 w-5" />
        </IconButton>
        <MoreMenu canClear={canClear} onClearChat={onClearChat} />

        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Open profile"
          className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-300 "
        >
          {initials(user)}
        </button>
      </div>
    </header>
  );
}
