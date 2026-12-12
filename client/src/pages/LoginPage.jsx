import { Eye, EyeOff, LockKeyhole, Mail, Sparkles, Ticket } from "lucide-react";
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
      setError(
        getApiErrorMessage(
          requestError,
          "Unable to sign in with those credentials."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page-container relative isolate overflow-hidden py-8 sm:py-16">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-72 bg-gradient-to-b from-violet-50 to-transparent" />
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] border border-violet-100 bg-white shadow-2xl shadow-violet-950/10 lg:grid-cols-[0.78fr_1.22fr]">
        <aside className="relative hidden overflow-hidden bg-[#17142f] p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div aria-hidden="true" className="absolute -right-24 -top-24 size-72 rounded-full border border-violet-300/20" />
          <div aria-hidden="true" className="absolute -bottom-28 -left-20 size-64 rounded-full bg-violet-500/20" />
          <div className="relative flex size-12 items-center justify-center rounded-2xl bg-violet-500 text-white shadow-lg shadow-violet-950/30">
            <Ticket aria-hidden="true" size={24} />
          </div>
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-violet-100">
              <Sparkles aria-hidden="true" size={14} />
              EventBook
            </span>
            <p className="mt-5 text-4xl font-bold leading-tight">
              Your next great experience is waiting.
            </p>
            <p className="mt-4 max-w-sm leading-7 text-violet-100">
              Sign in to manage your tickets and discover what is happening next.
            </p>
          </div>
        </aside>

        <div className="p-6 sm:p-10 lg:p-12">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-700">
                Welcome back
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Sign in to EventBook
              </h1>
            </div>
            <span className="hidden size-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-700 sm:flex">
              <LockKeyhole aria-hidden="true" size={22} />
            </span>
          </div>

          {location.state?.message && (
            <p className="mt-5 rounded-xl border border-violet-100 bg-violet-50 px-4 py-3 text-sm text-violet-800">
              {location.state.message}
            </p>
          )}

          <form
            aria-label="Sign in"
            className="mt-8 space-y-5"
            noValidate
            onSubmit={submit}
          >
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="login-email">
                Email
              </label>
              <div className="relative">
                <Mail aria-hidden="true" className="absolute left-3.5 top-3.5 text-violet-500" size={18} />
                <input
                  autoComplete="email"
                  className="form-control form-control-with-icon"
                  id="login-email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  type="email"
                  value={email}
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="login-password">
                Password
              </label>
              <div className="relative">
                <LockKeyhole aria-hidden="true" className="absolute left-3.5 top-3.5 text-violet-500" size={18} />
                <input
                  autoComplete="current-password"
                  className="form-control form-control-with-icon pr-12"
                  id="login-password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                />
                <button
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-500 hover:text-violet-700"
                  onClick={() => setShowPassword((shown) => !shown)}
                  type="button"
                >
                  {showPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <p aria-live="polite" className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">
                {error}
              </p>
            )}

            <Button className="w-full bg-violet-700 hover:bg-violet-800" disabled={submitting} type="submit">
              {submitting ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <p className="mt-7 text-center text-sm text-slate-600">
            New to EventBook?{" "}
            <Link className="font-bold text-violet-700 hover:text-violet-800" to="/register">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
