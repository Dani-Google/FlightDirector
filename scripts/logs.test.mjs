import { describe, expect, it } from 'vitest';
import { formatLine, matches, parseArgs, sinceMs } from './logs.mjs';

const line = (over = {}) => ({
  t: Date.UTC(2026, 11, 10, 9, 30, 15, 120),
  seq: 4,
  lvl: 'info',
  proc: 'daemon',
  c: 'flights',
  e: 'status',
  id: { flightId: 'f1', missionId: 'm1' },
  d: { from: 'working', to: 'done' },
  ...over,
});

describe('pnpm logs', () => {
  it('reads its filters from the command line', () => {
    expect(
      parseArgs([
        '--flight',
        'f1',
        '--c',
        'flights',
        '--since',
        '10m',
        '--run',
        'all',
        '--level',
        'debug',
      ]),
    ).toEqual({ flight: 'f1', c: 'flights', since: '10m', run: 'all', level: 'debug' });
    expect(parseArgs([])).toEqual({});
  });

  it('keeps the lines for a flight, a mission, any id, a component, and from a time', () => {
    expect(matches(line(), { flight: 'f1' })).toBe(true);
    expect(matches(line(), { flight: 'f2' })).toBe(false);
    expect(matches(line(), { mission: 'm1' })).toBe(true);
    expect(matches(line(), { id: 'm1' })).toBe(true);
    expect(matches(line(), { id: 'zz' })).toBe(false);
    expect(matches(line(), { c: 'flights' })).toBe(true);
    expect(matches(line(), { c: 'ws' })).toBe(false);
    expect(matches(line({ lvl: 'debug' }), { level: 'info' })).toBe(false);
    expect(matches(line({ lvl: 'info' }), { level: 'debug' })).toBe(true);
    const now = Date.UTC(2026, 11, 10, 9, 40);
    expect(matches(line(), { since: '5m' }, now)).toBe(false);
    expect(matches(line(), { since: '15m' }, now)).toBe(true);
  });

  it('reads a time as minutes or hours ago, or as a date', () => {
    const now = Date.UTC(2026, 11, 10, 12);
    expect(sinceMs('10m', now)).toBe(now - 10 * 60_000);
    expect(sinceMs('2h', now)).toBe(now - 2 * 3_600_000);
    expect(sinceMs('2026-12-10T09:00:00Z', now)).toBe(Date.UTC(2026, 11, 10, 9));
  });

  it('prints one line per event, a timeline', () => {
    expect(formatLine(line())).toBe(
      '09:30:15.120 info  daemon   flights status flightId=f1 missionId=m1 {"from":"working","to":"done"}',
    );
    expect(formatLine(line({ proc: 'renderer', at: 5, id: undefined, d: undefined }))).toBe(
      '09:30:15.120 info  renderer flights status',
    );
  });
});
