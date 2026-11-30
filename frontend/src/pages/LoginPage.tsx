import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";

export function LoginPage() {
  const { account, ready, signIn } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (ready && account) {
    return <Navigate to="/" replace />;
  }

  async function handleSignIn() {
    setSubmitting(true);
    setError(null);
    try {
      await signIn();
      navigate("/");
    } catch (err) {
      console.error("Microsoft sign-in failed:", err);
      setError(err instanceof Error ? `${t("login.invalid")} (${err.message})` : t("login.invalid"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-form">
        <h1>Billing Report</h1>
        <p className="subtitle">{t("login.subtitle")}</p>
        {error && <div className="error-text" role="alert">{error}</div>}
        <button type="button" onClick={handleSignIn} disabled={submitting}>
          {submitting ? t("login.signingIn") : t("login.signIn")}
        </button>
      </div>
    </div>
  );
}
