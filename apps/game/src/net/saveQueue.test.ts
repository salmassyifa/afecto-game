import { describe, expect, it } from 'vitest';
import { createSaveQueue } from './saveQueue';

describe('createSaveQueue', () => {
  it('runs jobs in order for the signed-in player', async () => {
    const q = createSaveQueue(() => 'a');
    const seen: number[] = [];
    q.enqueue('a', async () => void seen.push(1));
    q.enqueue('a', async () => void seen.push(2));
    await q.idle();
    expect(seen).toEqual([1, 2]);
  });

  it('drops a job whose player is no longer signed in when it would run', async () => {
    let current: string | null = 'a';
    const q = createSaveQueue(() => current);
    const seen: string[] = [];
    q.enqueue('a', async () => void seen.push('a'));
    current = 'b'; // sign-out then sign-in as another player before the job runs
    await q.idle();
    expect(seen).toEqual([]);
  });

  it('drops jobs queued before cancelAll, even if the same player signs in again', async () => {
    const q = createSaveQueue(() => 'a');
    const seen: string[] = [];
    q.enqueue('a', async () => void seen.push('old'));
    q.cancelAll();
    q.enqueue('a', async () => void seen.push('new'));
    await q.idle();
    expect(seen).toEqual(['new']);
  });

  it('turns live() false for the job in flight when cancelled or the player changes', async () => {
    let current: string | null = 'a';
    const q = createSaveQueue(() => current);
    const flags: boolean[] = [];
    let release!: () => void;
    q.enqueue('a', async (live) => {
      flags.push(live());
      await new Promise<void>((r) => (release = r));
      flags.push(live());
    });
    await Promise.resolve();
    q.cancelAll();
    release();
    await q.idle();
    expect(flags).toEqual([true, false]);

    current = 'b';
    const q2 = createSaveQueue(() => current);
    let live2 = true;
    q2.enqueue('b', async (live) => {
      current = null;
      live2 = live();
    });
    await q2.idle();
    expect(live2).toBe(false);
  });

  it('keeps going after a job throws', async () => {
    const q = createSaveQueue(() => 'a');
    const seen: number[] = [];
    q.enqueue('a', async () => {
      throw new Error('boom');
    });
    q.enqueue('a', async () => void seen.push(2));
    await q.idle();
    expect(seen).toEqual([2]);
  });
});
