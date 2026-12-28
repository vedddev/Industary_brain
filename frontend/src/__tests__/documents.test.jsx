import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ChatWindow from "../components/ChatWindow";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import SuggestionCards from "../components/SuggestionCards";
import WorkspaceHome from "../components/WorkspaceHome";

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
const home = (props) => render(<WorkspaceHome documents={docs} status="ready" onSelectSuggestion={() => {}} {...props} />);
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
  const { rerender } = render(<WorkspaceHome documents={[]} status="loading" />);
  expect(screen.getByText("Loading your documents…")).toBeTruthy();
  rerender(<WorkspaceHome documents={[]} status="error" onRetry={onRetry} />);
  expect(screen.queryByText(/Start with your/)).toBeNull();
  press("Try again");
  expect(onRetry).toHaveBeenCalled();
  rerender(<WorkspaceHome documents={[]} status="ready" />);
  expect(screen.getByText(/Start with your technical documents/)).toBeTruthy();
});

test("comparing is offered only with two or more documents", () => {
  const onSelect = vi.fn();
  const { rerender } = render(<SuggestionCards documentCount={1} onSelect={onSelect} />);
  expect(screen.queryByText("Compare viewpoints")).toBeNull();
  rerender(<SuggestionCards documentCount={2} onSelect={onSelect} />);
  fireEvent.click(screen.getByText("Compare viewpoints"));
  expect(onSelect).toHaveBeenCalledWith(expect.stringContaining("Compare"));
});

test("a disabled Share button says why and does not open", () => {
  const { rerender } = render(<Header transcript="" />);
  const share = screen.getByRole("button", { name: "Share" });
  expect(share.getAttribute("aria-disabled")).toBe("true");
  expect(document.getElementById(share.getAttribute("aria-describedby")).textContent).toMatch(/Ask a question first/);
  fireEvent.click(share);
  expect(screen.queryByRole("menu")).toBeNull();
  rerender(<Header transcript="You: hi" />);
  press("Share");
  expect(screen.getByRole("menu")).toBeTruthy();
});

test("deleting a conversation asks first", () => {
  const onDeleteChat = vi.fn();
  render(<Sidebar chats={[{ id: "c1", title: "Torque" }]} view="chat" onDeleteChat={onDeleteChat} />);
  press("Delete conversation Torque");
  expect(onDeleteChat).not.toHaveBeenCalled();
  press("Delete conversation");
  expect(onDeleteChat).toHaveBeenCalledWith("c1");
});

test("an empty conversation without documents points to adding some", () => {
  const onOpenDocuments = vi.fn();
  render(<ChatWindow messages={[]} documents={[]} onOpenDocuments={onOpenDocuments} />);
  press("Go to documents");
  expect(onOpenDocuments).toHaveBeenCalled();
});
