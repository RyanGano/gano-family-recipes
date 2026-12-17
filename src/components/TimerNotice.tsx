import { useEffect, useState } from 'react';
import { reminderState } from '../lib/reminders';
import type { PushState } from '../lib/share/push';
import { armTimerNotice, NOTICE_FROM_MS, useTimerNotice } from '../lib/timerNotices';
import type { ActiveTimer } from '../lib/timers';

/**
 * Under a running long timer (an hour or more): "Also send a notice to this phone", so a bulk rise
 * or an overnight proof can't be missed with the page closed. Only a recipe in the box; a draft's
 * cook-mode address isn't one a notice can open.
 */
export function TimerNotice({ timer }: { timer: ActiveTimer }) {
  const armed = useTimerNotice(timer.id);
  const [state, setState] = useState<PushState | 'busy' | null>(null);
  const long = timer.totalMs >= NOTICE_FROM_MS && !timer.jumpTo;

  useEffect(() => {
    if (!long) return;
    let live = true;
    void reminderState().then((s) => live && setState(s));
    return () => {
      live = false;
    };
  }, [long]);

  if (!long || timer.phase.kind === 'ringing') return null;
  if (armed) return <p className="step-timer__notice">🔔 We'll send a notice to this phone when it's time.</p>;
  if (state === 'needs-install') return <p className="cook-hint">On iPhone, add this site to your Home Screen to get a notice when this timer is up.</p>;
  if (state === null || state === 'unsupported' || state === 'blocked' || timer.phase.kind !== 'running') return null;
  return (
    <button
      className="btn btn--ghost"
      disabled={state === 'busy'}
      onClick={() => {
        setState('busy');
        armTimerNotice(timer)
          .then(setState)
          .catch(() => setState('off'));
      }}
    >
      🔔 Also send a notice to this phone
    </button>
  );
}
