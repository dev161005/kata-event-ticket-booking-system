import { Eye, EyeOff, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../components/Button.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../utils/apiError.js";

export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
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
    if (form.password.length < 8) return setError("Password must be at least 8 characters.");
    if (form.password !== form.confirmPassword) return setError("Passwords do not match.");
    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      setMessage("Your account has been created. You can now sign in.");
      setForm({ name: "", email: "", password: "", confirmPassword: "" });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to create your account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-md px-5 py-12 sm:py-16">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <UserRoundPlus aria-hidden="true" size={22} />
        </div>
        <p className="mt-6 text-sm font-bold uppercase tracking-[0.14em] text-brand-700">Join the community</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Create your account</h1>
        <p className="mt-3 text-sm text-slate-600">Create an account to book and manage your event tickets.</p>
        <form className="mt-6 space-y-4" noValidate onSubmit={submit}>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="register-name">Name</label>
            <input autoComplete="name" className="form-control" id="register-name" onChange={change("name")} value={form.name} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="register-email">Email</label>
            <input autoComplete="email" className="form-control" id="register-email" onChange={change("email")} type="email" value={form.email} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="register-password">Password</label>
            <div className="relative">
              <input autoComplete="new-password" className="form-control pr-12" id="register-password" onChange={change("password")} type={showPassword ? "text" : "password"} value={form.password} />
              <button aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-slate-900" onClick={() => setShowPassword((shown) => !shown)} type="button">
                {showPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="register-confirm">Confirm password</label>
            <input autoComplete="new-password" className="form-control" id="register-confirm" onChange={change("confirmPassword")} type={showPassword ? "text" : "password"} value={form.confirmPassword} />
          </div>
          {error && <p aria-live="polite" role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
          {message && <p aria-live="polite" className="text-sm font-medium text-emerald-700">{message}</p>}
          <Button className="w-full" disabled={submitting} type="submit">{submitting ? "Creating account…" : "Create account"}</Button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600">Already registered? <Link className="font-semibold text-brand-700" to="/login">Sign in</Link></p>
      </div>
    </section>
  );
}
