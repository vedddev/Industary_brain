import { useId } from "react";
import Modal from "./Modal";

/** Asks before something that cannot be undone. Cancel comes first, so it has focus when the dialog opens. */
export default function ConfirmDialog({ title, children, confirmLabel, onConfirm, onClose }) {
  const id = useId();
  return (
    <Modal role="alertdialog" labelledBy={`${id}-title`} describedBy={`${id}-body`} onClose={onClose}>
      <h2 id={`${id}-title`} className="text-lg font-semibold tracking-tight">{title}</h2>
      <p id={`${id}-body`} className="mt-2 text-sm leading-6 text-[var(--color-muted)]">{children}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="button-secondary">Cancel</button>
        <button type="button" onClick={() => { onConfirm(); onClose(); }} className="button-danger">{confirmLabel}</button>
      </div>
    </Modal>
  );
}
