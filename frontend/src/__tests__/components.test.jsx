import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import MessageBubble from "../components/MessageBubble";
import BottomNav from "../components/BottomNav";
import TopBar from "../components/TopBar";
import DocumentsPage from "../components/DocumentsPage";
import { viewOf } from "../utils/routes";
import { clearProviderKeys } from "../utils/providers";
import { chatTranscript } from "../utils/transcript";

afterEach(() => { cleanup(); localStorage.clear(); });

const source = (index, cited) => ({ index, cited, file: `doc${index}.pdf`, page: index, content: "text" });

test("lists every cited source with its citation number", () => {
  const sources = [source(1, false), source(2, true), source(3, false), source(4, true)];
  render(<MessageBubble message={{ role: "assistant", content: "See [4]", status: "done", sources }} />);
  expect(screen.getByText("doc4.pdf")).toBeTruthy();
  expect(screen.getByText("doc2.pdf")).toBeTruthy();
  expect(screen.queryByText(/doc1\.pdf/)).toBeNull();
});

test("shows no sources when the documents did not answer the question", () => {
  render(<MessageBubble message={{ role: "assistant", content: "Not covered", status: "done", grounded: false, sources: [source(1, false)] }} />);
  expect(screen.queryByText(/doc1\.pdf/)).toBeNull();
});

test("the main menu marks the current screen, and an open conversation belongs to Ask", () => {
  const navigate = vi.fn();
  const { rerender } = render(<TopBar view="documents" user={{ email: "asha@example.com" }} navigate={navigate} />);
  const current = () => screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current")).map((link) => link.textContent);
  expect(current()).toEqual(["Documents"]);
  expect(screen.getByRole("button", { name: "Account: asha@example.com" })).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: "History" }));
  expect(navigate).toHaveBeenCalledWith("/history");
  navigate.mockClear();
  fireEvent.click(screen.getByRole("link", { name: "History" }), { ctrlKey: true });
  expect(navigate).not.toHaveBeenCalled();
  rerender(<TopBar view="chat" navigate={navigate} />);
  expect(current()).toEqual(["Ask"]);
});

test("the phone menu has the same four screens, and unknown addresses open Ask", () => {
  render(<BottomNav view={viewOf("/settings")} navigate={() => {}} />);
  expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Ask", "Documents", "History", "Settings"]);
  expect(screen.getByRole("link", { name: "Settings" }).getAttribute("aria-current")).toBe("page");
  expect([viewOf("/nothing"), viewOf("/chat")]).toEqual(["ask", "chat"]);
});

test("signing out clears every provider key for that user only", () => {
  for (const key of ["iki:u1:provider-api-key", "iki:u1:provider-api-key:openai", "iki:u2:provider-api-key"]) localStorage.setItem(key, '"k"');
  clearProviderKeys("u1");
  expect(Object.keys(localStorage)).toEqual(["iki:u2:provider-api-key"]);
});

test("a document can be deleted from the workspace", () => {
  const onDelete = vi.fn();
  const doc = { id: "d1", name: "notes.txt", size: 2048, file_type: "txt" };
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
  render(<DocumentsPage documents={[doc]} status="ready" onDeleteDocuments={onDelete} />);
  expect(screen.getByText(/TXT · 2 KB/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Delete notes.txt"));
  expect(onDelete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(onDelete).toHaveBeenCalledWith([doc]);
});

test("transcript contains the finished conversation", () => {
  const messages = [{ role: "user", content: "Q" }, { role: "assistant", content: "A", status: "done" }, { role: "assistant", content: "", status: "typing" }];
  expect(chatTranscript({ title: "Pumps", messages })).toBe("Pumps\n\nYou:\nQ\n\nKnowledge workspace:\nA");
});
