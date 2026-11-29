// Serialises cloud saves and keeps one player's state from reaching another account.
// A save job remembers the player who queued it. It is dropped if that player is no longer the
// signed-in one, or if cancelAll() ran after it was queued (sign-out, account deletion).
// Pure and DOM-free, so it is unit-tested (saveQueue.test.ts).

export interface SaveQueue {
  /**
   * Queues `run` for `playerId`. `run` receives `live()`, which turns false once the job is
   * cancelled or the player changes, so a slow request can skip its follow-up writes.
   */
  enqueue(playerId: string, run: (live: () => boolean) => Promise<void>): void;
  /** Drops every job queued so far, including the one in flight (its `live()` turns false). */
  cancelAll(): void;
  /** Resolves when everything queued so far has finished. */
  idle(): Promise<void>;
}

export function createSaveQueue(currentPlayer: () => string | null): SaveQueue {
  let epoch = 0;
  let tail: Promise<void> = Promise.resolve();
  return {
    enqueue(playerId, run) {
      const queuedIn = epoch;
      const live = () => queuedIn === epoch && currentPlayer() === playerId;
      tail = tail.then(() => (live() ? run(live) : undefined)).catch(() => undefined);
    },
    cancelAll() {
      epoch++;
    },
    idle: () => tail,
  };
}
