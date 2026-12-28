import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useTheme } from "../theme/ThemeContext";
import { useLanguage } from "../i18n/LanguageContext";
import { AppVersion } from "./AppVersion";
import { SyncSidebarSection } from "./SyncSidebarSection";
import { CloudIcon, DashboardIcon, GlobeIcon, MapIcon, MoonIcon, ShieldIcon, SignOutIcon, SunIcon } from "./icons";

export function AppShell({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const { theme, toggle } = useTheme();
  const { t, toggle: toggleLang } = useLanguage();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="sidebar-brand-mark">BR</span>
          <span className="sidebar-brand-text">
            <span className="sidebar-brand-name">BillingReport</span>
            <AppVersion />
          </span>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/" end className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}>
            <DashboardIcon />
            {t("nav.dashboard")}
          </NavLink>
          <NavLink to="/ninjaone-mapping" className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}>
            <MapIcon />
            {t("nav.ninjaMapping")}
          </NavLink>
          <NavLink to="/acronis-mapping" className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}>
            <CloudIcon />
            {t("nav.acronisMapping")}
          </NavLink>
          <NavLink to="/sentinelone-mapping" className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}>
            <ShieldIcon />
            {t("nav.sentinelOneMapping")}
          </NavLink>
        </nav>

        <SyncSidebarSection />

        <div className="sidebar-footer">
          <button className="sidebar-link" onClick={toggleLang}>
            <GlobeIcon />
            <span className="sidebar-link-text">{t("nav.language")}</span>
          </button>
          <button className="sidebar-link" onClick={toggle}>
            {theme === "light" ? <MoonIcon /> : <SunIcon />}
            <span className="sidebar-link-text">{theme === "light" ? t("nav.darkMode") : t("nav.lightMode")}</span>
          </button>
          <button className="sidebar-link" onClick={() => void signOut()}>
            <SignOutIcon />
            <span className="sidebar-link-text">{t("nav.signOut")}</span>
          </button>
        </div>
      </aside>

      <main className="app-content">{children}</main>
    </div>
  );
}
