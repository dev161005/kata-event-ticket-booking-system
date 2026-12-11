import { useEffect, useRef } from "react";

export default function ConfirmDialog({ title, message, confirmLabel, onCancel, onConfirm, busy = false }) {
  const cancelButton = useRef(null);
  const confirmButton = useRef(null);

  useEffect(() => {
    cancelButton.current?.focus();
  }, []);

  return (
    <div
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-message"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-5"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) onCancel();
        if (event.key === "Tab") {
          if (event.shiftKey && document.activeElement === cancelButton.current) {
            event.preventDefault();
            confirmButton.current?.focus();
          } else if (!event.shiftKey && document.activeElement === confirmButton.current) {
            event.preventDefault();
            cancelButton.current?.focus();
          }
        }
      }}
      role="dialog"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-xl font-bold text-slate-950" id="confirm-dialog-title">{title}</h2>
        <p className="mt-3 text-sm leading-6 text-slate-600" id="confirm-dialog-message">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button className="min-h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700" disabled={busy} onClick={onCancel} ref={cancelButton} type="button">Keep booking</button>
          <button className="min-h-10 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white disabled:opacity-60" disabled={busy} onClick={onConfirm} ref={confirmButton} type="button">{busy ? "Cancelling…" : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
