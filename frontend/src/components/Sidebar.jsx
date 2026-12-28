import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChatBubbleLeftRightIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  FolderOpenIcon,
  Cog6ToothIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { initials } from "../utils/user";
import ConfirmDialog from "./ConfirmDialog";

const cx = (...classes) => classes.filter(Boolean).join(" ");

const nameOf = ({ title }) => !title || title === "New Chat" ? "New conversation" : title;

function SectionLabel({ children }) {
  return <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">{children}</p>;
}

function NavItem({ icon: Icon, label, active, collapsed, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
        collapsed && "justify-center px-0",
        active
          ? "bg-[var(--color-green-soft)] text-[var(--color-primary)]"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      )}
    >
      <Icon className={cx("h-[18px] w-[18px] shrink-0", active ? "text-[var(--color-primary)]" : "text-slate-600")} />
      {!collapsed && <span className="truncate">{label}</span>}
    </button>
  );
}

export default function Sidebar({
  chats,
  view,
  onOpenDocuments,
  onOpenChat,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  onOpenProfile,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenSettings,
  user,
}) {
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState(null);
  const drawer = useRef(null);
  const accountName = user ? user.name || user.email : "Guest workspace";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chats.filter((chat) => (chat.title || "").toLowerCase().includes(q));
  }, [chats, query]);

  // The mobile drawer takes focus, closes with Escape or when the window becomes wide, and gives focus back.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const opener = document.activeElement;
    drawer.current?.focus();
    const wide = window.matchMedia("(min-width: 1024px)");
    wide.addEventListener("change", onCloseMobile);
    const onKey = (e) => e.key === "Escape" && onCloseMobile();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onCloseMobile);
      opener?.focus?.();
    };
  }, [mobileOpen, onCloseMobile]);

  // The mobile drawer is always shown expanded; only desktop can collapse.
  const renderContent = (isCollapsed) => (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-white text-slate-700">
      {/* Brand */}
      <div className={cx("flex h-16 shrink-0 items-center border-b border-slate-200 px-3", isCollapsed ? "justify-center" : "justify-between")}>
        {!isCollapsed && (
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)] text-[11px] font-bold tracking-wide text-white shadow-sm">
              IIB
            </span>
            <span className="min-w-0 leading-tight">
              <strong className="block truncate text-sm font-semibold text-slate-900">Industrial Intelligence</strong>
              <small className="block text-xs text-slate-600">Brain</small>
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden h-8 w-8 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
        >
          {isCollapsed ? <ChevronDoubleRightIcon className="h-4 w-4" /> : <ChevronDoubleLeftIcon className="h-4 w-4" />}
        </button>
        <button type="button" onClick={onCloseMobile} aria-label="Close navigation" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"><XMarkIcon className="h-5 w-5" /></button>
      </div>

      {/* Primary action */}
      <div className="shrink-0 px-3 pt-4">
        <button
          type="button"
          onClick={onNewChat}
          title={isCollapsed ? "New conversation" : undefined}
          className={cx(
            "flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] text-sm font-medium text-white shadow-sm transition-colors",
            "hover:bg-[var(--color-primary-hover)] "
          )}
        >
          <PlusIcon className="h-4 w-4" />
          {!isCollapsed && "New conversation"}
        </button>
      </div>

      {/* Navigation */}
      <nav className="shrink-0 space-y-1 px-3 pt-4" aria-label="Workspace">
        <NavItem icon={FolderOpenIcon} label="Documents" active={view === "documents"} collapsed={isCollapsed} onClick={onOpenDocuments} />
        <NavItem icon={ChatBubbleLeftRightIcon} label="Knowledge chat" active={view === "chat"} collapsed={isCollapsed} onClick={onOpenChat} />
      </nav>

      {/* Conversations */}
      <section className="mt-4 flex min-h-[200px] flex-1 flex-col border-t border-slate-200 px-3 pt-4">
        {!isCollapsed && (
          <>
            <label className="relative block">
              <span className="sr-only">Search conversations</span>
              <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search conversations"
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-600 transition focus:bg-white"
              />
            </label>
            <div className="mt-4 px-1">
              <SectionLabel>Conversations</SectionLabel>
            </div>
          </>
        )}

        <div className="mt-2 min-h-0 flex-1 space-y-0.5 overflow-y-auto pb-3 [scrollbar-width:thin]">
          <AnimatePresence initial={false}>
            {filtered.map((chat) => {
              const active = view === "chat" && activeChatId === chat.id;
              return (
                <motion.div
                  key={chat.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="group relative"
                >
                  <button
                    type="button"
                    onClick={() => onSelectChat(chat.id)}
                    title={nameOf(chat)}
                    aria-current={active ? "true" : undefined}
                    className={cx(
                      "flex h-9 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors",
                                  isCollapsed && "justify-center px-0",
                      active
                        ? "bg-slate-100 font-medium text-slate-900"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    )}
                  >
                    <ChatBubbleLeftRightIcon className={cx("h-4 w-4 shrink-0", active ? "text-[var(--color-primary)]" : "text-slate-600")} />
                    {!isCollapsed && <span className="truncate pr-6">{nameOf(chat)}</span>}
                  </button>
                  {!isCollapsed && (
                    <button
                      type="button"
                      onClick={() => setDeleting(chat)}
                      aria-label={`Delete conversation ${nameOf(chat)}`}
                      className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-slate-600 opacity-0 transition hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>

          {!isCollapsed && filtered.length === 0 && (
            <p className="px-3 py-6 text-center text-xs leading-5 text-slate-600">
              {query ? "No conversations match your search" : "No conversations yet. Ask a question to start one."}
            </p>
          )}
        </div>
      </section>

      {/* Settings and user */}
      <div className="shrink-0 space-y-1 border-t border-slate-200 p-3">
        <NavItem icon={Cog6ToothIcon} label="Settings" collapsed={isCollapsed} onClick={onOpenSettings} />
        <button
          type="button"
          onClick={onOpenProfile}
          title={isCollapsed ? accountName : undefined}
          className={cx(
            "flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-slate-50",
              isCollapsed && "justify-center"
          )}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
            {initials(user)}
          </span>
          {!isCollapsed && (
            <span className="min-w-0 leading-tight">
              <strong className="block truncate text-sm font-medium text-slate-900">{accountName}</strong>
              <small className="block text-xs text-slate-600">{user ? "Signed in" : "Local session"}</small>
            </span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <motion.aside
        animate={{ width: collapsed ? 72 : 280 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="relative hidden h-screen shrink-0 overflow-hidden border-r border-slate-200 bg-white lg:block"
        aria-label="Sidebar"
      >
        {renderContent(collapsed)}
      </motion.aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 outline-none w-[min(288px,88vw)] border-r border-slate-200 bg-white shadow-xl lg:hidden"
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              ref={drawer}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
            >
              {renderContent(false)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {deleting && (
        <ConfirmDialog title="Delete this conversation?" confirmLabel="Delete conversation" onConfirm={() => onDeleteChat(deleting.id)} onClose={() => setDeleting(null)}>
          {`"${nameOf(deleting)}" and its messages will be removed. This cannot be undone. Your documents are not affected.`}
        </ConfirmDialog>
      )}
    </>
  );
}
