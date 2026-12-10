import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MainTrace } from './main-trace.js';

let sent: unknown[][];
beforeEach(() => {
  vi.useFakeTimers();
  sent = [];
});
afterEach(() => vi.useRealTimers());

describe("Electron main's trace events", () => {
  it('go to the daemon in one batch every two seconds, marked as main', async () => {
    const t = new MainTrace(async (events) => void sent.push(events));
    t.event('daemon', 'ready', {}, { port: 1 });
    t.event('ipc', 'fd:quit', {}, { allowed: true });
    expect(sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(sent).toEqual([
      [
        expect.objectContaining({ proc: 'main', c: 'daemon', e: 'ready', d: { port: 1 } }),
        expect.objectContaining({ proc: 'main', c: 'ipc', e: 'fd:quit' }),
      ],
    ]);
  });

  it('keeps at most 2000 waiting, dropping the oldest, and never throws when the daemon is gone', async () => {
    const t = new MainTrace(async (events) => {
      sent.push(events);
      throw new Error('ECONNREFUSED');
    });
    for (let i = 0; i < 2100; i++) t.event('x', `e${i}`);
    await t.flush();
    const all = sent.flat() as { e: string }[];
    expect(all).toHaveLength(2000);
    expect(all[0]?.e).toBe('e100');
  });
});
