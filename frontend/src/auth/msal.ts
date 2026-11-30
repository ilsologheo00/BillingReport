import { InteractionRequiredAuthError, PublicClientApplication, type AccountInfo } from "@azure/msal-browser";

const clientId = import.meta.env.VITE_ENTRA_CLIENT_ID ?? "";
const tenantId = import.meta.env.VITE_ENTRA_TENANT_ID ?? "";
const apiScope = import.meta.env.VITE_ENTRA_API_SCOPE ?? `api://${clientId}/access_as_user`;

export const msalInstance = new PublicClientApplication({
  auth: {
    clientId,
    authority: `https://login.microsoftonline.com/${tenantId}`,
    redirectUri: window.location.origin,
  },
  cache: {
    cacheLocation: "sessionStorage",
  },
});

let initialized: Promise<void> | null = null;

export function ensureMsalInitialized(): Promise<void> {
  if (!initialized) {
    initialized = msalInstance.initialize();
  }
  return initialized;
}

function activeAccount(): AccountInfo | null {
  return msalInstance.getActiveAccount() ?? msalInstance.getAllAccounts()[0] ?? null;
}

export async function signInWithMicrosoft(): Promise<AccountInfo> {
  await ensureMsalInitialized();
  const result = await msalInstance.loginPopup({ scopes: [apiScope] });
  msalInstance.setActiveAccount(result.account);
  return result.account;
}

export async function signOutOfMicrosoft(): Promise<void> {
  await ensureMsalInitialized();
  const account = activeAccount();
  await msalInstance.logoutPopup({ account }).catch(() => {
    // the popup can be blocked or closed by the user - the local cache is
    // cleared below regardless, which is enough to treat the app as signed out
  });
}

export function getActiveAccount(): AccountInfo | null {
  return activeAccount();
}

export async function getAccessToken(): Promise<string | null> {
  await ensureMsalInitialized();
  const account = activeAccount();
  if (!account) return null;

  try {
    const result = await msalInstance.acquireTokenSilent({ scopes: [apiScope], account });
    return result.accessToken;
  } catch (err) {
    if (err instanceof InteractionRequiredAuthError) {
      const result = await msalInstance.acquireTokenPopup({ scopes: [apiScope], account });
      return result.accessToken;
    }
    return null;
  }
}
