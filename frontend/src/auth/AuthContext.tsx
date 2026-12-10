import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AccountInfo } from "@azure/msal-browser";
import { ensureMsalInitialized, getActiveAccount, signInWithMicrosoft, signOutOfMicrosoft } from "./msal";

interface AuthContextValue {
  account: AccountInfo | null;
  ready: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void ensureMsalInitialized().then(() => {
      setAccount(getActiveAccount());
      setReady(true);
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      account,
      ready,
      // Navigates the whole page away to Microsoft - this never resolves in
      // the normal case (the browser leaves before the promise settles).
      signIn: () => signInWithMicrosoft(),
      signOut: async () => {
        await signOutOfMicrosoft();
        setAccount(null);
      },
    }),
    [account, ready]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
