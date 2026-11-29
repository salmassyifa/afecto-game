import type { ConflictChoice as Choice } from '../net/saveSync';

interface Props {
  onChoose: (choice: Choice) => void;
}

/** Shown when the cloud save changed since this device last saved (409 conflict). */
export function ConflictChoice({ onChoose }: Props) {
  return (
    <div class="card-wrap" role="alertdialog" aria-modal="true" aria-labelledby="conflict-title">
      <div class="card">
        <h1 id="conflict-title">Two saves found</h1>
        <p class="muted">
          Your account was saved from another device. Which progress do you want to keep?
        </p>
        <button class="btn" type="button" onClick={() => onChoose('keep-device')}>
          Keep this device
        </button>
        <button class="btn secondary" type="button" onClick={() => onChoose('use-cloud')}>
          Use cloud
        </button>
      </div>
    </div>
  );
}
