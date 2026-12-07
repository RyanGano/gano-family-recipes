import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, currentUser, share, type Submission, type SubmissionSummary } from './api';

export type Remote<T> = { kind: 'loading' } | { kind: 'ready'; value: T } | { kind: 'error'; error: ApiError };

const AGENT_TURN = new Set(['reading', 'thinking', 'revising', 'publishing']);

/**
 * One submission, kept fresh: while the agent or the publish step has the turn it checks every
 * 15 seconds the page is visible, so the next step shows up on its own.
 */
export function useSubmission(id: string): [Remote<Submission>, () => Promise<void>] {
  const [state, setState] = useState<Remote<Submission>>({ kind: 'loading' });
  const live = useRef(true);
  const load = useCallback(async () => {
    try {
      const value = await share.get(id);
      if (live.current) setState({ kind: 'ready', value });
    } catch (e) {
      if (live.current) setState({ kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'error', String(e)) });
    }
  }, [id]);

  useEffect(() => {
    live.current = true;
    void load();
    return () => {
      live.current = false;
    };
  }, [load]);

  const waiting = state.kind === 'ready' && (AGENT_TURN.has(state.value.stage) || state.value.stage === 'approval');
  useEffect(() => {
    if (!waiting) return;
    const tick = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const timer = window.setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [waiting, load]);

  return [state, load];
}

/** The recipes this browser has sent in. Empty without a sharing identity. */
export function useMine(): Remote<SubmissionSummary[]> {
  const [state, setState] = useState<Remote<SubmissionSummary[]>>(() =>
    currentUser() ? { kind: 'loading' } : { kind: 'ready', value: [] },
  );
  useEffect(() => {
    if (!currentUser()) return;
    let live = true;
    share
      .mine()
      .then((value) => live && setState({ kind: 'ready', value }))
      .catch((e: unknown) => live && setState({ kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'error', String(e)) }));
    return () => {
      live = false;
    };
  }, []);
  return state;
}

/** Runs an action, keeping its busy state and its error message for the button that started it. */
export function useAction(): { busy: boolean; error: string; run: (action: () => Promise<unknown>) => Promise<boolean> } {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = useCallback(async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await action();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}
