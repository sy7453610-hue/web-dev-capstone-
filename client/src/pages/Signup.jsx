import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { getApiErrorDetails } from "../services/api";
import GitHubSignInButton from "../components/GitHubSignInButton";
import brand from "../config/brand.json";

const Signup = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "user" });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setFieldErrors({});
    if (form.password.length < 6) {
      setFieldErrors({ password: "Choose a password with at least 6 characters." });
      return;
    }
    setBusy(true);
    try {
      const user = await register(form);
      toast.success(`Your ${brand.BRAND_NAME} account is ready.`);
      navigate(user?.role === "organizer" ? "/organizer" : "/", { replace: true });
    } catch (requestError) {
      const details = requestError.authDetails || getApiErrorDetails(requestError, "We couldn't create your account.");
      setFieldErrors(details.fieldErrors);
      setError(Object.keys(details.fieldErrors).length ? "" : details.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page page-shell">
      <div className="auth-art signup-art"><span className="auth-monogram">V</span><h2>Find your next experience</h2><p>Discover live events and book tickets in a few simple steps.</p><div className="auth-doodle">DISCOVER · BOOK · GO</div></div>
      <div className="auth-card">
        <span className="eyebrow">COME ON IN</span><h1>Join the fun</h1><p className="muted">A tiny signup, a whole lot of possibilities.</p>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <form className="form-stack" onSubmit={submit}>
          <label>Your name<input autoComplete="name" required maxLength={80} value={form.name} onChange={(event) => updateField("name", event.target.value)} placeholder="What's your name?" aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? "signup-name-error" : undefined} />{fieldErrors.name && <span className="field-error" id="signup-name-error" role="alert">{fieldErrors.name}</span>}</label>
          <label>Email address<input type="email" autoComplete="off" required value={form.email} onChange={(event) => updateField("email", event.target.value)} placeholder="you@example.com" aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? "signup-email-error" : undefined} />{fieldErrors.email && <span className="field-error" id="signup-email-error" role="alert">{fieldErrors.email}</span>}</label>
          <label>Password<span className="password-wrap"><input type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={6} required value={form.password} onChange={(event) => updateField("password", event.target.value)} placeholder="At least 6 characters" aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? "signup-password-error" : undefined} /><button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></span>{fieldErrors.password && <span className="field-error" id="signup-password-error" role="alert">{fieldErrors.password}</span>}</label>
          <label>I want to<select value={form.role} onChange={(event) => updateField("role", event.target.value)}><option value="user">Find and book events</option><option value="organizer">Host events</option></select></label>
          <button className="button form-submit" type="submit" disabled={busy}>{busy ? "Creating your account…" : "Create account"}</button>
        </form>
        <div className="auth-divider"><span>or</span></div>
        <GitHubSignInButton />
        <p className="auth-bottom">Already have an account? <Link to="/login">Log in</Link></p>
      </div>
    </section>
  );
};

export default Signup;
