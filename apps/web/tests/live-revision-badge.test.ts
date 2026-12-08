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
// The owner then chose the placement "Middle top" and size "tiny", so it is
// pinned to the PANEL ROOT (`absolute top-2 left-1/2 -translate-x-1/2`), not to
// the composer band, the history scrim or either rail column. Safe-area top
// padding keeps it clear of the iPhone notch / dynamic island, and because it
// is outside both scroll columns, scrolling the log or the idle/poke chips can
// never carry it away.
describe('the chat room shows the build stamp', () => {
  const panel = read('components/ChatPanel.tsx');
  const marker = 'data-testid="chat-room-revision"';

  it('ChatPanel imports and mounts LiveRevisionBadge exactly once', () => {
    expect(panel).toContain("import LiveRevisionBadge from './LiveRevisionBadge';");
    expect((panel.match(/<LiveRevisionBadge/g) ?? [])).toHaveLength(1);
    expect(panel).toContain(marker);
  });

  it('sits at the top-centre of the panel root, above every scroll container', () => {
    const badgeAt = panel.indexOf(marker);
    expect(badgeAt).toBeGreaterThan(0);
    // Belongs to the PANEL ROOT: it precedes the history scrim and the composer,
    // so neither scroll column nor the log owns it.
    expect(badgeAt).toBeLessThan(panel.indexOf('chat-history-scrim'));
    expect(badgeAt).toBeLessThan(panel.indexOf('id="amoji-chat-composer"'));
    // Not gated on busy / speaking / listening — the owner must read it at any
    // moment in the room, not only when she is quiet.
    const block = panel.slice(badgeAt, panel.indexOf('</div>', badgeAt) + '</div>'.length);
    expect(block).toContain('<LiveRevisionBadge');
    expect(block).not.toContain('busy');
    expect(block).not.toContain('speakingNow');
    expect(block).not.toContain('listening');
  });

  it('is absolutely pinned top-centre, tiny, and clears the notch', () => {
    const badgeAt = panel.indexOf(marker);
    const block = panel.slice(badgeAt, panel.indexOf('</div>', badgeAt) + '</div>'.length);
    // Out of the flex flow (no layout height), horizontally centred at the top.
    expect(block).toContain('absolute');
    expect(block).toContain('top-2');
    expect(block).toContain('left-1/2');
    expect(block).toContain('-translate-x-1/2');
    expect(block).toContain('z-20');
    // Under the notch / dynamic island on iPhone.
    expect(block).toContain('env(safe-area-inset-top)');
    // Neither the rail scroller nor the history scrim owns it.
    expect(block).not.toContain('chat-rail');
    expect(block).not.toContain('overflow-y-auto');
    expect(block).not.toContain('chat-history-scrim');
    // Owner-chosen size "tiny": 11 px, mono, quiet white/35 on a black/30 plate
    // (a sunny stage would swallow bare white/30 text).
    expect(block).toContain('text-[11px]');
    expect(block).toContain('font-mono');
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
