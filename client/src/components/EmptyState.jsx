import { SearchX } from "lucide-react";

export default function EmptyState({ title, children }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <SearchX aria-hidden="true" className="mx-auto text-slate-400" size={28} />
      <h2 className="mt-4 text-lg font-bold text-slate-900">{title}</h2>
      {children && <p className="mt-2 text-sm text-slate-600">{children}</p>}
    </div>
  );
}
