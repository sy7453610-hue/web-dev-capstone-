// Purpose: Check that GitHub OAuth is configured before sending users to GitHub.
import { useState } from "react";
import toast from "react-hot-toast";
import api, { API_URL, getApiErrorDetails } from "../services/api";

const githubUrl = `${API_URL.replace(/\/api\/?$/, "").replace(/\/+$/, "")}/api/auth/github`;

const GitHubSignInButton = () => {
  const [checking, setChecking] = useState(false);

  const startSignIn = async () => {
    setChecking(true);
    try {
      const { data } = await api.get("/auth/github/status");
      if (!data.configured) {
        toast.error("GitHub sign-in is not configured on the server.");
        return;
      }
      window.location.assign(githubUrl);
    } catch (error) {
      toast.error(getApiErrorDetails(error, "GitHub sign-in is temporarily unavailable.").message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <button className="button button-github" type="button" disabled={checking} onClick={startSignIn}>
      <span aria-hidden="true">◉</span> {checking ? "Checking GitHub…" : "Continue with GitHub"}
    </button>
  );
};

export default GitHubSignInButton;
