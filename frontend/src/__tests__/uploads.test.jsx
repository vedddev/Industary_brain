import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { uploadDocuments } from "../api/chatApi";
import MessageBubble from "../components/MessageBubble";
import UploadList from "../components/UploadList";
import { useUploads } from "../hooks/useUploads";

vi.mock("../api/chatApi", () => ({ uploadDocuments: vi.fn(), getApiError: (error) => error.message }));
beforeEach(() => { uploadDocuments.mockReset(); });
afterEach(cleanup);

const files = (...names) => names.map((name) => new File(["x"], name));
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
let uploads;
function Uploads({ onAdded }) {
  uploads = useUploads(onAdded);
  return <UploadList uploads={uploads} />;
}
/** Makes each upload wait until the test finishes it. */
function manual() {
  const calls = [];
  uploadDocuments.mockImplementation(([file], { onProgress }) => new Promise((resolve, reject) => { calls.push({ name: file.name, onProgress, resolve, reject }); }));
  return calls;
}

test("a file goes from uploading to reading to added, and the next one waits its turn", async () => {
  const calls = manual();
  const onAdded = vi.fn();
  render(<StrictMode><Uploads onAdded={onAdded} /></StrictMode>);
  act(() => uploads.add(files("a.pdf", "b.pdf")));
  expect(calls.map(({ name }) => name)).toEqual(["a.pdf"]);
  expect(screen.getAllByRole("status").map((row) => row.textContent)).toEqual(["Uploading", "Waiting"]);
  act(() => calls[0].onProgress(0.4));
  expect(screen.getByRole("progressbar").value).toBe(0.4);
  act(() => calls[0].onProgress(1));
  expect(screen.getByText(/^Reading/)).toBeTruthy();
  await act(async () => calls[0].resolve());
  expect(onAdded).toHaveBeenCalledWith("a.pdf");
  await waitFor(() => expect(calls).toHaveLength(2));
  expect(screen.queryByText("a.pdf")).toBeNull();
});

test("a failed file says why, does not block others, and can be retried or removed", async () => {
  const calls = manual();
  render(<Uploads onAdded={() => {}} />);
  act(() => uploads.add(files("scan.pdf", "ok.pdf")));
  await act(async () => calls[0].reject(new Error("No readable text.")));
  expect(screen.getByRole("alert").textContent).toBe("Failed. No readable text.");
  await waitFor(() => expect(calls).toHaveLength(2));
  await act(async () => calls[1].resolve());
  press("Retry scan.pdf");
  await waitFor(() => expect(calls.at(-1).name).toBe("scan.pdf"));
  expect(calls).toHaveLength(3);
  await act(async () => calls[2].reject(new Error("Still no.")));
  press("Remove scan.pdf from the list");
  expect(screen.queryByText("scan.pdf")).toBeNull();
});

test("an answer shows that it is being written, and a failed one offers a way on", () => {
  const onRegenerate = vi.fn();
  const onOpenSettings = vi.fn();
  const answer = (props) => <MessageBubble message={{ role: "assistant", content: "", ...props }} onRegenerate={onRegenerate} onOpenSettings={onOpenSettings} />;
  const { rerender } = render(answer({ status: "typing" }));
  expect(screen.getByRole("status").textContent).toMatch(/writing an answer/);
  rerender(answer({ status: "error", content: "Groq rejected the API key." }));
  expect(screen.getByRole("alert").textContent).toMatch(/Groq rejected the API key/);
  press("Try again");
  press("Check your key");
  expect(onRegenerate).toHaveBeenCalledOnce();
  expect(onOpenSettings).toHaveBeenCalledOnce();
  rerender(answer({ status: "error", content: "Too slow." }));
  expect(screen.queryByRole("button", { name: "Check your key" })).toBeNull();
});
