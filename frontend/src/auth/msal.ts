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

// Full-page redirect instead of a popup: more robust in corporate/managed
// browsers, where extensions or window-opener restrictions can stop MSAL's
// popup monitor from ever detecting the response and closing the popup -
// which otherwise leaves the user staring at our own login page loaded
// inside the popup instead of Microsoft's. handleRedirectPromise() picks up
// the response when Microsoft sends the browser back here.
export function ensureMsalInitialized(): Promise<void> {
  if (!initialized) {
    initialized = msalInstance.initialize().then(async () => {
      const result = await msalInstance.handleRedirectPromise();
      if (result?.account) {
        msalInstance.setActiveAccount(result.account);
      }
    });
  }
  return initialized;
}

function activeAccount(): AccountInfo | null {
  return msalInstance.getActiveAccount() ?? msalInstance.getAllAccounts()[0] ?? null;
}

export async function signInWithMicrosoft(): Promise<void> {
  await ensureMsalInitialized();
  await msalInstance.loginRedirect({ scopes: [apiScope] });
}

export async function signOutOfMicrosoft(): Promise<void> {
  await ensureMsalInitialized();
  const account = activeAccount();
  await msalInstance.logoutRedirect({ account });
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
      await msalInstance.acquireTokenRedirect({ scopes: [apiScope], account });
    }
    return null;
  }
}
