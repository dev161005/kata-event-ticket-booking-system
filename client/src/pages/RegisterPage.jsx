import { Eye, EyeOff, LockKeyhole, Mail, Sparkles, User, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../components/Button.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../utils/apiError.js";

export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const change = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!form.name.trim()) return setError("Enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return setError("Enter a valid email address.");
    }
    if (form.password.length < 8) {
      return setError("Password must be at least 8 characters.");
    }
    if (form.password !== form.confirmPassword) {
      return setError("Passwords do not match.");
    }
    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      setMessage("Your account has been created. You can now sign in.");
      setForm({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
      });
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "Unable to create your account.")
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
            <UserRoundPlus aria-hidden="true" size={24} />
          </div>
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-violet-100">
              <Sparkles aria-hidden="true" size={14} />
              Join EventBook
            </span>
            <p className="mt-5 text-4xl font-bold leading-tight">
              Discover, book, and remember.
            </p>
            <p className="mt-4 max-w-sm leading-7 text-violet-100">
              Create a free account to find events and keep your bookings together.
            </p>
          </div>
        </aside>

        <div className="p-6 sm:p-10 lg:p-12">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-700">
                Join the community
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Create your account
              </h1>
            </div>
            <span className="hidden size-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-700 sm:flex">
              <UserRoundPlus aria-hidden="true" size={22} />
            </span>
          </div>

          <form
            aria-label="Create account"
            className="mt-8 grid gap-5 sm:grid-cols-2"
            noValidate
            onSubmit={submit}
          >
            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="register-name">
                Name
              </label>
              <div className="relative">
                <User aria-hidden="true" className="absolute left-3.5 top-3.5 text-violet-500" size={18} />
                <input
                  autoComplete="name"
                  className="form-control form-control-with-icon"
                  id="register-name"
                  onChange={change("name")}
                  placeholder="Your name"
                  value={form.name}
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="register-email">
                Email
              </label>
              <div className="relative">
                <Mail aria-hidden="true" className="absolute left-3.5 top-3.5 text-violet-500" size={18} />
                <input
                  autoComplete="email"
                  className="form-control form-control-with-icon"
                  id="register-email"
                  onChange={change("email")}
                  placeholder="you@example.com"
                  type="email"
                  value={form.email}
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="register-password">
                Password
              </label>
              <div className="relative">
                <LockKeyhole aria-hidden="true" className="absolute left-3.5 top-3.5 text-violet-500" size={18} />
                <input
                  autoComplete="new-password"
                  className="form-control form-control-with-icon pr-12"
                  id="register-password"
                  onChange={change("password")}
                  placeholder="At least 8 characters"
                  type={showPassword ? "text" : "password"}
                  value={form.password}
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

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="register-confirm">
                Confirm password
              </label>
              <input
                autoComplete="new-password"
                className="form-control"
                id="register-confirm"
                onChange={change("confirmPassword")}
                placeholder="Repeat password"
                type={showPassword ? "text" : "password"}
                value={form.confirmPassword}
              />
            </div>

            {error && (
              <p aria-live="polite" className="sm:col-span-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p aria-live="polite" className="sm:col-span-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                {message}
              </p>
            )}

            <Button className="w-full bg-violet-700 hover:bg-violet-800 sm:col-span-2" disabled={submitting} type="submit">
              {submitting ? "Creating account..." : "Create account"}
            </Button>
          </form>

          <p className="mt-7 text-center text-sm text-slate-600">
            Already registered?{" "}
            <Link className="font-bold text-violet-700 hover:text-violet-800" to="/login">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
