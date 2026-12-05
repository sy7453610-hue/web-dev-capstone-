import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { getApiErrorDetails } from "../services/api";
import GitHubSignInButton from "../components/GitHubSignInButton";
import brand from "../config/brand.json";

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = await login(form);
      toast.success("Welcome back.");
      const roleHome = user?.role === "admin" ? "/admin" : user?.role === "organizer" ? "/organizer" : "/";
      navigate(location.state?.from?.pathname || roleHome, { replace: true });
    } catch (requestError) {
      setError(getApiErrorDetails(requestError, "We couldn't log you in. Please try again.").message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page page-shell">
      <div className="auth-art"><span className="auth-monogram">V</span><h2>Welcome back</h2><p>Sign in to find your next great experience.</p><div className="auth-doodle">{brand.BRAND_NAME.toUpperCase()} · LIVE EVENTS</div></div>
      <div className="auth-card">
        <span className="eyebrow">WELCOME BACK</span><h1>Log in to {brand.BRAND_NAME}</h1><p className="muted">Pick up where the good times left off.</p>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <form className="form-stack" onSubmit={submit}>
          <label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label>
          <label>Password<span className="password-wrap"><input type={showPassword ? "text" : "password"} autoComplete="current-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Your password" /><button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></span></label>
          <button className="button form-submit" type="submit" disabled={busy}>{busy ? "One moment…" : "Log in"}</button>
        </form>
        <div className="auth-divider"><span>or</span></div>
        <GitHubSignInButton />
        <p className="auth-bottom">New to {brand.BRAND_NAME}? <Link to="/signup">Create an account</Link></p>
      </div>
    </section>
  );
};

export default Login;
