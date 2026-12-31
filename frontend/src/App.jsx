import { useEffect, useRef, useState, useLayoutEffect } from "react";
import { Toaster, toast } from "react-hot-toast";
import TopBar from "./components/TopBar";
import BottomNav from "./components/BottomNav";
import ChatActions from "./components/ChatActions";
import ChatWindow from "./components/ChatWindow";
import DocumentsPage from "./components/DocumentsPage";
import HomePage from "./components/HomePage";
import QuestionBox from "./components/QuestionBox";
import SettingsPage from "./components/SettingsPage";
import LandingPage from "./components/LandingPage";
import HistoryPage from "./components/HistoryPage";
import DocumentPreview from "./components/DocumentPreview";
import UploadList from "./components/UploadList";
import UserProfile from "./components/UserProfile";
import { useAuth } from "./AuthContext";
import { useChat } from "./hooks/useChat";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { applyTheme, savedTheme, saveTheme } from "./utils/theme";
import { useUploads } from "./hooks/useUploads";
import { useProviderKey } from "./hooks/useProviderKey";
import { deleteDocument, getApiError, getServiceHealth, listDocuments, loadSampleDocuments, saveDocumentTags } from "./api/chatApi";
import { SCREENS, viewOf } from "./utils/routes";
import { chatTranscript } from "./utils/transcript";
import { NO_TAGS, pruneTags, tagNames, tagsInUse } from "./utils/tags";
import { isSupportedUpload } from "./utils/uploads";
import AuthPage from "./components/AuthPage";

function Workspace({ workspaceId, user, view, navigate, theme, onThemeChange }) {
  const { chats, activeChat, setActiveChatId, isLoading, sendMessage, regenerateLast, deleteChatById, clearActiveChat } = useChat(workspaceId);
  const [documents, setDocuments] = useLocalStorage(`iki:${workspaceId}:documents`, []);
  const [profileOpen, setProfileOpen] = useState(false);
  const settings = useProviderKey(workspaceId);
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [serviceStatus, setServiceStatus] = useState(null);
  const [documentsStatus, setDocumentsStatus] = useState("loading");
  const [documentsAttempt, setDocumentsAttempt] = useState(0);
  const [draft, setDraft] = useState("");
  const questionRef = useRef(null);
  const [chosenScope, setScope] = useState(NO_TAGS);
  const scope = pruneTags(chosenScope, tagsInUse(documents));
  const [focusId, setFocusId] = useState(); // the past question to show in the open conversation
  const [citation, setCitation] = useState(null); // the document being read: { doc, page, passage }
  const openChat = view === "chat" ? activeChat : null;
  const title = openChat?.messages.length ? openChat.title : "New conversation";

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

  useEffect(() => { document.title = `${view === "chat" ? "Answer" : SCREENS.find(({ id }) => id === view).label} | IIB`; }, [view]);

  /** Reloads the server-owned list. The upload itself succeeded, so a failure here only marks the list as out of date. */
  const refreshDocuments = async () => {
    try {
      const data = await listDocuments();
      setDocuments(Array.isArray(data?.documents) ? data.documents : []);
      setDocumentsStatus("ready");
    } catch {
      setDocumentsStatus("error");
    }
  };

  const uploads = useUploads(async (name) => {
    await refreshDocuments();
    toast.success(`${name} is ready for questions.`, { id: "upload" }); // one message, also for many files
  });

  const handleUpload = (files) => {
    if (!user?.id) { toast.error("Sign in to upload documents."); navigate("/login"); return; }
    if (files.some((file) => !isSupportedUpload(file))) toast.error("Only PDF, DOCX, TXT, MD and CSV files can be uploaded.");
    uploads.add(files.filter(isSupportedUpload));
  };

  const handleLoadSamples = async () => {
    if (!user?.id) { toast.error("Sign in to load the sample documents."); navigate("/login"); return; }
    setLoadingSamples(true);
    try {
      await loadSampleDocuments();
      await refreshDocuments();
      toast.success("Sample documents added.");
    } catch (error) {
      toast.error(getApiError(error, "The sample documents could not be loaded. Please try again."));
    } finally {
      setLoadingSamples(false);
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

  const openSettings = () => navigate("/settings"); // the draft stays here, so a typed question is kept
  // Asked from the Ask screen, a question starts its own conversation.
  const ask = (text) => { setFocusId(undefined); sendMessage(text, { fresh: view !== "chat", scope: tagNames(scope).length ? scope : undefined }); navigate("/chat"); };
  const suggest = (text) => { setDraft(text); questionRef.current?.focus(); };

  const handleExport = async () => {
    if (!openChat?.messages.length) { toast.error("There is no conversation to export yet."); return; }
    try {
      const { exportChatAsPdf } = await import("./utils/exportChat"); // the PDF library is large: load it on demand
      exportChatAsPdf(openChat);
    } catch {
      toast.error("The conversation could not be exported.");
    }
  };

  const openChatById = (id, questionId) => { setActiveChatId(id); setFocusId(questionId); navigate("/chat"); };
  const regenerate = () => { setFocusId(undefined); regenerateLast(); };
  const questionBox = <QuestionBox ref={questionRef} home={view === "ask"} text={draft} onTextChange={setDraft} documents={documents} scope={scope} onScopeChange={setScope} onOpenDocuments={() => navigate("/documents")} onSend={ask} isLoading={isLoading} onUpload={handleUpload} hasKey={settings.hasKey} providerLabel={settings.providerLabel} onOpenSettings={openSettings} />;

  return <div className="flex h-dvh flex-col overflow-hidden md:flex-row bg-[var(--color-background)] text-[var(--color-text)]">
    <TopBar view={view} user={user} navigate={navigate} chats={chats} openChatId={openChat?.id} onOpenChat={openChatById} theme={theme} onThemeChange={onThemeChange} onOpenProfile={() => setProfileOpen(true)} />
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    {view === "chat" && <ChatActions title={title} transcript={chatTranscript(openChat)} canClear={Boolean(openChat?.messages.length) && !isLoading} onClearChat={clearActiveChat} onExportChat={handleExport} onNewQuestion={() => navigate("/")} />}
    <main key={view} className="relative min-h-0 flex-1 overflow-y-auto">
      {view === "ask" && <HomePage questionBox={questionBox} documents={documents} status={documentsStatus} uploads={uploads} loadingSamples={loadingSamples} chats={chats} navigate={navigate} onSuggest={suggest} onRetry={() => setDocumentsAttempt((count) => count + 1)} onUpload={handleUpload} onLoadSamples={handleLoadSamples} onOpenDocument={(doc) => setCitation({ doc })} onSaveTags={handleSaveTags} onOpenChat={openChatById} />}
      {view === "chat" && <ChatWindow messages={openChat?.messages || []} documents={documents} onSelectSuggestion={suggest} onOpenDocuments={() => navigate("/documents")} onOpenSource={setCitation} focusId={focusId} onOpenSettings={openSettings} onRegenerate={settings.hasKey ? regenerate : openSettings} isLoading={isLoading} />}
      {view === "documents" && <DocumentsPage documents={documents} status={documentsStatus} onRetry={() => setDocumentsAttempt((count) => count + 1)} onUpload={handleUpload} uploads={uploads} loadingSamples={loadingSamples} onDeleteDocuments={handleDeleteDocuments} onSaveTags={handleSaveTags} onLoadSamples={handleLoadSamples} />}
      {view === "history" && <HistoryPage chats={chats} onOpen={openChatById} onDelete={deleteChatById} onAsk={() => navigate("/")} />}
      {view === "settings" && <SettingsPage settings={settings} serviceStatus={serviceStatus} theme={theme} onThemeChange={onThemeChange} />}
    </main>
    {view === "chat" && <div className="question-strip"><div className="mx-auto max-w-[860px]"><UploadList uploads={uploads} className="mb-3 max-h-40 overflow-y-auto" />{questionBox}</div></div>}
    </div>
    <BottomNav view={view} navigate={navigate} />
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
  const [theme, setTheme] = useState(savedTheme);
  const signingIn = onAuthPage && !user;
  useLayoutEffect(() => applyTheme(signingIn ? undefined : theme), [signingIn, theme]);
  if (signingIn) return <AuthPage mode={path.slice(1)} onNavigate={navigate} />;
  // Auth restoration finishes before a user's protected document list is requested.
  if (loading) return <p role="status" className="grid h-dvh place-items-center text-sm text-[var(--color-muted)]">Opening your workspace…</p>;
  if (unreachable) return (
    <main className="grid h-dvh place-content-center justify-items-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">The server cannot be reached</h1>
      <p className="max-w-sm text-sm leading-6 text-[var(--color-muted)]">Your documents and conversations are safe. Check your connection, then try again.</p>
      <button type="button" onClick={retry} className="button-primary">Try again</button>
    </main>
  );
  const changeTheme = (id) => { saveTheme(id); setTheme(id); };
  if (!user && viewOf(path) === "ask") return <LandingPage navigate={navigate} theme={theme} onThemeChange={changeTheme} />;
  const workspaceId = user?.id || "guest";
  return <><Workspace key={workspaceId} workspaceId={workspaceId} user={user} view={viewOf(path)} navigate={navigate} theme={theme} onThemeChange={changeTheme} /><Toaster position="top-center" containerStyle={{ top: 80 }} toastOptions={{ style: { background: "var(--color-surface)", color: "var(--color-text)", border: "1px solid var(--color-border)", boxShadow: "0 10px 30px rgba(28, 41, 36, 0.12)" } }} /></>;
}
