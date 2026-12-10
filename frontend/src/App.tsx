import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { RequireAuth } from "./auth/RequireAuth";
import { ThemeProvider } from "./theme/ThemeContext";
import { LanguageProvider } from "./i18n/LanguageContext";
import { SyncProvider } from "./sync/SyncContext";
import { LoginPage } from "./pages/LoginPage";

// Each signed-in page is its own chunk, loaded when its route is first opened.
const DashboardPage = lazy(async () => import("./pages/DashboardPage").then((module) => ({ default: module.DashboardPage })));
const CustomerDetailPage = lazy(async () =>
  import("./pages/CustomerDetailPage").then((module) => ({ default: module.CustomerDetailPage })),
);
const NinjaOneMappingPage = lazy(async () =>
  import("./pages/NinjaOneMappingPage").then((module) => ({ default: module.NinjaOneMappingPage })),
);
const AcronisMappingPage = lazy(async () =>
  import("./pages/AcronisMappingPage").then((module) => ({ default: module.AcronisMappingPage })),
);
const SentinelOneMappingPage = lazy(async () =>
  import("./pages/SentinelOneMappingPage").then((module) => ({ default: module.SentinelOneMappingPage })),
);

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <SyncProvider>
          <AuthProvider>
            <BrowserRouter>
              <Suspense fallback={null}>
                <Routes>
                  <Route path="/login" element={<LoginPage />} />
                  <Route
                    path="/"
                    element={
                      <RequireAuth>
                        <DashboardPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/customers/:id"
                    element={
                      <RequireAuth>
                        <CustomerDetailPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/ninjaone-mapping"
                    element={
                      <RequireAuth>
                        <NinjaOneMappingPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/acronis-mapping"
                    element={
                      <RequireAuth>
                        <AcronisMappingPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/sentinelone-mapping"
                    element={
                      <RequireAuth>
                        <SentinelOneMappingPage />
                      </RequireAuth>
                    }
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AuthProvider>
        </SyncProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
