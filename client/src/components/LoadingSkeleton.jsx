export default function LoadingSkeleton({ rows = 3, className = "" }) {
  return (
    <div aria-label="Loading" aria-live="polite" className={`grid gap-4 ${className}`}>
      {Array.from({ length: rows }, (_, index) => (
        <div
          className="animate-pulse rounded-2xl border border-violet-100 bg-white p-5"
          key={index}
        >
          <div className="h-36 rounded-xl bg-violet-100" />
          <div className="mt-4 h-4 w-2/3 rounded bg-slate-200" />
          <div className="mt-3 h-3 w-1/2 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
