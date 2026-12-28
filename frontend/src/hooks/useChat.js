import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { readStored, useLocalStorage } from "./useLocalStorage";
import { getApiError, sendChatMessage } from "../api/chatApi";
import { apiKeyStorageKey, DEFAULT_PROVIDER, providerStorageKey } from "../utils/providers";

const createId = () => `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

function makeChat(title = "New Chat") {
  return { id: createId(), title, createdAt: new Date().toISOString(), messages: [] };
}

const HISTORY_TURNS = 6;

/** Completed question/answer pairs only: failed or interrupted turns would mislead the model. */
function toHistory(messages) {
  const turns = [];
  messages.forEach((message, index) => {
    const question = messages[index - 1];
    if (message.role === "assistant" && message.status === "done" && question?.role === "user") {
      turns.push([{ role: "user", content: question.content }, { role: "assistant", content: message.content }]);
    }
  });
  return turns.slice(-HISTORY_TURNS).flat();
}

export function useChat(workspaceId) {
  const key = useCallback((name) => `iki:${workspaceId}:${name}`, [workspaceId]);
  const [chats, setChats] = useLocalStorage(key("conversations"), []);
  const [activeChatId, setActiveChatId] = useLocalStorage(key("active-conversation"), null);
  const [model, setModel] = useLocalStorage(key("model"), "Industrial AI");
  const [isLoading, setIsLoading] = useState(false);
  const requestRef = useRef(null);
  const activeRef = useRef(true);

  useEffect(() => {
    activeRef.current = true; // StrictMode runs the cleanup once before the real mount
    return () => {
      activeRef.current = false;
      requestRef.current?.abort();
    };
  }, []);

  // No request survives a page load, so an answer still marked "typing" was interrupted.
  useEffect(() => {
    setChats((prev) => prev.map((chat) => chat.messages.some((message) => message.status === "typing")
      ? { ...chat, messages: chat.messages.map((message) => message.status === "typing"
        ? { ...message, content: "This answer was interrupted. Please ask again.", status: "error" } : message) }
      : chat));
  }, [setChats]);

  const activeChat = chats.find((chat) => chat.id === activeChatId) || null;

  useEffect(() => {
    if (!activeChatId && chats.length > 0) setActiveChatId(chats[0].id);
  }, [activeChatId, chats, setActiveChatId]);

  const startNewChat = useCallback(() => {
    const chat = chats.find(({ messages }) => !messages.length) || makeChat(); // reuse an empty one
    setChats((prev) => [chat, ...prev.filter(({ id }) => id !== chat.id)]);
    setActiveChatId(chat.id);
    return chat.id;
  }, [chats, setActiveChatId, setChats]);

  const updateMessages = useCallback((chatId, updater) => {
    setChats((prev) => prev.map((chat) => chat.id === chatId ? { ...chat, messages: updater(chat.messages) } : chat));
  }, [setChats]);

  const sendMessage = useCallback(async (text, { replaceFrom, fresh = false, scope } = {}) => {
    if (!text?.trim() || isLoading) return;
    const continuing = !fresh && activeChat;
    const chatId = continuing ? activeChat.id : startNewChat();

    const earlier = (continuing ? activeChat.messages : []).slice(0, replaceFrom);
    updateMessages(chatId, (messages) => [...messages.slice(0, replaceFrom), { id: createId(), role: "user", content: text.trim(), scope }]);
    setChats((prev) => prev.map((chat) => chat.id === chatId && chat.title === "New Chat"
      ? { ...chat, title: text.trim().substring(0, 40) } : chat));

    const assistantId = createId();
    updateMessages(chatId, (messages) => [...messages, { id: assistantId, role: "assistant", content: "", status: "typing" }]);
    const controller = new AbortController();
    requestRef.current = controller;
    setIsLoading(true);
    try {
      const provider = readStored(providerStorageKey(workspaceId), DEFAULT_PROVIDER);
      const data = await sendChatMessage(text, {
        provider,
        apiKey: readStored(apiKeyStorageKey(workspaceId, provider), "").trim(),
        history: toHistory(earlier),
        tags: scope,
        signal: controller.signal,
      });
      if (!activeRef.current || requestRef.current !== controller) return;
      updateMessages(chatId, (messages) => messages.map((message) => message.id === assistantId
        ? { ...message, content: data.answer, status: "done", sources: data.sources || [], grounded: data.grounded } : message));
    } catch (err) {
      if (err?.name === "CanceledError" || err?.name === "AbortError" || !activeRef.current) return;
      const errorMessage = getApiError(err, "Failed to contact the knowledge service.");
      toast.error(errorMessage);
      updateMessages(chatId, (messages) => messages.map((message) => message.id === assistantId
        ? { ...message, content: `Unable to answer this question: ${errorMessage}`, status: "error" } : message));
    } finally {
      if (activeRef.current && requestRef.current === controller) {
        requestRef.current = null;
        setIsLoading(false);
      }
    }
  }, [activeChat, isLoading, workspaceId, setChats, startNewChat, updateMessages]);

  const regenerateLast = async () => {
    const messages = activeChat?.messages || [];
    const index = messages.findLastIndex((message) => message.role === "user");
    if (index >= 0) await sendMessage(messages[index].content, { replaceFrom: index, scope: messages[index].scope });
  };
  const reactToMessage = (messageId, reaction) => {
    if (activeChat) updateMessages(activeChat.id, (messages) => messages.map((message) => message.id === messageId ? { ...message, reaction } : message));
  };
  const deleteChatById = (id) => {
    setChats((prev) => prev.filter((chat) => chat.id !== id));
    if (activeChatId === id) setActiveChatId(null);
  };
  const clearActiveChat = () => {
    if (activeChat) {
      setChats((prev) => prev.map((chat) => chat.id === activeChat.id ? { ...chat, title: "New Chat", messages: [] } : chat));
      toast.success("Chat cleared");
    }
  };
  const clearAllChats = () => {
    setChats([]);
    setActiveChatId(null);
    toast.success("All chats cleared");
  };

  return { chats, activeChat, activeChatId, setActiveChatId, isLoading, model, setModel, startNewChat, sendMessage, regenerateLast, reactToMessage, deleteChatById, clearActiveChat, clearAllChats };
}
