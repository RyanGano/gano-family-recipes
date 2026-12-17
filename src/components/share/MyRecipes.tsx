import { useEffect } from 'react';
import { href } from '../../lib/route';
import { sharingEnabled, type Stage, type SubmissionSummary } from '../../lib/share/api';
import { useMine } from '../../lib/share/useShare';
import { ADMIN_NAME } from './names';
import { NotifyMe } from './NotifyMe';
import { ShareTop, SharingOff } from './ShareStart';

export const STAGE_BADGE: Record<Stage, { label: string; tone: 'need' | 'wait' | 'live' | 'grey' }> = {
  new: { label: 'Add photos', tone: 'need' },
  reading: { label: 'Reading', tone: 'grey' },
  'check-reading': { label: 'Needs you', tone: 'need' },
  thinking: { label: 'Working', tone: 'grey' },
  questions: { label: 'Needs you', tone: 'need' },
  review: { label: 'Needs you', tone: 'need' },
  revising: { label: 'Working', tone: 'grey' },
  approval: { label: `With ${ADMIN_NAME}`, tone: 'wait' },
  publishing: { label: 'Going live', tone: 'wait' },
  live: { label: 'In the box ✓', tone: 'live' },
  declined: { label: 'Not added', tone: 'grey' },
  withdrawn: { label: 'Stopped', tone: 'grey' },
};

/** /mine: every recipe this phone has sent in, with where each one is. */
export function MyRecipes() {
  const mine = useMine();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  if (!sharingEnabled) return <SharingOff />;
  return (
    <div className="share-page">
      <ShareTop title="My recipes" back={{ kind: 'box' }} />
      <article className="index-card share-card">
        {mine.kind === 'loading' && <p className="share-muted">Looking…</p>}
        {mine.kind === 'error' && <p className="share-error">{mine.error.message}</p>}
        {mine.kind === 'ready' && mine.value.length === 0 && <p className="share-muted">You haven't sent in a recipe from this phone yet.</p>}
        {mine.kind === 'ready' && <MineList list={mine.value} />}
        {mine.kind === 'ready' && mine.value.length > 0 && <NotifyMe what="a recipe" />}
      </article>
      <div className="share-actions">
        <a className="btn btn--primary btn--big" href={href({ kind: 'share-start' })}>
          ＋ Add a recipe
        </a>
      </div>
    </div>
  );
}

export function MineList({ list }: { list: SubmissionSummary[] }) {
  return (
    <ul className="share-mine">
      {list.map((r) => {
        const badge = STAGE_BADGE[r.stage];
        return (
          <li key={r.id}>
            <a href={href({ kind: 'share', id: r.id })}>
              <b className="share-mine__title">{r.title}</b>
              <span className={`share-badge share-badge--${badge.tone}`}>{badge.label}</span>
              {r.hasNews && !r.needsYou && <span className="share-badge share-badge--new">New</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
