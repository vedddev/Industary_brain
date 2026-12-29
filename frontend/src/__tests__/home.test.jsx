import { useRef, useState } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import HomePage from "../components/HomePage";
import QuestionBox from "../components/QuestionBox";
import { recentQuestions, shortAnswer } from "../utils/history";
import { NO_TAGS } from "../utils/tags";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const turn = (time, question, answer) => [{ id: `${time}-q`, role: "user", content: question }, { id: `${time}-a`, role: "assistant", status: "done", ...answer }];
const chats = [
  { id: "old", messages: [...turn(100, "First?", { content: "## Torque\n\nIt is **45 Nm** [1, 2].\n\nMore.", grounded: true, sources: [{ file: "a.pdf", page: 9 }, { file: "up/pump.pdf", page: 2, cited: true }] }), ...turn(300, "Newest?", { content: "Your documents do not say.", grounded: false, sources: [{ file: "a.pdf", page: 1, cited: true }] })] },
  { id: "mid", messages: [...turn(200, "Log?", { content: "Seal ran dry.", grounded: true, sources: [{ file: "log.csv", cited: true }] }), ...turn(400, "Broken?", { content: "Unable", status: "error" })] },
];
const documents = [
  { id: "1", name: "old.pdf", pages: 12, created_at: "2026-01-01", tags: { plant: ["Pune"], machine: ["P-101"], type: [] } },
  { id: "2", name: "new.docx", pages: null, created_at: "2026-02-01", tags: NO_TAGS },
];
const home = (props) => render(<HomePage documents={documents} status="ready" chats={chats} navigate={() => {}} onSuggest={() => {}} {...props} />);

test("recent questions are the latest answered ones, with only real sources", () => {
  expect(recentQuestions(chats, 9).map(({ chatId, question, answer, source }) => [chatId, question, answer, source])).toEqual([
    ["old", "Newest?", "Your documents do not say.", undefined],
    ["mid", "Log?", "Seal ran dry.", { file: "log.csv", page: undefined }],
    ["old", "First?", "It is 45 Nm.", { file: "pump.pdf", page: 2 }],
  ]);
  expect(recentQuestions(chats, 1)).toHaveLength(1);
  expect(shortAnswer("| a |\n|---|\n\n1. Use 0.5 mm `shims`")).toBe("Use 0.5 mm shims");
});

test("home lists the newest documents with location, pages and status", () => {
  const onOpenDocument = vi.fn();
  const onOpenChat = vi.fn();
  home({ onOpenDocument, onOpenChat });
  const rows = screen.getAllByText("Ready").map((label) => label.closest("li"));
  expect(rows.map((row) => row.textContent)).toEqual(["new.docxAdd locationReady", "old.pdfPune, P-10112 pagesReady"]);
  fireEvent.click(within(rows[1]).getByRole("button", { name: "old.pdf" }));
  expect(onOpenDocument).toHaveBeenCalledWith(documents[0]);
  press("Add location for new.docx");
  expect(screen.getByLabelText("Plant")).toBeTruthy();
  press(/^First\?/);
  expect(onOpenChat).toHaveBeenCalledWith("old", "100-q");
});

test("without documents home says what to upload, but not while they load or failed to load", () => {
  const { rerender } = home({ documents: [], chats: [] });
  expect(screen.getByText("No documents yet")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Add documents" })).toBeTruthy();
  for (const status of ["loading", "error"]) {
    rerender(<HomePage documents={[]} status={status} chats={[]} navigate={() => {}} />);
    expect(screen.queryByText("No documents yet")).toBeNull();
  }
  expect(screen.getByRole("alert")).toBeTruthy();
});

function Box() {
  const [text, setText] = useState("What is");
  return <QuestionBox ref={useRef(null)} home hasKey scope={NO_TAGS} text={text} onTextChange={setText} />;
}

test("the microphone is offered only where speech works, and adds to the typed text", () => {
  const { unmount } = render(<Box />);
  expect(screen.queryByRole("button", { name: "Speak your question" })).toBeNull();
  unmount();
  let heard;
  vi.stubGlobal("SpeechRecognition", class { constructor() { heard = this; } start() {} stop() { this.onend(); } abort() {} });
  render(<Box />);
  press("Speak your question");
  expect(screen.getByRole("status").textContent).toMatch(/speech service/);
  const result = Object.assign([{ transcript: " the torque " }], { isFinal: true });
  act(() => heard.onresult({ resultIndex: 0, results: [result] }));
  expect(screen.getByLabelText("Your question").value).toBe("What is the torque");
  press("Stop listening");
  expect(screen.getByRole("button", { name: "Speak your question" })).toBeTruthy();
});
