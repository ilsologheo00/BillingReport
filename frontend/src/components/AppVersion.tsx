import { useEffect, useState, type ReactElement } from "react";
import { getHealth } from "../api/health";
import { useLanguage } from "../i18n/LanguageContext";

/** The version the backend reports (`/api/health`): the one really deployed. Nothing while it is unknown. */
export function AppVersion(): ReactElement | null {
  const { t } = useLanguage();
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    getHealth()
      .then((health) => {
        if (!ignore) setVersion(health.version);
      })
      .catch(() => {
        if (!ignore) setVersion(null);
      });
    return () => {
      ignore = true;
    };
  }, []);

  if (version === null) return null;
  return <span className="sidebar-version">{t("nav.version", { version })}</span>;
}
