import { Eye, EyeOff, Ticket } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "../components/Button.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../utils/apiError.js";

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      const destination =
        location.state?.from?.pathname ||
        (user.role === "admin" ? "/admin" : "/my-bookings");
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to sign in with those credentials."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-md px-5 py-12 sm:py-16">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <Ticket aria-hidden="true" size={22} />
        </div>
        <p className="mt-6 text-sm font-bold uppercase tracking-[0.14em] text-brand-700">Welcome back</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Sign in to EventBook</h1>
        {location.state?.message && <p className="mt-3 text-sm text-slate-600">{location.state.message}</p>}
        <form className="mt-6 space-y-4" noValidate onSubmit={submit}>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="login-email">Email</label>
            <input autoComplete="email" className="form-control" id="login-email" onChange={(event) => setEmail(event.target.value)} type="email" value={email} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="login-password">Password</label>
            <div className="relative">
              <input autoComplete="current-password" className="form-control pr-12" id="login-password" onChange={(event) => setPassword(event.target.value)} type={showPassword ? "text" : "password"} value={password} />
              <button aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-slate-900" onClick={() => setShowPassword((shown) => !shown)} type="button">
                {showPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
              </button>
            </div>
          </div>
          {error && <p aria-live="polite" role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
          <Button className="w-full" disabled={submitting} type="submit">{submitting ? "Signing in…" : "Sign in"}</Button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600">
          New to EventBook? <Link className="font-semibold text-brand-700 hover:text-brand-800" to="/register">Create an account</Link>
        </p>
      </div>
    </section>
  );
}
