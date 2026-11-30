import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "./AuthContext";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { account, ready } = useAuth();
  if (!ready) {
    return null;
  }
  if (!account) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}
