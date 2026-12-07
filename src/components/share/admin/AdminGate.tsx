import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { adminSession, type AdminSession } from '../../../lib/share/adminAuth';
import { adminApi, sharingEnabled, type AdminApi } from '../../../lib/share/api';
import { ShareTop, SharingOff } from '../ShareStart';

/** Signs the admin in with Microsoft, then shows the page with an API client that sends the token. */
export function AdminGate({ title, back, children }: { title: string; back: Parameters<typeof ShareTop>[0]['back']; children: (api: AdminApi, name: string) => ReactNode }) {
  const [session, setSession] = useState<AdminSession | { kind: 'loading' } | { kind: 'failed'; message: string }>({ kind: 'loading' });
  useEffect(() => {
    let live = true;
    adminSession()
      .then((s) => live && setSession(s))
      .catch((e: unknown) => live && setSession({ kind: 'failed', message: e instanceof Error ? e.message : String(e) }));
    return () => {
      live = false;
    };
  }, []);
  const api = useMemo(() => (session.kind === 'signed-in' ? adminApi(session.token) : null), [session]);

  if (!sharingEnabled) return <SharingOff />;
  if (session.kind === 'signed-in' && api) return <>{children(api, session.name)}</>;
  return (
    <div className="share-page">
      <ShareTop title={title} sub="Admin" back={back} />
      <article className="index-card share-card share-card--center">
        {session.kind === 'loading' && <p className="share-muted">Checking who you are…</p>}
        {session.kind === 'not-configured' && <p className="share-muted">Admin sign-in isn't set up on this site.</p>}
        {session.kind === 'failed' && <p className="share-error">Sign-in didn't start: {session.message}</p>}
        {session.kind === 'signed-out' && (
          <>
            <p>This is where Ryan reviews the recipes the family sends in.</p>
            <button className="btn btn--primary btn--big" onClick={() => void session.signIn()}>
              Sign in with Microsoft
            </button>
          </>
        )}
      </article>
    </div>
  );
}
