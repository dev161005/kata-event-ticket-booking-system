import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return <p aria-live="polite" className="px-5 py-12 text-center text-slate-600">Verifying your session…</p>;
  }
  if (!user) {
    return (
      <Navigate
        replace
        state={{
          from: location,
          message: "Sign in to view your bookings.",
        }}
        to="/login"
      />
    );
  }
  return <Outlet />;
}
