export default function StatusBadge({ status }) {
  const styles = {
    confirmed: "bg-emerald-50 text-emerald-700",
    active: "bg-emerald-50 text-emerald-700",
    upcoming: "bg-violet-50 text-violet-700",
    ongoing: "bg-amber-50 text-amber-800",
    past: "bg-slate-100 text-slate-600",
    archived: "bg-rose-50 text-rose-700",
    cancelled: "bg-slate-100 text-slate-600",
  };
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${styles[status] || "bg-slate-100 text-slate-600"}`}
    >
      {status}
    </span>
  );
}
