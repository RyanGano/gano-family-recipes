import { useCallback, useEffect, useState } from 'react';
import type { AdminApi, PreapprovedSender } from '../../../lib/share/api';

/** The people the admin pre-approved, and a way to add or drop one. `null` until the API answers. */
export function usePreapproved(api: AdminApi) {
  const [people, setPeople] = useState<PreapprovedSender[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    api
      .preapproved()
      .then((value) => live && setPeople(value))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [api]);

  const set = useCallback(
    async (id: string, on: boolean) => {
      setError('');
      try {
        await api.setPreapproved(id, on);
        setPeople(await api.preapproved());
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [api],
  );
  return { people, set, error };
}

/** "Pre-approve Jenny": saved as soon as it's ticked. */
export function PreapproveToggle({ name, on, onChange }: { name: string; on: boolean; onChange: (on: boolean) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const change = async (next: boolean) => {
    setBusy(true);
    await onChange(next);
    setBusy(false);
  };
  return (
    <label className="check-row admin-preapprove">
      <input type="checkbox" checked={on} disabled={busy} onChange={(e) => void change(e.target.checked)} />
      <span>
        <b>Pre-approve {name}</b>
        <small className="share-muted">
          From now on, recipes, changes and photos sent from {name}'s phone or browser go up without waiting for you. You still get a notice, and a recipe with a food-safety flag still waits.
        </small>
      </span>
    </label>
  );
}

/** Everyone pre-approved, each with a way to stop. Hidden when there is no one. */
export function PreapprovedPeople({ people, set, error }: ReturnType<typeof usePreapproved>) {
  const [busy, setBusy] = useState('');
  if (!people?.length && !error) return null;
  const stop = async (id: string) => {
    setBusy(id);
    await set(id, false);
    setBusy('');
  };
  return (
    <article className="index-card share-card admin-inbox">
      <h2 className="admin-inbox__head">Pre-approved · {people?.length ?? 0}</h2>
      <ul className="admin-inbox__list">
        {people?.map((p) => (
          <li key={p.id} className="admin-inbox__item">
            <span className="admin-inbox__row">
              <span>
                <b className="admin-inbox__title">{p.name}</b>
                <span className="admin-inbox__sub">
                  Since {new Date(p.since).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · recipes, changes and photos go straight up
                </span>
              </span>
            </span>
            <button className="btn btn--ghost admin-inbox__act" aria-label={`Stop pre-approving ${p.name}`} disabled={busy === p.id} onClick={() => void stop(p.id)}>
              Stop
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="share-error">{error}</p>}
    </article>
  );
}
