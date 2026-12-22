import { useEffect, useRef, useState } from 'react';
import { parseBoolean, useStored } from './storage';
import type { VoiceStatus } from './voice';

/** "Listen when I start cooking", from Settings. Off until the cook turns it on. */
export const useHandsFreeSetting = () => useStored('voice.handsFree', parseBoolean, false);

function useVisible(): boolean {
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    const onChange = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return visible;
}

/**
 * Keeps voice control running by itself while `wanted` and the page is in view, so the microphone
 * is never left on behind another app.
 *
 * Phones may refuse the microphone until the page is tapped (after a reload, or coming back from
 * another app). So a start that fails waits for the next tap anywhere and tries once more; `waiting`
 * says so on screen. If that fails too, `onGiveUp` runs and the cook isn't asked again.
 */
export function useHandsFree(
  voice: { status: VoiceStatus; start: () => void; stop: () => void },
  wanted: boolean,
  onGiveUp: () => void,
): { waiting: boolean } {
  const { status, start, stop } = voice;
  const active = useVisible() && wanted;
  const [waiting, setWaiting] = useState(false);
  // State, not a ref: a retry that fails at once ends on the status it began with, and only this changes.
  const [triedTap, setTriedTap] = useState(false);
  const giveUp = useRef(onGiveUp);
  giveUp.current = onGiveUp;

  useEffect(() => {
    if (!active) return;
    setTriedTap(false);
    start();
    return stop;
  }, [active, start, stop]);

  useEffect(() => {
    if (!active) return;
    if (status === 'listening') setTriedTap(false);
    const failed = status === 'denied' || status === 'no-service' || status === 'stopped';
    if (status === 'no-mic' || (failed && triedTap)) {
      giveUp.current();
      return;
    }
    if (!failed) return;
    setWaiting(true);
    const onTap = () => {
      setTriedTap(true);
      start();
    };
    window.addEventListener('click', onTap, { once: true });
    return () => {
      window.removeEventListener('click', onTap);
      setWaiting(false);
    };
  }, [active, status, start, triedTap]);

  return { waiting };
}
