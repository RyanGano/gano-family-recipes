import { readStored, writeStored } from '../storage';

/**
 * Notes the owner jots while reviewing a draft, kept on the phone until they send them, so a
 * note made in cook mode ("Something's off here") is still there on the review list.
 */
export interface ReviewNotes {
  /** Step id → the owner's note. "" is the recipe as a whole. */
  steps: Record<string, string>;
  /** Index of a filled-in answer → whether it's right, and a note when it isn't. */
  filled: Record<number, { ok: boolean; note?: string }>;
  /** Steps the owner has marked "Looks right". */
  ok: string[];
  /** Parts of recipes based on this one that the change should reach too (see AlsoChanges). */
  also: Record<string, 'work' | 'use'>;
}

const empty = (): ReviewNotes => ({ steps: {}, filled: {}, ok: [], also: {} });

const parse = (raw: unknown): ReviewNotes | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Partial<ReviewNotes>;
  return {
    steps: r.steps && typeof r.steps === 'object' ? (r.steps as Record<string, string>) : {},
    filled: r.filled && typeof r.filled === 'object' ? (r.filled as ReviewNotes['filled']) : {},
    ok: Array.isArray(r.ok) ? r.ok.filter((x): x is string => typeof x === 'string') : [],
    also: r.also && typeof r.also === 'object' ? (r.also as ReviewNotes['also']) : {},
  };
};

/** Keyed by the draft's time too, so a new draft starts a fresh review. */
const key = (id: string, draftAt: string) => `share.review.${id}.${draftAt}`;

export const readNotes = (id: string, draftAt: string) => readStored(key(id, draftAt), parse, empty());
export const writeNotes = (id: string, draftAt: string, notes: ReviewNotes) => writeStored(key(id, draftAt), notes);
