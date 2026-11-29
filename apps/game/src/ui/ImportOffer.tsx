interface Props {
  onImport: () => void;
  onFresh: () => void;
}

/** Offered once, on first sign-in, when this device holds a prototype save (RFC §10 step 4). */
export function ImportOffer({ onImport, onFresh }: Props) {
  return (
    <div class="card-wrap" role="dialog" aria-modal="true" aria-labelledby="import-title">
      <div class="card">
        <h1 id="import-title">Welcome back</h1>
        <p class="muted">We found progress from the early version of the game on this device.</p>
        <button class="btn" type="button" onClick={onImport}>
          Import my prototype progress
        </button>
        <button class="btn secondary" type="button" onClick={onFresh}>
          Start fresh
        </button>
      </div>
    </div>
  );
}
