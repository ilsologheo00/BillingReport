import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";

export function LoginPage() {
  const { account, ready, signIn } = useAuth();
  const { t } = useLanguage();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (ready && account) {
    return <Navigate to="/" replace />;
  }

  async function handleSignIn() {
    setSubmitting(true);
    setError(null);
    try {
      // Navigates away to Microsoft - only returns here if that failed to
      // even start (e.g. bad config), never on a normal successful sign-in.
      await signIn();
    } catch (err) {
      console.error("Microsoft sign-in failed:", err);
      setError(err instanceof Error ? `${t("login.invalid")} (${err.message})` : t("login.invalid"));
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-form">
        <h1>Billing Report</h1>
        <p className="subtitle">{t("login.subtitle")}</p>
        {error && <div className="error-text" role="alert">{error}</div>}
        <button type="button" onClick={() => { void handleSignIn(); }} disabled={submitting}>
          {submitting ? t("login.signingIn") : t("login.signIn")}
        </button>
      </div>
    </div>
  );
}
