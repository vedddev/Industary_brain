import { useRef, useState } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import HomePage from "../components/HomePage";
import LandingPage from "../components/LandingPage";
import QuestionBox from "../components/QuestionBox";
import TopBar from "../components/TopBar";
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

test("home shows the newest documents as cards with their pages and location", () => {
  const onOpenDocument = vi.fn();
  const onOpenChat = vi.fn();
  home({ onOpenDocument, onOpenChat });
  const cards = within(screen.getByRole("list", { name: "Newest documents" })).getAllByRole("listitem");
  expect(cards.map((card) => card.textContent)).toEqual(["DOCXnew.docxAdd location", "PDFold.pdf12 pagesPune, P-101"]);
  press("old.pdf");
  expect(onOpenDocument).toHaveBeenCalledWith(documents[0]);
  press("Add location for new.docx");
  expect(screen.getByLabelText("Plant")).toBeTruthy();
  press(/^First\?/);
  expect(onOpenChat).toHaveBeenCalledWith("old", "100-q");
});

test("the side menu lists recent conversations and opens them", () => {
  const onOpenChat = vi.fn();
  render(<TopBar view="chat" navigate={() => {}} chats={[{ ...chats[0], title: "First?" }, { id: "empty", title: "New", messages: [] }]} openChatId="old" onOpenChat={onOpenChat} />);
  const recent = within(screen.getByRole("region", { name: "Recent conversations" })).getAllByRole("button");
  expect(recent.map((item) => [item.textContent, item.getAttribute("aria-current")])).toEqual([["First?", "true"]]);
  fireEvent.click(recent[0]);
  expect(onOpenChat).toHaveBeenCalledWith("old");
});

test("the landing page marks the line behind each example answer and leads to sign-up", () => {
  const navigate = vi.fn();
  const { container } = render(<LandingPage theme="green" navigate={navigate} />);
  expect(container.querySelector("mark").textContent).toMatch(/45 Nm/);
  press("Why did the seal fail in January?");
  expect(container.querySelector("mark").textContent).toMatch(/Seal ran dry/);
  fireEvent.click(screen.getAllByRole("link", { name: "Create account" })[0]);
  expect(navigate).toHaveBeenCalledWith("/register");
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
