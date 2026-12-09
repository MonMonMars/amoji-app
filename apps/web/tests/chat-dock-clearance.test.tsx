/**
 * NOTHING IN THE BOTTOM DOCK SITS UNDER A RAIL (owner 2026-12-09, J-082).
 *
 * Owner: 「And all the buttons are over lapping each other.」 — on his iPhone the
 * chat room's controls could not be pressed reliably. Measured on this repo at
 * his exact viewport (428×781, DPR 3, iPhone UA) with `getBoundingClientRect`
 * and `document.elementFromPoint`:
 *
 *   dock band (panel root)   top 552   → 781 (229 px tall) at rest
 *                            top 408   → 781 (373 px) with the mic notice
 *   side rail band (shipped) top 72    → 645 (fixed 136 px bottom clearance)
 *
 * The dock is content-sized and grows UP, so those two bands overlapped by
 * 85 px at rest and 237 px while the mic notice was up. Seven controls were
 * hit-tested onto a rail chip: the music rail's ≡ trigger and chip 4, three
 * demo chips, and both music scroll arrows.
 *
 * The fix is one measured number. `ChatPanel` publishes
 * `--amoji-chat-clear-bottom` and every rail surface takes the larger of that
 * and the shipped 136 px constant. This file pins:
 *
 *   1. the arithmetic (`chatDockClearancePx`) — band always above the dock;
 *   2. a desktop dock that never reaches a rail column leaves PC untouched;
 *   3. the REAL rendered `bottom` of the rails, not a copy of it.
 *
 * On `main` before this change (1) cannot even be imported, the rendered
 * `bottom` is the plain `136px + env(…)` string, and there is no attention
 * slot — so every assertion below is red there.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import ChatRailDenseColumns from '../components/ChatRailDenseColumns';
import ChatIdlePokeRails from '../components/ChatIdlePokeRails';
import PosePicker from '../components/PosePicker';
import PokeVoicePicker from '../components/PokeVoicePicker';
import {
  CHAT_DOCK_CLEAR_VAR,
  CHAT_DOCK_GAP_PX,
  CHAT_RAIL_BAND_BOTTOM_CSS,
  CHAT_RAIL_BAND_BOTTOM_WITH_TRIGGER_CSS,
  CHAT_RAIL_HIT_CSS,
  CHAT_RAIL_METRICS,
  chatDockClearancePx,
  railHitPx,
} from '../lib/chat-rails-geometry';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');
const noop = () => undefined;

/** The owner's device (diagnostic log: 428 × 781, DPR 3, iPhone). */
const PHONE = { width: 428, height: 781 } as const;

/** Dock tops measured on this repo at 428×781 (see the header). */
const DOCK_TOP_REST = 552;
const DOCK_TOP_WITH_MIC_NOTICE = 408;

function clearance(dockTopPx: number, overrides: Partial<Parameters<typeof chatDockClearancePx>[0]> = {}) {
  return chatDockClearancePx({
    viewportWidth: PHONE.width,
    viewportHeight: PHONE.height,
    dockTopPx,
    dockLeftPx: 0,
    dockRightPx: PHONE.width,
    railHitPx: railHitPx(PHONE.width),
    ...overrides,
  });
}

describe('the rail band always ends above the content-sized dock', () => {
  it('the shipped fixed clearance alone overlapped the dock — the reported defect', () => {
    // Static geometry on `main`: the band ends at 781 - 136 = 645.
    const legacyBandBottom = PHONE.height - CHAT_RAIL_METRICS.bottomClearPx;
    expect(legacyBandBottom).toBe(645);
    // Both measured dock tops are BELOW that line, i.e. inside the band.
    expect(DOCK_TOP_REST).toBeLessThan(legacyBandBottom);
    expect(DOCK_TOP_WITH_MIC_NOTICE).toBeLessThan(legacyBandBottom);
  });

  it('at rest the measured clearance keeps the whole band above the dock', () => {
    const out = clearance(DOCK_TOP_REST);
    expect(out.overlapsDock).toBe(true);
    // 781 - 552 + 8 gap.
    expect(out.px).toBe(237);
    expect(PHONE.height - out.px).toBeLessThanOrEqual(DOCK_TOP_REST - CHAT_DOCK_GAP_PX + 0.001);
  });

  it('with the mic notice (the phone state in the report) the band still clears it', () => {
    const out = clearance(DOCK_TOP_WITH_MIC_NOTICE);
    expect(out.overlapsDock).toBe(true);
    expect(out.px).toBe(381);
    expect(PHONE.height - out.px).toBeLessThanOrEqual(
      DOCK_TOP_WITH_MIC_NOTICE - CHAT_DOCK_GAP_PX + 0.001,
    );
  });

  it('is never less than the shipped clearance, even for a short dock', () => {
    const out = clearance(PHONE.height - 100);
    expect(out.px).toBeGreaterThanOrEqual(CHAT_RAIL_METRICS.bottomClearPx);
  });

  it('a very tall dock still leaves one full tap target of rail visible', () => {
    const out = clearance(40);
    const hit = railHitPx(PHONE.width);
    expect(out.px).toBeLessThanOrEqual(
      PHONE.height - CHAT_RAIL_METRICS.topClearPx - hit,
    );
    // The band is still positive and can scroll.
    const bandHeight = PHONE.height - out.px - CHAT_RAIL_METRICS.topClearPx;
    expect(bandHeight).toBeGreaterThanOrEqual(hit);
  });

  it('a dock that only reaches the dense strip counts as an overlap', () => {
    // Left rail is 0–44; the dense strip is 48–88. A dock starting at 60 px
    // covers the strip even though it never touches the 44 px tap column.
    const out = clearance(DOCK_TOP_REST, { dockLeftPx: 60, dockRightPx: 300 });
    expect(out.overlapsDock).toBe(true);
  });

  it('the desktop dock leaves PC exactly as shipped', () => {
    // `max-w-2xl` (672 px) centred on 1440 px → 384…1056.
    const out = chatDockClearancePx({
      viewportWidth: 1440,
      viewportHeight: 900,
      dockTopPx: 671,
      dockLeftPx: 384,
      dockRightPx: 1056,
      railHitPx: railHitPx(1440),
    });
    expect(out.overlapsDock).toBe(false);
    expect(out.px).toBe(CHAT_RAIL_METRICS.bottomClearPx);
  });

  it('holds on the other phone shapes in the suite', () => {
    for (const [w, h, dockTop] of [
      [390, 844, 590],
      [375, 812, 560],
      [375, 667, 500],
      [320, 568, 430],
      [667, 375, 220],
    ] as const) {
      const out = chatDockClearancePx({
        viewportWidth: w,
        viewportHeight: h,
        dockTopPx: dockTop,
        dockLeftPx: 0,
        dockRightPx: w,
        railHitPx: railHitPx(w),
      });
      expect(out.overlapsDock, `${w}×${h}`).toBe(true);
      expect(h - out.px, `${w}×${h} band bottom`).toBeLessThanOrEqual(
        dockTop - CHAT_DOCK_GAP_PX + 0.001,
      );
      expect(h - out.px - CHAT_RAIL_METRICS.topClearPx, `${w}×${h} band height`)
        .toBeGreaterThan(0);
    }
  });
});

describe('every rail surface consumes the one published number', () => {
  it('the shared CSS is the shipped constant plus the measurement', () => {
    expect(CHAT_RAIL_BAND_BOTTOM_CSS).toContain(`${CHAT_RAIL_METRICS.bottomClearPx}px`);
    expect(CHAT_RAIL_BAND_BOTTOM_CSS).toContain(`var(${CHAT_DOCK_CLEAR_VAR}, 0px)`);
    expect(CHAT_RAIL_BAND_BOTTOM_CSS).toMatch(/^max\(/);
  });

  it('a column with a trigger reserves one tap target + gap for it', () => {
    // The trigger is anchored to the band bottom and is one tap target tall,
    // so it lands exactly where the column's last chip would be. The column
    // must stop that much higher; otherwise the trigger covers the chip.
    expect(CHAT_RAIL_BAND_BOTTOM_WITH_TRIGGER_CSS).toBe(
      `calc(${CHAT_RAIL_BAND_BOTTOM_CSS} + ${CHAT_RAIL_HIT_CSS} + ${CHAT_DOCK_GAP_PX}px)`,
    );
    expect(CHAT_RAIL_HIT_CSS).toContain(`${CHAT_RAIL_METRICS.hitMax}px`);
  });

  it('renders it into BOTH rail columns, each reserving its trigger slot', () => {
    const html = renderToStaticMarkup(
      <ChatIdlePokeRails
        lang="en"
        gender="female"
        pinnedClipId={null}
        onPick={noop}
        onAuto={noop}
        onPokeVoice={noop}
      />,
    );
    const tag = (id: string) => html.match(new RegExp(`<div[^>]*data-testid="${id}"[^>]*>`))?.[0] ?? '';
    const idle = tag('chat-rails-idle');
    const poke = tag('chat-rails-poke');
    for (const [name, column] of [['idle', idle], ['poke', poke]] as const) {
      expect(column, name).toContain(`var(${CHAT_DOCK_CLEAR_VAR}`);
      // bottom = calc(band + one tap target + gap) — the reserved trigger slot.
      expect(column, name).toMatch(/bottom:calc\(max\([^)]*\)[^;]*\+ clamp\([^)]*\) \+ 8px\)/);
    }
  });

  it('renders it into the dense strips and both picker triggers', () => {
    const dense = renderToStaticMarkup(
      <ChatRailDenseColumns
        lang="en"
        gender="female"
        selectedPose={null}
        onPickPose={noop}
      />,
    );
    const pose = renderToStaticMarkup(
      <PosePicker lang="en" selected={null} onPick={noop} onAuto={noop} />,
    );
    const voice = renderToStaticMarkup(
      <PokeVoicePicker lang="en" gender="female" />,
    );
    for (const [name, html] of [['dense', dense], ['pose', pose], ['voice', voice]] as const) {
      expect(html, name).toContain(`var(${CHAT_DOCK_CLEAR_VAR}`);
    }
  });

  it('no rail surface still hard-codes the old clearance string', () => {
    for (const file of [
      'components/ChatIdlePokeRails.tsx',
      'components/ChatRailDenseColumns.tsx',
      'components/PosePicker.tsx',
      'components/PokeVoicePicker.tsx',
    ]) {
      const src = read(file);
      expect(src, file).toContain('CHAT_RAIL_BAND_BOTTOM_CSS');
      expect(src, file).not.toContain(
        `bottom: \`calc(\${CHAT_RAIL_METRICS.bottomClearPx}px + env(safe-area-inset-bottom, 0px))\``,
      );
    }
  });
});

describe('the room measures its dock and publishes it', () => {
  it('ChatPanel observes its own rect and writes the custom property', () => {
    const src = read('components/ChatPanel.tsx');
    expect(src).toContain('data-testid="chat-dock"');
    expect(src).toContain('ref={dockRef}');
    expect(src).toContain('new ResizeObserver(publish)');
    expect(src).toContain('chatDockClearancePx(');
    expect(src).toContain('root.style.setProperty(CHAT_DOCK_CLEAR_VAR');
    // A stale value must not outlive the room.
    expect(src).toContain('root.style.removeProperty(CHAT_DOCK_CLEAR_VAR)');
  });
});

describe('one attention slot, in flow — never a fixed overlay', () => {
  it('the room renders the slot and the sound surface inside it', () => {
    const chat = read('components/ChatPanel.tsx');
    expect(chat).toContain('data-testid="chat-attention-slot"');
    expect(chat).toContain('<ChatSoundOffNoticeSlot />');
  });

  it('the sound notice is not positioned over the rails any more', () => {
    const audio = read('components/RequireChatAudio.tsx');
    expect(audio).not.toMatch(/className="fixed inset-x-3/);
    expect(audio).toContain('relative z-20 flex w-full');
    // The settled precedence decision is untouched.
    expect(audio).toContain('if (hidden || suppressed) return null;');
  });
});
