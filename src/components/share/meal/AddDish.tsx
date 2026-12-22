import { useRef, useState } from 'react';

/** "Add a dish": a name and a button. Stays ready for the next one, so a list goes in fast. */
export function AddDish({ onAdd, busy = false }: { onAdd: (name: string) => void; busy?: boolean }) {
  const [name, setName] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const [short, setShort] = useState(false);
  return (
    <form
      className="add-dish"
      onSubmit={(e) => {
        e.preventDefault();
        input.current?.focus();
        const value = name.trim();
        setShort(value.length < 2);
        if (value.length < 2 || busy) return;
        onAdd(value);
        setName('');
      }}
    >
      <input
        ref={input}
        className="field__input"
        value={name}
        maxLength={40}
        onChange={(e) => (setName(e.target.value), setShort(false))}
        placeholder="Add a dish"
        aria-label="Add a dish"
        enterKeyHint="done"
        aria-invalid={short}
      />
      <button className="btn" type="submit" disabled={busy}>
        Add
      </button>
    </form>
  );
}
