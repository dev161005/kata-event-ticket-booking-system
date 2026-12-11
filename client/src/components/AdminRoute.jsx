import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function AdminRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return <p aria-live="polite" className="px-5 py-12 text-center text-slate-600">Verifying your session…</p>;
  }
  if (!user) {
    return <Navigate replace state={{ from: location }} to="/login" />;
  }
  if (user.role !== "admin") {
    return (
      <section className="mx-auto max-w-3xl px-5 py-16 text-center sm:px-8">
        <h1 className="text-3xl font-bold text-slate-950">Admin access is required</h1>
        <p className="mt-3 text-slate-600">Your account does not have administrator access.</p>
        <Link className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-brand-700 px-5 font-semibold text-white" to="/">Return home</Link>
      </section>
    );
  }
  return <Outlet />;
}
