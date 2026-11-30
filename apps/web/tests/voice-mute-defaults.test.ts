import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const web = join(__dirname, '..');

function swapLs(): () => void {
  const g = globalThis as { localStorage?: Storage; window?: Window & typeof globalThis };
  const prev = g.localStorage;
  const prevWin = g.window;
  const map = new Map<string, string>();
  const ls = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => map.clear(),
    key: () => null,
    length: 0,
  } as Storage;
  g.localStorage = ls;
  g.window = {
    localStorage: ls,
    dispatchEvent: () => true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  } as unknown as Window & typeof globalThis;
  return () => {
    g.localStorage = prev;
    if (prevWin === undefined) delete (g as { window?: unknown }).window;
    else g.window = prevWin;
  };
}

describe('voice + master mute defaults', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  // The first test in this file pays voice.ts's transform cost; a loaded
  // runner can spend several seconds there, so give it room.
  it('fresh storage: voice replies on, master not muted', async () => {
    const restore = swapLs();
    try {
      const voice = await import('../lib/voice');
      const master = await import('../lib/master-mute');
      expect(voice.voiceEnabled()).toBe(true);
      expect(master.isMasterMuted()).toBe(false);
    } finally {
      restore();
    }
  }, 30_000);

  it('one-click bootstrap unmutes stale voice + master flags', () => {
    const bootstrap = readFileSync(join(web, 'lib/one-click-setup.ts'), 'utf8');
    expect(bootstrap).toContain('primeChatStartGesture');
    const gesture = readFileSync(join(web, 'lib/chat-start-gesture.ts'), 'utf8');
    expect(gesture).toMatch(/if \(isMasterMuted\(\)\) setMasterMuted\(false\)/);
    expect(gesture).toMatch(/if \(!voiceEnabled\(\)\) setVoiceEnabled\(true\)/);
  });
});
