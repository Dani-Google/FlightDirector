import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { onScreen, parseWindowState, readWindowState } from './window-state.js';

const primary = { x: 0, y: 0, width: 1920, height: 1040 };
const second = { x: 1920, y: 0, width: 2560, height: 1400 };

describe('onScreen', () => {
  it('keeps bounds that are on a current display, including a second monitor', () => {
    const b = { x: 2100, y: 50, width: 1600, height: 900 };
    expect(onScreen(b, [primary, second])).toEqual(b);
  });

  it('drops bounds left on a monitor that is gone, or barely on screen', () => {
    expect(onScreen({ x: 2100, y: 50, width: 1600, height: 900 }, [primary])).toBeUndefined();
    expect(onScreen({ x: 1850, y: 10, width: 800, height: 600 }, [primary])).toBeUndefined();
    expect(onScreen({ x: 10, y: 10, width: 50, height: 50 }, [primary])).toBeUndefined();
    expect(onScreen(undefined, [primary])).toBeUndefined();
  });
});

describe('parseWindowState', () => {
  it('keeps valid bounds and drops the rest', () => {
    const bounds = { x: 10, y: 20, width: 1200, height: 800 };
    expect(parseWindowState({ board: { bounds, maximized: true }, popout: bounds })).toEqual({
      board: { bounds, maximized: true },
      popout: bounds,
    });
    expect(parseWindowState({ board: { bounds: { x: 'a' } }, popout: null })).toEqual({});
    expect(parseWindowState('nope')).toEqual({});
  });
});

describe('readWindowState', () => {
  it('reads bounds from a file saved with a UTF-8 BOM', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'fd window '));
    const file = path.join(dir, 'window-state.json');
    const bounds = { x: 10, y: 20, width: 1200, height: 800 };
    writeFileSync(file, `\uFEFF${JSON.stringify({ board: { bounds, maximized: true } })}`);
    expect(readWindowState(file)).toEqual({ board: { bounds, maximized: true } });
    rmSync(dir, { recursive: true, force: true });
  });
});
