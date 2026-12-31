import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ChatWindow from "../components/ChatWindow";
import ChatActions from "../components/ChatActions";
import HistoryPage from "../components/HistoryPage";
import DocumentsPage from "../components/DocumentsPage";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
});
afterEach(cleanup);

const docs = [
  { id: "1", name: "Pump manual.pdf", file_type: "pdf", size: 106496, pages: 12, created_at: "2026-12-28T10:00:00+00:00" },
  { id: "2", name: "Lockout SOP.docx", file_type: "docx", size: 2048, pages: null, created_at: "2026-12-20T10:00:00+00:00" },
  { id: "3", name: "Pump log.csv", file_type: "csv", size: 900, pages: null, created_at: "2026-12-21T10:00:00+00:00" },
];
const home = (props) => render(<DocumentsPage documents={docs} status="ready" {...props} />);
const names = () => screen.queryAllByRole("article").map((row) => within(row).getByRole("heading").textContent);
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));

test("rows show pages and upload date, and leave out pages where a format has none", () => {
  home();
  expect(screen.getByText(/^PDF · 12 pages · 104 KB · Uploaded .*2026$/)).toBeTruthy();
  expect(screen.getByText(/^DOCX · 2 KB · Uploaded .*2026$/)).toBeTruthy();
});

test("search and file type narrow the list together", () => {
  home();
  fireEvent.change(screen.getByLabelText("Search documents"), { target: { value: "PUMP" } });
  expect(names()).toEqual(["Pump manual.pdf", "Pump log.csv"]);
  press("CSV");
  expect(names()).toEqual(["Pump log.csv"]);
  fireEvent.change(screen.getByLabelText("Search documents"), { target: { value: "zzz" } });
  expect(screen.getByText("No documents match your search.")).toBeTruthy();
  press("Clear search and filters");
  expect(names()).toHaveLength(3);
});

test("bulk delete asks first and never includes documents hidden by a filter", () => {
  const onDelete = vi.fn();
  home({ onDeleteDocuments: onDelete });
  fireEvent.click(screen.getByLabelText("Select all shown"));
  press("PDF");
  press("Delete 1 selected");
  expect(onDelete).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
  expect(onDelete).toHaveBeenCalledWith([docs[0]]);
});

test("loading, failed and empty lists each look different", () => {
  const onRetry = vi.fn();
  const { rerender } = render(<DocumentsPage documents={[]} status="loading" />);
  expect(screen.getByText("Loading your documents…")).toBeTruthy();
  rerender(<DocumentsPage documents={[]} status="error" onRetry={onRetry} />);
  expect(screen.queryByText(/Start with your/)).toBeNull();
  press("Try again");
  expect(onRetry).toHaveBeenCalled();
  rerender(<DocumentsPage documents={[]} status="ready" />);
  expect(screen.getByText(/Start with your technical documents/)).toBeTruthy();
});

test("a disabled Share button says why and does not open", () => {
  const { rerender } = render(<ChatActions transcript="" />);
  const share = screen.getByRole("button", { name: "Share" });
  expect(share.getAttribute("aria-disabled")).toBe("true");
  expect(document.getElementById(share.getAttribute("aria-describedby")).textContent).toMatch(/Ask a question first/);
  fireEvent.click(share);
  expect(screen.queryByRole("menu")).toBeNull();
  rerender(<ChatActions transcript="You: hi" />);
  press("Share");
  expect(screen.getByRole("menu")).toBeTruthy();
});

const chat = (id, createdAt, ...questions) => ({ id, title: questions[0] ?? "New Chat", createdAt, messages: questions.map((content, i) => ({ id: `${id}-${i}`, role: "user", content })) });

test("history finds any past question, opens it, and asks before deleting", () => {
  const onOpen = vi.fn();
  const onDelete = vi.fn();
  const chats = [chat("c1", "2026-12-01T10:00:00Z", "Torque of P-101?", "And the seal?"), chat("c2", "2026-12-05T10:00:00Z", "Lockout steps"), chat("empty", "2026-12-06T10:00:00Z")];
  render(<HistoryPage chats={chats} onOpen={onOpen} onDelete={onDelete} />);
  expect(screen.getAllByRole("listitem").map((row) => row.textContent)).toEqual([expect.stringMatching(/^Lockout steps.*1 question$/), expect.stringMatching(/^Torque.*2 questions$/)]);
  fireEvent.change(screen.getByLabelText("Search past questions"), { target: { value: "SEAL" } });
  fireEvent.click(screen.getByRole("button", { name: /^And the seal/ }));
  expect(onOpen).toHaveBeenCalledWith("c1", "c1-1"); // opens at the question that matched
  press("Delete conversation: Torque of P-101?");
  expect(onDelete).not.toHaveBeenCalled();
  press("Delete conversation");
  expect(onDelete).toHaveBeenCalledWith("c1");
});

test("an opened past question is in view instead of the latest one", () => {
  const shown = [];
  Element.prototype.scrollIntoView = function scrollIntoView() { shown.push(this.textContent); };
  const { messages } = chat("c1", "", "First?", "Second?");
  const { rerender } = render(<ChatWindow messages={messages} focusId="c1-0" />);
  rerender(<ChatWindow messages={messages} />);
  delete Element.prototype.scrollIntoView;
  expect(shown).toEqual(["First?", "Second?"]);
});

test("history without questions offers to ask one", () => {
  const onAsk = vi.fn();
  render(<HistoryPage chats={[chat("empty", "2026-12-06T10:00:00Z")]} onAsk={onAsk} />);
  press("Ask a question");
  expect(onAsk).toHaveBeenCalled();
});

test("an empty conversation without documents points to adding some", () => {
  const onOpenDocuments = vi.fn();
  render(<ChatWindow messages={[]} documents={[]} onOpenDocuments={onOpenDocuments} />);
  press("Go to documents");
  expect(onOpenDocuments).toHaveBeenCalled();
});
