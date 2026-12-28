/** A step's `warning`, in a red box that can't be mistaken for a tip. Spans, so it can sit inside the card's step links. */
export function StepWarning({ text }: { text: string }) {
  return (
    <span className="step-warning">
      <strong className="step-warning__label">
        <span aria-hidden>⚠️</span> Warning
      </strong>{' '}
      {text}
    </span>
  );
}
