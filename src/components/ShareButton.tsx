import { useEffect, useRef, useState } from 'react';
import { shareLink, type ShareLink, type ShareOutcome } from '../lib/shareLink';

/** What the pill says for two seconds after a share. A closed share sheet says nothing. */
const WORDS: Record<ShareOutcome, string | null> = {
  shared: 'Shared!',
  copied: 'Link copied!',
  failed: 'Try again',
  dismissed: null,
};

/** A "Share" pill that sends a link to this page: share sheet on phones, clipboard elsewhere. */
export function ShareButton({ link, label = 'Share' }: { link: () => ShareLink; label?: string }) {
  const [word, setWord] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const share = async () => {
    const outcome = await shareLink(link());
    clearTimeout(timer.current);
    const shown = WORDS[outcome];
    setWord(shown);
    if (shown) timer.current = setTimeout(() => setWord(null), 2000);
  };

  return (
    <button type="button" className="pill share-pill" onClick={share} aria-live="polite">
      <span aria-hidden>↗</span>
      <span>{word ?? label}</span>
    </button>
  );
}
