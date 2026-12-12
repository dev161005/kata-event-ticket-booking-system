export default function ToastNotification({ message, onClose }) {
  if (!message) return null;
  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[70] max-w-sm rounded-2xl border border-violet-200 bg-white px-5 py-4 text-sm font-semibold text-slate-900 shadow-xl"
      role="status"
    >
      <div className="flex items-center gap-4">
        <span>{message}</span>
        {onClose && (
          <button
            aria-label="Dismiss notification"
            className="text-slate-500 hover:text-slate-900"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
        )}
      </div>
    </div>
  );
}
