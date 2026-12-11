import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-24 text-center sm:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">
        Page not found
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-950">
        This page is not here yet.
      </h1>
      <Link
        className="mt-8 inline-flex rounded-full bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-800"
        to="/"
      >
        Back to home
      </Link>
    </section>
  );
}
