import { useState } from 'react';

export default function Controls({ disabled, busy, playing, onReset, onStep, onTogglePlay }) {
  const [seed, setSeed] = useState('');
  const seedIsValid = seed.trim() === '' || Number.isSafeInteger(Number(seed));

  const submit = (event) => {
    event.preventDefault();
    onReset(seed.trim() === '' ? undefined : Number(seed));
  };

  return (
    <form className="controls" onSubmit={submit} noValidate>
      <label>
        Seed
        <input
          value={seed}
          onChange={(event) => setSeed(event.target.value)}
          inputMode="numeric"
          placeholder="optional"
          aria-invalid={!seedIsValid}
        />
      </label>
      <button type="submit" disabled={disabled || busy || !seedIsValid}>
        Reset
      </button>
      <button type="button" disabled={disabled || busy || playing} onClick={onStep}>
        Step
      </button>
      <button type="button" disabled={disabled} onClick={onTogglePlay}>
        {playing ? 'Pause' : 'Play'}
      </button>
    </form>
  );
}
