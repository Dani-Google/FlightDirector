// @vitest-environment jsdom
import type { Settings } from '@fd/shared';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { LoggingSettings } from './LoggingSettings';
import { render } from './testDom';

function show(settings: Settings) {
  const save = vi.fn(async (_next: Settings) => {});
  const view = render(<LoggingSettings settings={settings} onSaveSettings={save} />);
  const level = view.host.querySelector('select') as HTMLSelectElement;
  const content = view.host.querySelector('input[type=checkbox]') as HTMLInputElement | null;
  return { ...view, save, level, content };
}

describe('Settings, Logs: detailed logging', () => {
  it('is off, and turning it on saves the level', async () => {
    const { level, content, save } = show({ toastOnDone: true });
    expect(level.value).toBe('off');
    expect(content).toBeNull();
    await act(async () => {
      level.value = 'debug';
      level.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(save).toHaveBeenCalledWith({ toastOnDone: true, logging: { level: 'debug' } });
  });

  it('offers Include content once it is on, and turning it off drops the setting', async () => {
    const { level, content, save, host } = show({ logging: { level: 'trace' } });
    expect(host.textContent).toMatch(/what you type/i);
    await act(async () => {
      (content as HTMLInputElement).click();
    });
    expect(save).toHaveBeenLastCalledWith({ logging: { level: 'trace', content: true } });
    await act(async () => {
      level.value = 'off';
      level.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(save).toHaveBeenLastCalledWith({});
  });

  it("is the user's alone: window control refuses it", () => {
    const { host } = show({});
    expect(host.querySelector('[data-assistant-protected]')).not.toBeNull();
    for (const el of host.querySelectorAll('select, input')) {
      expect(el.closest('[data-assistant-protected]')).not.toBeNull();
    }
  });
});
