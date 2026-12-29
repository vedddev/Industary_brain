import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ScopePicker from "../components/ScopePicker";
import Suggestions from "../components/Suggestions";
import TagDialog from "../components/TagDialog";
import DocumentsPage from "../components/DocumentsPage";
import { NO_TAGS, pruneTags, tagsInUse } from "../utils/tags";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
});
afterEach(cleanup);

const docs = [
  { id: "1", name: "a.pdf", file_type: "pdf", tags: { plant: ["Pune"], machine: ["P-101"], type: ["manual"] } },
  { id: "2", name: "b.pdf", file_type: "pdf", sample: true, tags: { plant: ["Pune"], machine: ["F-7"], type: ["maintenance_log"] } },
  { id: "3", name: "c.pdf", file_type: "pdf", tags: NO_TAGS },
];
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));

function Picker({ documents }) {
  const [scope, setScope] = useState(NO_TAGS);
  return <ScopePicker documents={documents} scope={scope} onChange={setScope} />;
}

test("choosing tags narrows the documents searched, and Clear resets it", () => {
  render(<Picker documents={docs} />);
  press("Search in: all documents");
  press("Pune");
  expect(screen.getByRole("status").textContent).toBe("Searching 2 of 3");
  press("Maintenance log");
  expect(screen.getByRole("status").textContent).toBe("Searching 1 of 3");
  press("P-101");
  expect(screen.getByRole("status").textContent).toBe("No documents match all of these");
  press("Clear");
  expect(screen.getByRole("button", { name: "Search in: all documents" })).toBeTruthy();
});

test("without tags the menu explains how to use it, and it forgets tags that are gone", () => {
  const { container, rerender } = render(<Picker documents={[]} />);
  expect(container.innerHTML).toBe("");
  rerender(<Picker documents={[docs[2]]} />);
  press("Search in: all documents");
  expect(screen.getByText(/Tag your documents/)).toBeTruthy();
  expect(pruneTags({ ...NO_TAGS, machine: ["F-7", "P-101"] }, tagsInUse([docs[0]]))).toEqual({ ...NO_TAGS, machine: ["P-101"] });
});

test("tags are typed or picked, and a refused save keeps the dialog open", async () => {
  const onSave = vi.fn().mockRejectedValueOnce(new Error("Too long")).mockResolvedValueOnce();
  const onClose = vi.fn();
  render(<TagDialog doc={docs[2]} inUse={tagsInUse(docs)} onSave={onSave} onClose={onClose} />);
  fireEvent.change(screen.getByLabelText("Machine"), { target: { value: "X-1, Y-2 ," } });
  press("Pune");
  fireEvent.click(screen.getByLabelText("SOP"));
  press("Save tags");
  expect(await screen.findByText("Too long")).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
  press("Save tags");
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(onSave).toHaveBeenLastCalledWith({ plant: ["Pune"], machine: ["X-1", "Y-2"], type: ["sop"] });
});

test("samples are labelled, and loading them is offered only while there are none", () => {
  const props = { status: "ready", onLoadSamples: vi.fn() };
  const { rerender } = render(<DocumentsPage documents={[docs[0]]} {...props} />);
  press("Load sample documents");
  expect(props.onLoadSamples).toHaveBeenCalled();
  rerender(<DocumentsPage documents={docs} {...props} />);
  expect(screen.getAllByText("Sample, not real")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "Load sample documents" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Search documents"), { target: { value: "f-7" } });
  expect(screen.getAllByRole("article")).toHaveLength(1);
});

test("suggestions are the industrial questions", () => {
  const onSelect = vi.fn();
  render(<Suggestions onSelect={onSelect} />);
  for (const text of ["Find the torque spec for this pump", "List the lockout steps", "What caused past failures of this machine?"]) press(text);
  expect(onSelect).toHaveBeenCalledTimes(3);
});
