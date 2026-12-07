import type { AccountInfo, IPublicClientApplication } from '@azure/msal-browser';

/**
 * The admin's Microsoft sign-in, the same app registration Build My App's admin uses, so the
 * shared API accepts its tokens. MSAL loads only on the /admin pages.
 */
const CLIENT_ID = import.meta.env.VITE_ADMIN_CLIENT_ID;
const TENANT_ID = import.meta.env.VITE_ADMIN_TENANT_ID;

/** The API's scope on the admin app registration. */
const scopes = (clientId: string) => [`api://${clientId}/access`];

export type AdminSession =
  | { kind: 'not-configured' }
  | { kind: 'signed-out'; signIn: () => Promise<void> }
  | { kind: 'signed-in'; name: string; token: () => Promise<string>; signOut: () => Promise<void> };

let client: Promise<IPublicClientApplication> | null = null;

function load(clientId: string, tenantId: string): Promise<IPublicClientApplication> {
  client ??= import('@azure/msal-browser').then(async ({ createStandardPublicClientApplication }) => {
    const app = await createStandardPublicClientApplication({
      auth: {
        clientId,
        authority: `https://login.microsoftonline.com/${tenantId}`,
        redirectUri: `${location.origin}/admin`,
      },
      cache: { cacheLocation: 'localStorage' },
    });
    const result = await app.handleRedirectPromise();
    if (result?.account) app.setActiveAccount(result.account);
    return app;
  });
  // A failed start shouldn't stick: the next call tries again.
  client.catch(() => {
    client = null;
  });
  return client;
}

/** Where the admin stands with Microsoft sign-in, and what they can do next. */
export async function adminSession(): Promise<AdminSession> {
  if (!CLIENT_ID || !TENANT_ID) return { kind: 'not-configured' };
  const clientId = CLIENT_ID;
  const app = await load(clientId, TENANT_ID);
  const account: AccountInfo | null = app.getActiveAccount() ?? app.getAllAccounts()[0] ?? null;

  if (!account) {
    return { kind: 'signed-out', signIn: () => app.loginRedirect({ scopes: scopes(clientId), redirectStartPage: location.href }) };
  }

  return {
    kind: 'signed-in',
    name: account.name ?? account.username,
    token: async () => {
      try {
        return (await app.acquireTokenSilent({ scopes: scopes(clientId), account })).accessToken;
      } catch {
        await app.acquireTokenRedirect({ scopes: scopes(clientId), account, redirectStartPage: location.href });
        throw new Error('Signing in again');
      }
    },
    signOut: () => app.logoutRedirect({ account, postLogoutRedirectUri: `${location.origin}/` }),
  };
}
