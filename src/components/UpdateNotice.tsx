import { useState } from 'react';
import { useUpdateReady } from '../lib/update';

/** A note at the top of the page when a newer version of the site is live, with a button to load it. */
export function UpdateNotice({ current, fetcher }: { current?: string; fetcher?: typeof fetch }) {
  const ready = useUpdateReady(current, fetcher);
  const [dismissed, setDismissed] = useState(false);
  if (!ready || dismissed) return null;

  return (
    <div className="update-notice" role="status">
      <span className="update-notice__text">The recipe box has been updated.</span>
      <button type="button" className="btn btn--primary update-notice__go" onClick={() => window.location.reload()}>
        Refresh
      </button>
      <button type="button" className="update-notice__later" aria-label="Not now" onClick={() => setDismissed(true)}>
        ×
      </button>
    </div>
  );
}
