import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import LiveRevisionBadge from '../components/LiveRevisionBadge';
import { CHAT_RAIL_METRICS, chatRailLayout, rectsIntersect } from '../lib/chat-rails-geometry';
import { APP_REVISION } from '../lib/revision';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

describe('LiveRevisionBadge', () => {
  it('is used on splash, settings, and setup for stale deploy visibility', () => {
    const badge = read('components/LiveRevisionBadge.tsx');
    expect(badge).toContain('fetchLiveRevision');
    expect(badge).toContain('revisionStale');
    expect(read('app/page.tsx')).toContain('LiveRevisionBadge');
    expect(read('components/SettingsSheet.tsx')).toContain('LiveRevisionBadge');
    expect(read('components/QuickSetup.tsx')).toContain('LiveRevisionBadge');
  });

  it('renders the exact baked APP_REVISION in the tappable chip', () => {
    const html = renderToStaticMarkup(createElement(LiveRevisionBadge, { lang: 'en' }));
    // The whole point: the owner reads the build he is on, not a guess.
    expect(html).toContain(APP_REVISION);
    expect(html).toContain('data-testid="revision-chip"');
    // Tapping copies that same string (behaviour owned by the component).
    expect(read('components/LiveRevisionBadge.tsx')).toContain('copyBuildString');
  });
});

// ── Chat room placement (owner 2026-12-08 09:47) ────────────────────────────
//
//   "Please show the app version at chat room as well"
//
// The chip previously lived on the splash, Settings and setup only, so a user
// sitting in the room — where the owner actually is — could not read the build.
// It is now pinned to the composer band's bottom-right corner: `absolute`, so it
// adds no height to the band (the band must stay inside
// CHAT_RAIL_METRICS.bottomClearPx) and it is outside BOTH rail scroll columns,
// so scrolling the idle/poke chips can never carry it away.
describe('the chat room shows the build stamp', () => {
  const panel = read('components/ChatPanel.tsx');
  const marker = 'data-testid="chat-room-revision"';

  it('ChatPanel imports and mounts LiveRevisionBadge exactly once', () => {
    expect(panel).toContain("import LiveRevisionBadge from './LiveRevisionBadge';");
    expect((panel.match(/<LiveRevisionBadge/g) ?? [])).toHaveLength(1);
    expect(panel).toContain(marker);
  });

  it('sits in the composer band, below the input, out of every overlay gate', () => {
    const badgeAt = panel.indexOf(marker);
    expect(badgeAt).toBeGreaterThan(0);
    // Inside the composer band: after the composer input, before the band closes.
    expect(badgeAt).toBeGreaterThan(panel.indexOf('id="amoji-chat-composer"'));
    // Not gated on busy / speaking / listening — the owner must read it at any
    // moment in the room, not only when she is quiet.
    const block = panel.slice(badgeAt, badgeAt + 700);
    expect(block).toContain('<LiveRevisionBadge');
    expect(block).not.toContain('busy');
    expect(block).not.toContain('speakingNow');
    expect(block).not.toContain('listening');
  });

  it('is absolutely positioned so it can never join a rail scroll column', () => {
    const block = panel.slice(panel.indexOf(marker), panel.indexOf(marker) + 700);
    // Out of the flex flow (no layout height) and pinned bottom-right.
    expect(block).toContain('absolute');
    expect(block).toContain('bottom-0');
    expect(block).toContain('right-0');
    // Neither the rail scroller nor the history scrim owns it.
    expect(block).not.toContain('chat-rail');
    expect(block).not.toContain('overflow-y-auto');
    expect(block).not.toContain('chat-history-scrim');
    // A quiet, no-louder-than-the-gate treatment: the gate chip is 11px
    // white/35, this is 10px white/35 on the composer's own black/30 plate (a
    // sunny stage would swallow bare white/30 text).
    expect(block).toContain('text-[10px]');
    expect(block).toContain('bg-black/30');
    expect(block).toContain('text-white/35');
    // The chip must pass the UI language, so the copy affordance is localized.
    expect(block).toContain('lang={lang}');
  });

  it('keeps the composer band clear of the rail columns at every phone size', () => {
    // The band is the bottom `bottomClearPx` of the viewport; the rails stop
    // above it. A 16 px chip plus its 16 px breathing room must fit there.
    expect(CHAT_RAIL_METRICS.bottomClearPx).toBeGreaterThanOrEqual(16 + 16);
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [390, 844],
      [430, 932],
      [1440, 900],
    ] as const) {
      const layout = chatRailLayout({ width, height });
      const railBottom = layout.columnTop + layout.columnHeight;
      // Worst case for a bottom-right chip: a FULL-WIDTH strip in the composer
      // band. If that strip misses the rail columns, the corner chip does too.
      const bandStrip = {
        left: 0,
        top: railBottom + 1,
        width,
        height: Math.max(0, height - railBottom - 1),
      };
      expect(rectsIntersect(bandStrip, layout.leftHit), `${width}x${height} left rail`).toBe(false);
      expect(rectsIntersect(bandStrip, layout.rightHit), `${width}x${height} right rail`).toBe(false);
      // The rails' tap columns end at least `bottomClearPx` above the bottom, so
      // the band strip starts strictly below them — the chip cannot sit on a
      // chip the owner is scrolling.
      expect(bandStrip.top - 1).toBe(railBottom);
    }
  });
});
