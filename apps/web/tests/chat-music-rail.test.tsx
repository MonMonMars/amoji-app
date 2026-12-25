// Owner 2026-12-07: numbered music rail in the chat room.
//
// Contract under test:
//   1. one chip per catalogue row, visible number, contiguous;
//   2. every a11y label carries that number and the row's real title;
//   3. the ≡ panel lists every row exactly once, grouped by activity;
//   4. a vertical mouse wheel scrolls the horizontal strip;
//   5. the rail is actually mounted inside ChatPanel, always (not behind a
//      "select" prompt).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ChatMusicRail, { railScrollLeft } from '../components/ChatMusicRail';
import { musicRailEntries } from '../lib/music-rail-catalog';
import { railDanceAria } from '../lib/music-rail-text';
import { t } from '../lib/prefs';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');
const markup = (open = false) => renderToStaticMarkup(
  <ChatMusicRail lang="yue" onPick={() => {}} defaultOpen={open} />,
);

describe('ChatMusicRail — numbered chips', () => {
  const entries = musicRailEntries();
  const html = markup(false);

  it('renders one chip per catalogue row with a visible number', () => {
    const chips = html.match(/data-music-rail-chip="\d+"/g) ?? [];
    expect(chips).toHaveLength(entries.length);
    expect(html).toContain(`data-music-rail-count="${entries.length}"`);
    for (const entry of entries) {
      expect(html).toContain(`data-music-rail-chip="${entry.n}"`);
      expect(html).toContain(`data-music-rail-chip-number="${entry.n}"`);
      expect(html).toContain(`data-testid="music-rail-chip-${entry.n}"`);
    }
  });

  it('numbers are contiguous 1..N and match the catalogue', () => {
    const nums = [...html.matchAll(/data-music-rail-chip="(\d+)"/g)].map((m) => Number(m[1]));
    expect(nums).toEqual(entries.map((_, i) => i + 1));
    expect(nums).toEqual(entries.map((e) => e.n));
  });

  it('every chip accessible name includes its number, real title, and why it is silent', () => {
    // Owner 2026-12-08: a tap that makes no sound must SAY why. A dance chip
    // therefore appends "dance only, no music". Listen rows now play their own
    // Mixkit track again (new CDN path), so they carry no substitution suffix.
    const labelOf = (n: number): string => {
      const at = html.indexOf(`data-testid="music-rail-chip-${n}"`);
      const tag = html.slice(html.lastIndexOf('<button', at), html.indexOf('>', at));
      const m = /aria-label="([^"]*)"/.exec(tag);
      return m?.[1] ?? '';
    };
    const unescape = (s: string) => s
      .replace(/&amp;/g, '&')
      .replace(/&#x27;/g, "'")
      .replace(/&quot;/g, '"');
    for (const entry of entries) {
      const base = t('yue', 'musicRailAria', { n: String(entry.n), title: entry.title });
      const label = unescape(labelOf(entry.n));
      expect(label, `chip ${entry.n}`).toContain(base);
      if (entry.kind === 'dance') {
        expect(label, `chip ${entry.n} hides that a dance has no music`).toContain(railDanceAria('yue'));
      }
      if (entry.kind === 'listen') {
        expect(label, `chip ${entry.n} still carries the dead-provider note`).toBe(base);
      }
    }
    expect(html).toContain('歌曲 1：');
    expect(html).toContain('歌曲 18：');
  });

  it('a vertical mouse wheel scrolls the horizontal strip', () => {
    expect(railScrollLeft(0, 0, 120)).toBe(120);
    expect(railScrollLeft(120, 0, -40)).toBe(80);
    expect(railScrollLeft(0, 0, -40)).toBe(0);
    // Trackpad horizontal movement is used as-is.
    expect(railScrollLeft(0, 55, 10)).toBe(55);
    expect(read('components/ChatMusicRail.tsx')).toContain('railScrollLeft(el.scrollLeft, e.deltaX, e.deltaY)');
  });
});

describe('ChatMusicRail — picker panel', () => {
  const entries = musicRailEntries();
  const html = markup(true);

  it('lists every catalogue row exactly once', () => {
    const options = [...html.matchAll(/data-music-rail-option="(\d+)"/g)].map((m) => Number(m[1]));
    expect(options).toHaveLength(entries.length);
    expect(new Set(options).size).toBe(entries.length);
    expect(options.sort((a, b) => a - b)).toEqual(entries.map((e) => e.n));
  });

  it('groups sing / listen / dance and shows every title', () => {
    for (const kind of ['sing', 'listen', 'dance'] as const) {
      expect(html).toContain(`data-music-rail-group="${kind}"`);
    }
    for (const entry of entries) {
      // Titles with an apostrophe are HTML-escaped by React.
      const escaped = entry.title.replace(/&/g, '&amp;').replace(/'/g, '&#x27;');
      expect(html).toContain(escaped);
    }
  });

  it('never pre-deletes a row — the catalogue size is the chip count', () => {
    expect(entries.length).toBeGreaterThanOrEqual(18);
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
  });
});

describe('ChatPanel mounts the numbered rail in the room', () => {
  it('renders ChatMusicRail unconditionally above the composer', () => {
    const panel = read('components/ChatPanel.tsx');
    expect(panel).toContain("import ChatMusicRail from './ChatMusicRail'");
    expect(panel).toContain('<ChatMusicRail');
    expect(panel).toContain('onPick={playMusicRailEntry}');
    expect(panel).toContain('activeId={activeMusicRailId}');
    // It is not gated behind the transient "choose a song" picker.
    const mount = panel.slice(panel.indexOf('<ChatMusicRail'), panel.indexOf('/>', panel.indexOf('<ChatMusicRail')));
    expect(mount).not.toContain('musicPicks');
  });

  it('dance rows trigger motion without restarting a playing bed', () => {
    const panel = read('components/ChatPanel.tsx');
    const block = panel.slice(
      panel.indexOf('const performDanceMove'),
      panel.indexOf('const playMusicRailEntry'),
    );
    expect(block).toContain("musicMotionClipIds('dance'");
    expect(block).toContain("triggerMove('dance')");
    expect(block).toContain("sayLocal(danceIntroLine(lang)");
    expect(block).not.toContain('endPerformanceMusic()');
  });
});
