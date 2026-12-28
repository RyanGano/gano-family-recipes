import { useEffect, useState } from 'react';
import { isPreapproved } from '../../lib/share/api';
import { ADMIN_NAME } from './names';

/** Under a review's note box: what happens to the note with each button. */
export function NoteHint({ straightIn }: { straightIn?: boolean }) {
  return (
    <small className="share-muted">
      {straightIn ? 'To have something fixed first, write it here and tap “Ask for changes”.' : `Goes with either button: as a change to make, or as a note for ${ADMIN_NAME}.`}
    </small>
  );
}

/**
 * Above a review's buttons: tells a pre-approved sender that this goes on the site without the
 * admin, or that this one draft doesn't. Everyone else's button already says who it goes to.
 */
export function WhereItGoes({ straightIn, what, waits }: { straightIn?: boolean; what: string; /** It can't go up until the recipes in it have. */ waits?: boolean }) {
  const [usually, setUsually] = useState(false);
  useEffect(() => {
    if (straightIn) return;
    let live = true;
    // Only wording depends on it, so a failure says nothing.
    isPreapproved()
      .then((yes) => live && setUsually(yes))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [straightIn]);
  if (straightIn) {
    return (
      <p>
        <b>Your {what} goes straight to the site.</b> {waits ? 'It shows up once the last of its recipes is in the box.' : 'It shows up a few minutes after you tap the button.'}
      </p>
    );
  }
  return usually ? <p>What you send usually goes straight to the site, but {ADMIN_NAME} needs to look at this one first.</p> : null;
}
