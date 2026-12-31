import { useLayoutEffect, useRef } from "react";

/**
 * A centred dialog on the browser's own <dialog>, which keeps focus inside and gives it back on closing.
 * `focusRef` marks what to focus first; by default it is the first control.
 */
export default function Modal({ labelledBy, describedBy, role, focusRef, onClose, className = "max-w-md", children }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    focusRef?.current?.focus();
    return () => dialog.close();
  }, [focusRef]);

  return (
    <dialog
      ref={ref}
      role={role}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClose={() => { if (ref.current && !ref.current.open) onClose(); }}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className={`m-auto w-[calc(100vw-1rem)] sm:w-[calc(100vw-2rem)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-text)] shadow-2xl backdrop:bg-black/45 ${className}`}
    >
      <div className="p-4 sm:p-6">{children}</div>
    </dialog>
  );
}
