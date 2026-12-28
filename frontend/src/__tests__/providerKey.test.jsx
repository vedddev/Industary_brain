import { useRef, useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ChatInput from "../components/ChatInput";
import Header from "../components/Header";
import SettingsModal from "../components/SettingsModal";
import { testProviderKey } from "../api/chatApi";
import { NO_TAGS } from "../utils/tags";
import { useProviderKey } from "../hooks/useProviderKey";

vi.mock("../api/chatApi", () => ({ testProviderKey: vi.fn(), getApiError: (error) => error.message }));

beforeEach(() => {
  localStorage.clear();
  testProviderKey.mockReset();
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
});
afterEach(cleanup);

function Settings() {
  return <SettingsModal settings={useProviderKey("u1")} onClose={() => {}} />;
}
function Chat(props) {
  const [text, setText] = useState("");
  return <ChatInput {...props} ref={useRef(null)} scope={NO_TAGS} text={text} onTextChange={setText} />;
}
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));

test("without a key the question is kept and cannot be sent", () => {
  const onSend = vi.fn();
  const onOpenSettings = vi.fn();
  const props = { onSend, onOpenSettings, providerLabel: "Groq", onUpload: () => {} };
  const { rerender } = render(<Chat {...props} hasKey={false} />);
  expect(screen.getByText("Add your Groq key to start asking questions")).toBeTruthy();
  const box = screen.getByPlaceholderText("Ask a question about your documents");
  fireEvent.change(box, { target: { value: "What is the torque?" } });
  fireEvent.keyDown(box, { key: "Enter" });
  expect(screen.getByRole("button", { name: "Send message" }).disabled).toBe(true);
  expect(onSend).not.toHaveBeenCalled();
  press("Add key");
  expect(onOpenSettings).toHaveBeenCalled();

  rerender(<Chat {...props} hasKey />);
  expect(screen.queryByText(/to start asking questions/)).toBeNull();
  expect(box.value).toBe("What is the torque?");
  press("Send message");
  expect(onSend).toHaveBeenCalledWith("What is the torque?");
});

test("each provider keeps its own key, and a saved key is masked", () => {
  render(<Settings />);
  type("Groq API key", " gsk_secret_1234 ");
  press("Save key");
  expect(localStorage.getItem("iki:u1:provider-api-key")).toBe('"gsk_secret_1234"');
  expect(screen.getByText(/••••1234/)).toBeTruthy();
  expect(document.body.innerHTML).not.toContain("gsk_secret");
  type("AI provider", "openai");
  expect(screen.queryByText(/••••/)).toBeNull();
  type("AI provider", "groq");
  expect(screen.getByText(/••••1234/)).toBeTruthy();
});

test("testing a key reports success, then a rejected key", async () => {
  render(<Settings />);
  type("Groq API key", "gsk_new");
  testProviderKey.mockResolvedValueOnce({ status: "ok" });
  press("Test key");
  expect(await screen.findByText("This Groq key works.")).toBeTruthy();
  expect(testProviderKey.mock.calls[0].slice(0, 2)).toEqual(["groq", "gsk_new"]);
  testProviderKey.mockRejectedValueOnce(new Error("Groq rejected the API key."));
  press("Test key");
  expect(await screen.findByText("Groq rejected the API key.")).toBeTruthy();
});

test("a test result for one provider is not shown for another", async () => {
  let finish;
  testProviderKey.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
  render(<Settings />);
  type("Groq API key", "gsk_new");
  press("Test key");
  type("AI provider", "openai");
  await act(async () => finish({ status: "ok" }));
  expect(screen.queryByText(/key works/)).toBeNull();
});

test("removing a key clears only the selected provider", () => {
  localStorage.setItem("iki:u1:provider-api-key", '"gsk_1234567890"');
  localStorage.setItem("iki:u1:provider-api-key:openai", '"sk_1234567890"');
  render(<Settings />);
  press("Remove key");
  expect(screen.queryByText(/••••/)).toBeNull();
  expect(localStorage.getItem("iki:u1:provider-api-key")).toBe('""');
  expect(localStorage.getItem("iki:u1:provider-api-key:openai")).toBe('"sk_1234567890"');
});

test("clearing messages is in the menu and asks first", async () => {
  const onClearChat = vi.fn();
  render(<Header transcript="x" canClear onClearChat={onClearChat} />);
  const openConfirm = () => {
    press("More actions");
    fireEvent.click(screen.getByRole("menuitem", { name: "Clear messages in this conversation" }));
  };
  openConfirm();
  expect(screen.getByText(/Your documents are not affected/)).toBeTruthy();
  press("Cancel");
  expect(onClearChat).not.toHaveBeenCalled();
  openConfirm();
  press("Clear messages");
  expect(onClearChat).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.queryByText(/Your documents are not affected/)).toBeNull());
});
