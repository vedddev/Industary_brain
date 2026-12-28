import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import MessageBubble from "../components/MessageBubble";
import Sidebar from "../components/Sidebar";
import WorkspaceHome from "../components/WorkspaceHome";
import { clearProviderKeys } from "../utils/providers";
import { chatTranscript } from "../utils/transcript";
import { uploadSummary } from "../utils/uploads";

afterEach(() => { cleanup(); localStorage.clear(); });

const source = (index, cited) => ({ index, cited, file: `doc${index}.pdf`, page: index, content: "text" });

test("lists every cited source with its citation number", () => {
  const sources = [source(1, false), source(2, true), source(3, false), source(4, true)];
  render(<MessageBubble message={{ role: "assistant", content: "See [4]", status: "done", sources }} />);
  expect(screen.getByText(/\[4\] doc4\.pdf/)).toBeTruthy();
  expect(screen.getByText(/\[2\] doc2\.pdf/)).toBeTruthy();
  expect(screen.queryByText(/doc1\.pdf/)).toBeNull();
});

test("shows no sources when the documents did not answer the question", () => {
  render(<MessageBubble message={{ role: "assistant", content: "Not covered", status: "done", grounded: false, sources: [source(1, false)] }} />);
  expect(screen.queryByText(/doc1\.pdf/)).toBeNull();
});

const sidebar = (user) => render(<Sidebar chats={[]} documents={[]} workspaceId="u1" user={user} />);

test("sidebar names the signed-in user", () => {
  sidebar({ email: "asha@example.com" });
  expect(screen.getByText("asha@example.com")).toBeTruthy();
  expect(screen.queryByText("Guest workspace")).toBeNull();
});

test("switching provider keeps a separate key for each", () => {
  sidebar(null);
  fireEvent.change(screen.getByLabelText("Provider key"), { target: { value: "gsk_a" } });
  fireEvent.change(screen.getByLabelText("AI provider"), { target: { value: "openai" } });
  expect(screen.getByLabelText("Provider key").value).toBe("");
  fireEvent.change(screen.getByLabelText("AI provider"), { target: { value: "groq" } });
  expect(screen.getByLabelText("Provider key").value).toBe("gsk_a");
});

test("signing out clears every provider key for that user only", () => {
  for (const key of ["iki:u1:provider-api-key", "iki:u1:provider-api-key:openai", "iki:u2:provider-api-key"]) localStorage.setItem(key, '"k"');
  clearProviderKeys("u1");
  expect(Object.keys(localStorage)).toEqual(["iki:u2:provider-api-key"]);
});

test("a document can be deleted from the workspace", () => {
  const onDelete = vi.fn();
  const doc = { id: "d1", name: "notes.txt", size: 2048, file_type: "txt" };
  render(<WorkspaceHome documents={[doc]} onDeleteDocument={onDelete} />);
  expect(screen.getByText(/TXT · 2 KB/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Delete notes.txt"));
  expect(onDelete).toHaveBeenCalledWith(doc);
});

test("upload summary names the files that failed", () => {
  expect(uploadSummary({ documents: 1, skipped: [{ file: "scan.pdf", error: "No readable text." }] })).toEqual({
    added: "1 document added to the knowledge workspace.",
    failed: ["scan.pdf: No readable text."],
  });
});

test("transcript contains the finished conversation", () => {
  const messages = [{ role: "user", content: "Q" }, { role: "assistant", content: "A", status: "done" }, { role: "assistant", content: "", status: "typing" }];
  expect(chatTranscript({ title: "Pumps", messages })).toBe("Pumps\n\nYou:\nQ\n\nKnowledge workspace:\nA");
});
