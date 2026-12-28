import { useEffect, useRef, useState } from "react";
import { Toaster, toast } from "react-hot-toast";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import ChatWindow from "./components/ChatWindow";
import WorkspaceHome from "./components/WorkspaceHome";
import ChatInput from "./components/ChatInput";
import SettingsModal from "./components/SettingsModal";
import DocumentPreview from "./components/DocumentPreview";
import UserProfile from "./components/UserProfile";
import { useAuth } from "./AuthContext";
import { useChat } from "./hooks/useChat";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useProviderKey } from "./hooks/useProviderKey";
import { deleteDocument, getApiError, getServiceHealth, listDocuments, loadSampleDocuments, saveDocumentTags, uploadDocuments } from "./api/chatApi";
import { chatTranscript } from "./utils/transcript";
import { NO_TAGS, pruneTags, tagNames, tagsInUse } from "./utils/tags";
import { isSupportedUpload, uploadSummary } from "./utils/uploads";
import AuthPage from "./components/AuthPage";

function Workspace({ workspaceId, user, navigate }) {
  const { chats, activeChat, activeChatId, setActiveChatId, isLoading, startNewChat, sendMessage, regenerateLast, deleteChatById, clearActiveChat } = useChat(workspaceId);
  const [sidebarCollapsed, setSidebarCollapsed] = useLocalStorage("forge_sidebar_collapsed", false);
  const [documents, setDocuments] = useLocalStorage(`iki:${workspaceId}:documents`, []);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settings = useProviderKey(workspaceId);
  const [isUploading, setIsUploading] = useState(false);
  const [serviceStatus, setServiceStatus] = useState(null);
  const uploadRequest = useRef(null);
  const [view, setView] = useState(() => activeChat?.messages.length ? "chat" : "documents");
  const [documentsStatus, setDocumentsStatus] = useState("loading");
  const [documentsAttempt, setDocumentsAttempt] = useState(0);
  const [draft, setDraft] = useState("");
  const questionRef = useRef(null);
  const [chosenScope, setScope] = useState(NO_TAGS);
  const scope = pruneTags(chosenScope, tagsInUse(documents));
  const [citation, setCitation] = useState(null); // the source being read: { doc, page, passage }
  const openChat = view === "chat" ? activeChat : null;

  useEffect(() => {
    let active = true;
    getServiceHealth().then((data) => active && setServiceStatus(data?.status === "healthy" ? "healthy" : null)).catch(() => active && setServiceStatus(null));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!user?.id) {
      setDocuments([]);
      setDocumentsStatus("ready");
      return undefined;
    }
    const controller = new AbortController();
    setDocumentsStatus("loading");
    listDocuments({ signal: controller.signal })
      .then((data) => { setDocuments(Array.isArray(data?.documents) ? data.documents : []); setDocumentsStatus("ready"); })
      .catch(() => { if (!controller.signal.aborted) setDocumentsStatus("error"); }); // keep showing the last known list
    return () => controller.abort();
  }, [user?.id, setDocuments, documentsAttempt]);

  useEffect(() => () => uploadRequest.current?.abort(), []);

  const handleUpload = async (files) => {
    if (!user?.id) { toast.error("Sign in to upload documents."); navigate("/login"); return; }
    if (files.some((file) => !isSupportedUpload(file))) { toast.error("Only PDF, DOCX, TXT, MD and CSV files can be uploaded."); return; }
    await addDocuments((options) => uploadDocuments(files, options));
  };

  const handleLoadSamples = () => {
    if (!user?.id) { toast.error("Sign in to load the sample documents."); navigate("/login"); return; }
    addDocuments(loadSampleDocuments);
  };

  /** Runs an upload-like request, then reloads the list. */
  const addDocuments = async (send) => {
    const controller = new AbortController();
    uploadRequest.current = controller;
    setIsUploading(true);
    try {
      const result = await send({ signal: controller.signal });
      if (uploadRequest.current !== controller) return;
      // Reload the server-owned list instead of trusting a stale local upload result.
      const current = await listDocuments({ signal: controller.signal });
      if (uploadRequest.current !== controller) return;
      setDocuments(Array.isArray(current?.documents) ? current.documents : []);
      setDocumentsStatus("ready");
      const summary = uploadSummary(result);
      toast.success(summary.added);
      summary.failed.forEach((message) => toast.error(message, { duration: 8000 }));
    } catch (error) {
      if (error?.name !== "CanceledError" && error?.name !== "AbortError") toast.error(getApiError(error, "Upload failed. Please try again."));
    } finally {
      if (uploadRequest.current === controller) {
        uploadRequest.current = null;
        setIsUploading(false);
      }
    }
  };

  const handleSaveTags = async (doc, tags) => {
    const saved = await saveDocumentTags(doc.id, tags);
    setDocuments((current) => current.map((item) => item.id === doc.id ? saved : item));
  };

  const handleDeleteDocuments = async (docs) => {
    let deleted = 0;
    const failed = [];
    for (const doc of docs) { // one at a time: the server removes them one by one anyway
      try {
        await deleteDocument(doc.id);
        deleted += 1;
        setDocuments((current) => current.filter((item) => item.id !== doc.id));
      } catch (error) {
        failed.push(`${doc.name}: ${getApiError(error, "could not be deleted.")}`);
      }
    }
    if (deleted) toast.success(deleted === 1 ? "Document deleted." : `${deleted} documents deleted.`);
    if (failed.length) toast.error(failed.length === 1 ? failed[0] : `${failed.length} documents could not be deleted. Please try again.`, { duration: 8000 });
  };

  const openSettings = () => { setMobileSidebarOpen(false); setSettingsOpen(true); };
  const show = (next) => { setView(next); setMobileSidebarOpen(false); };
  // Asked from the documents page, a question starts its own conversation.
  const ask = (text) => { sendMessage(text, { fresh: view !== "chat", scope: tagNames(scope).length ? scope : undefined }); setView("chat"); };
  const suggest = (text) => { setDraft(text); questionRef.current?.focus(); };
  const title = view === "documents" ? "Documents" : openChat?.messages.length ? openChat.title : "New conversation";

  const handleExport = async () => {
    if (!openChat?.messages.length) { toast.error("There is no conversation to export yet."); return; }
    try {
      const { exportChatAsPdf } = await import("./utils/exportChat"); // the PDF library is large: load it on demand
      exportChatAsPdf(openChat);
    } catch {
      toast.error("The conversation could not be exported.");
    }
  };

  return <div className="flex h-dvh overflow-hidden bg-[var(--color-background)] text-[var(--color-text)]">
    <Sidebar chats={chats} view={view} onOpenDocuments={() => show("documents")} onOpenChat={() => show("chat")} activeChatId={activeChatId} onSelectChat={(id) => { setActiveChatId(id); show("chat"); }} onNewChat={() => { startNewChat(); show("chat"); questionRef.current?.focus(); }} onDeleteChat={deleteChatById} onOpenProfile={() => setProfileOpen(true)} collapsed={sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed((value) => !value)} mobileOpen={mobileSidebarOpen} onCloseMobile={() => setMobileSidebarOpen(false)} onOpenSettings={openSettings} user={user} />
    <div className="flex min-w-0 flex-1 flex-col" inert={mobileSidebarOpen}><Header title={title} user={user} transcript={chatTranscript(openChat)} serviceStatus={serviceStatus} canClear={Boolean(openChat?.messages.length) && !isLoading} onClearChat={clearActiveChat} onExportChat={handleExport} onOpenSidebar={() => setMobileSidebarOpen(true)} onOpenProfile={() => setProfileOpen(true)} />
      <main className="min-h-0 flex-1 overflow-y-auto">{view === "chat"
        ? <ChatWindow messages={openChat?.messages || []} documents={documents} onSelectSuggestion={suggest} onOpenDocuments={() => show("documents")} onOpenSource={setCitation} onRegenerate={settings.hasKey ? regenerateLast : openSettings} isLoading={isLoading} />
        : <WorkspaceHome documents={documents} status={documentsStatus} onRetry={() => setDocumentsAttempt((count) => count + 1)} onSelectSuggestion={suggest} onUpload={handleUpload} isUploading={isUploading} onDeleteDocuments={handleDeleteDocuments} onSaveTags={handleSaveTags} onLoadSamples={handleLoadSamples} />}</main>
      <ChatInput ref={questionRef} text={draft} onTextChange={setDraft} canAttach={view === "chat"} documents={documents} scope={scope} onScopeChange={setScope} onSend={ask} isLoading={isLoading} onUpload={handleUpload} isUploading={isUploading} hasKey={settings.hasKey} providerLabel={settings.providerLabel} onOpenSettings={openSettings} />
    </div>
    {settingsOpen && <SettingsModal settings={settings} onClose={() => setSettingsOpen(false)} />}
    {citation && <DocumentPreview {...citation} onClose={() => setCitation(null)} />}
    <UserProfile open={profileOpen} onClose={() => setProfileOpen(false)} onSignIn={() => navigate("/login")} onSignOut={() => navigate("/login")} />
  </div>;
}

export default function App() {
  const { user, loading, unreachable, retry } = useAuth();
  const [path, setPath] = useState(() => window.location.pathname);
  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  const navigate = (to) => {
    if (window.location.pathname !== to) window.history.pushState({}, "", to);
    setPath(to);
  };
  const onAuthPage = path === "/login" || path === "/register";
  useEffect(() => {
    if (user && onAuthPage) { window.history.replaceState({}, "", "/"); setPath("/"); }
  }, [user, onAuthPage]);
  if (onAuthPage && !user) return <AuthPage mode={path.slice(1)} onNavigate={navigate} />;
  // Auth restoration finishes before a user's protected document list is requested.
  if (loading) return <p role="status" className="grid h-dvh place-items-center text-sm text-[var(--color-muted)]">Opening your workspace…</p>;
  if (unreachable) return (
    <main className="grid h-dvh place-content-center justify-items-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">The server cannot be reached</h1>
      <p className="max-w-sm text-sm leading-6 text-[var(--color-muted)]">Your documents and conversations are safe. Check your connection, then try again.</p>
      <button type="button" onClick={retry} className="button-primary">Try again</button>
    </main>
  );
  const workspaceId = user?.id || "guest";
  return <><Workspace key={workspaceId} workspaceId={workspaceId} user={user} navigate={navigate} /><Toaster position="top-center" toastOptions={{ style: { background: "#FFFFFF", color: "#1C2924", border: "1px solid #DFE2D8", boxShadow: "0 10px 30px rgba(28, 41, 36, 0.12)" } }} /></>;
}
