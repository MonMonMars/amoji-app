/**
 * J-185 — after mic/location/voice, character selection; history follows the
 * character: same keeps, different starts fresh.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  clearHistory,
  loadHistory,
  loadHistoryCharacterId,
  restoreHistoryForCharacter,
  saveHistory,
} from '../lib/companion-store';
import { hrefAfterAudioGate } from '../lib/post-audio-gate';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

const mem = new Map<string, string>();
const ls = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => {
    mem.set(k, v);
  },
  removeItem: (k: string) => {
    mem.delete(k);
  },
  clear: () => mem.clear(),
  key: (i: number) => [...mem.keys()][i] ?? null,
  get length() {
    return mem.size;
  },
};

describe('J-185 post-permission navigation', () => {
  it('maps a chat destination to character selection', () => {
    expect(hrefAfterAudioGate('/chat')).toBe('/select');
    expect(hrefAfterAudioGate('/chat?from=gate')).toBe('/select');
    expect(hrefAfterAudioGate('/select')).toBe('/select');
    expect(hrefAfterAudioGate('/change')).toBe('/change');
    expect(hrefAfterAudioGate('/')).toBe('/');
  });

  it('in-place /chat gate continues to /select; /change stays /change', () => {
    const quick = read('components/QuickSetup.tsx');
    expect(quick).toContain("if (path === '/chat' || path.startsWith('/chat/')) return '/select'");
    expect(quick).toContain("if (!inPlace) return '/'");
    expect(quick).toContain("const path = pathname || '/select'");
  });

  it('the in-chat audio door leaves for /select and does not mount the room', () => {
    const guard = read('components/RequireChatAudio.tsx');
    expect(guard).toContain("nextHref=\"/select\"");
    expect(guard).toContain("router.replace('/select')");
    expect(guard).toContain('leavingForSelect');
    expect(read('app/gate/audio/page.tsx')).toContain('hrefAfterAudioGate');
    expect(read('components/PreChatAudioGate.tsx')).toContain('hrefAfterAudioGate(nextHref)');
  });
});

describe('J-185 history follows the character', () => {
  beforeEach(() => {
    mem.clear();
    (globalThis as { localStorage?: Storage }).localStorage = ls as unknown as Storage;
  });

  it('same character keeps the stored conversation', () => {
    saveHistory(
      [
        { role: 'user', content: '今日天氣點？' },
        { role: 'assistant', content: '今日九龍有陽光。' },
      ],
      'a01-shino',
    );
    const kept = restoreHistoryForCharacter('a01-shino');
    expect(kept.map((m) => m.content)).toEqual(['今日天氣點？', '今日九龍有陽光。']);
    expect(loadHistoryCharacterId()).toBe('a01-shino');
  });

  it('a different character starts a fresh history box', () => {
    saveHistory(
      [
        { role: 'user', content: 'hello' },
        { role: 'assistant', content: 'hi' },
      ],
      'a01-shino',
    );
    expect(restoreHistoryForCharacter('a10-other')).toEqual([]);
    expect(loadHistory()).toEqual([]);
    expect(loadHistoryCharacterId()).toBe('a10-other');
  });

  it('clearHistory still wipes the log and the character stamp', () => {
    saveHistory([{ role: 'user', content: 'keep?' }], 'a01-shino');
    clearHistory();
    expect(loadHistory()).toEqual([]);
    expect(loadHistoryCharacterId()).toBeNull();
  });
});
