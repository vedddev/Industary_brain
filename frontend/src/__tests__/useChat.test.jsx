import { StrictMode } from "react";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sendChatMessage } from "../api/chatApi";
import { useChat } from "../hooks/useChat";

vi.mock("../api/chatApi", () => ({ sendChatMessage: vi.fn(), getApiError: (error) => error.message }));

const mount = () => renderHook(() => useChat("u1"), { wrapper: StrictMode });
const stored = (name, value) => localStorage.setItem(`iki:u1:${name}`, JSON.stringify(value));
const messages = (hook) => hook.result.current.activeChat.messages;

beforeEach(() => {
  localStorage.clear();
  sendChatMessage.mockReset().mockResolvedValue({ answer: "The answer", sources: [], grounded: true });
});
afterEach(cleanup);

test("shows the answer and re-enables sending under StrictMode", async () => {
  const hook = mount();
  await act(() => hook.result.current.sendMessage("Question"));
  expect(messages(hook)[1]).toMatchObject({ content: "The answer", status: "done" });
  expect(hook.result.current.isLoading).toBe(false);
});

test("sends the saved API key without JSON quotes", async () => {
  stored("provider-api-key", "gsk_test");
  const hook = mount();
  await act(() => hook.result.current.sendMessage("Question"));
  expect(sendChatMessage.mock.calls[0][1]).toMatchObject({ provider: "groq", apiKey: "gsk_test" });
});

test("sends the key that belongs to the selected provider", async () => {
  stored("provider", "openai");
  stored("provider-api-key", "gsk_test");
  stored("provider-api-key:openai", "sk-openai");
  const hook = mount();
  await act(() => hook.result.current.sendMessage("Question"));
  expect(sendChatMessage.mock.calls[0][1]).toMatchObject({ provider: "openai", apiKey: "sk-openai" });
});

test("sends earlier completed turns as history, leaving out failures", async () => {
  const hook = mount();
  await act(() => hook.result.current.sendMessage("First"));
  sendChatMessage.mockRejectedValueOnce(new Error("offline"));
  await act(() => hook.result.current.sendMessage("Failed"));
  await act(() => hook.result.current.sendMessage("Third"));
  expect(sendChatMessage.mock.calls[2][1].history).toEqual([
    { role: "user", content: "First" },
    { role: "assistant", content: "The answer" },
  ]);
});

test("marks an answer interrupted by a page refresh instead of typing forever", async () => {
  stored("active-conversation", "c1");
  stored("conversations", [{ id: "c1", title: "T", messages: [{ id: "a", role: "assistant", content: "", status: "typing" }] }]);
  const hook = mount();
  await waitFor(() => expect(messages(hook)[0].status).toBe("error"));
});

test("regenerating replaces the last answer", async () => {
  const hook = mount();
  await act(() => hook.result.current.sendMessage("Question"));
  sendChatMessage.mockResolvedValueOnce({ answer: "Better answer", sources: [] });
  await act(() => hook.result.current.regenerateLast());
  expect(messages(hook).map((m) => m.content)).toEqual(["Question", "Better answer"]);
  expect(sendChatMessage.mock.calls[1][1].history).toEqual([]);
});

test("a question asked outside a conversation starts a new one", async () => {
  const hook = mount();
  await act(() => hook.result.current.sendMessage("First"));
  await act(() => hook.result.current.sendMessage("Second", { fresh: true }));
  expect(hook.result.current.chats.map((chat) => chat.title)).toEqual(["Second", "First"]);
  expect(sendChatMessage.mock.calls[1][1].history).toEqual([]);
});

test("new conversations do not pile up, and clearing also resets the title", async () => {
  const hook = mount();
  await act(() => hook.result.current.sendMessage("First"));
  act(() => hook.result.current.clearActiveChat());
  expect(hook.result.current.activeChat.title).toBe("New Chat");
  act(() => { hook.result.current.startNewChat(); });
  expect(hook.result.current.chats).toHaveLength(1);
});

test("a question limited to tags keeps its limit when regenerated", async () => {
  const scope = { plant: [], machine: ["P-101"], type: [] };
  const hook = mount();
  await act(() => hook.result.current.sendMessage("Torque?", { scope }));
  await act(() => hook.result.current.regenerateLast());
  expect(sendChatMessage.mock.calls.map(([, options]) => options.tags)).toEqual([scope, scope]);
  expect(messages(hook)[0].scope).toEqual(scope);
});
