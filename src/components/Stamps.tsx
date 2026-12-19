import { handPlaced } from '../lib/handPlaced';

/** Rubber stamps for anything unusual about the recipe, shown in the Plan ahead sheet. */
export function Stamps({ stamps, seed }: { stamps: string[]; seed: string }) {
  if (!stamps.length) return null;
  return (
    <span className="stamps">
      {stamps.map((s) => (
        <span key={s} className="stamp" style={handPlaced(`${seed}:${s}`, { tilt: [1, 5], shift: 5 })}>
          {s}
        </span>
      ))}
    </span>
  );
}
