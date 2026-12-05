import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import Loader from "../components/Loader";
import { useAuth } from "../context/AuthContext";

const OAuthSuccess = () => {
  const [params] = useSearchParams();
  const { completeOAuth } = useAuth();
  const navigate = useNavigate();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = params.get("token");
    if (!token) {
      toast.error("GitHub sign-in did not include a ticket. Please try again.");
      navigate("/login", { replace: true });
      return;
    }

    window.history.replaceState({}, "", "/oauth-success");
    completeOAuth(token)
      .then(() => navigate("/", { replace: true }))
      .catch(() => {
        toast.error("We couldn't finish GitHub sign-in. Please try again.");
        navigate("/login", { replace: true });
      });
  }, [completeOAuth, navigate, params]);

  return <Loader fullPage label="Finishing your GitHub sign-in…" />;
};

export default OAuthSuccess;
