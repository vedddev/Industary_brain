import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getDocumentPreview } from "../api/chatApi";
import DocumentPreview from "../components/DocumentPreview";
import MessageBubble from "../components/MessageBubble";
import { findPassage } from "../utils/passage";

vi.mock("../api/chatApi", () => ({ getDocumentPreview: vi.fn(), getApiError: (error) => error.message }));
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
});
afterEach(cleanup);

const documents = [{ id: "d1", doc_id: "abc", name: "pump.pdf", file_type: "pdf" }];
const sources = [
  { index: 1, cited: true, doc_id: "abc", file: "pump.pdf", page: 2, content: "Torque", passage: "Torque is 45 Nm" },
  { index: 2, cited: true, doc_id: "gone", file: "old.pdf", page: 7, content: "Old" },
  { index: 3, cited: false, doc_id: "abc", file: "pump.pdf", page: 9, content: "Unused" },
];
const answer = (props, onOpenSource) => render(<MessageBubble documents={documents} onOpenSource={onOpenSource} message={{ role: "assistant", status: "done", grounded: true, content: "It is 45 Nm [1, 2]. Not a source [9]. `code [1]`", sources, ...props }} />);
const found = (text, passage) => findPassage(text, passage).map(([start, end]) => text.slice(start, end));

test("a citation opens its document at the page and passage", () => {
  const open = vi.fn();
  answer({}, open);
  fireEvent.click(screen.getByRole("button", { name: "Source 1: pump.pdf, page 2" }));
  fireEvent.click(screen.getByRole("button", { name: "Page 2 in pump.pdf, source 1" }));
  expect(open.mock.calls).toEqual(Array(2).fill([{ doc: documents[0], page: 2, passage: "Torque is 45 Nm" }]));
});

test("unknown numbers, code, uncited matches and deleted documents are not offered as links", () => {
  answer();
  expect(screen.getAllByRole("button", { name: /source/i })).toHaveLength(2);
  expect(screen.getByText(/Not a source \[9\]/)).toBeTruthy();
  expect(screen.queryByText(/page 9/i)).toBeNull();
  expect(screen.getByText("This document is no longer in your workspace.")).toBeTruthy();
});

test("a document cited on several pages is listed once with a button for each page", () => {
  answer({ sources: [sources[0], { ...sources[0], index: 4, page: 8 }] });
  expect(screen.getAllByText("pump.pdf")).toHaveLength(1);
  expect(screen.getAllByRole("button", { name: /in pump\.pdf/ }).map((page) => page.textContent)).toEqual(["1Page 2", "4Page 8"]);
});

test("an answer without citations says so instead of listing the closest matches", () => {
  answer({ content: "Maybe 45 Nm", sources: [sources[2]] });
  expect(screen.queryByRole("region", { name: "Sources" })).toBeNull();
  expect(screen.getByText(/does not name a source/)).toBeTruthy();
});

test("the short answer stands out, but a long first paragraph does not", () => {
  const { container, rerender } = answer({ content: "It is 45 Nm [1].\n\nUse a torque wrench." });
  expect(container.querySelector(".answer").dataset.lead).toBe("true");
  rerender(<MessageBubble documents={documents} message={{ role: "assistant", status: "done", content: "word ".repeat(80) }} />);
  expect(container.querySelector(".answer").dataset.lead).toBe("false");
});

test("when the documents do not contain the answer, it says so and shows no source", () => {
  answer({ grounded: false, content: "The uploaded documents do not contain enough information." });
  expect(screen.getByRole("heading", { name: "Not found in your documents" })).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Sources" })).toBeNull();
  expect(screen.queryByText(/does not name a source/)).toBeNull();
});

test("a passage is found despite different spaces, hyphens and ligatures", () => {
  expect(found("1.\nTighten the cou-\npling to  45 Nm.\nEnd", "Tighten the coupling to 45 Nm.")).toEqual(["Tighten the cou-\npling to  45 Nm."]);
  expect(found("The ﬁnal ﬂow is 12", "final flow")).toEqual(["ﬁnal ﬂow"]);
});

test("lines in another order are found one by one, and a missing passage is never guessed", () => {
  expect(found("Second line of the text. First line of the text.", "First line of the text.\nSecond line of the text.")).toEqual(["Second line of the text.", "First line of the text."]);
  expect(found("Something else entirely", "The torque is 45 Nm\nyes")).toEqual([]);
});

test("a text file opens with the cited passage marked, or shows it when it is not there", async () => {
  getDocumentPreview.mockResolvedValue({ text: "Intro. Torque is 45 Nm. End.", truncated: false });
  const doc = { id: "t", name: "a.txt", file_type: "txt" };
  render(<DocumentPreview doc={doc} passage="Torque is 45 Nm." onClose={() => {}} />);
  expect((await screen.findByText("Torque is 45 Nm.")).tagName).toBe("MARK");
  cleanup();
  render(<DocumentPreview doc={doc} passage="Something that is not there" onClose={() => {}} />);
  expect(await screen.findByText(/could not be marked here/)).toBeTruthy();
  expect(document.querySelector("mark")).toBeNull();
});
