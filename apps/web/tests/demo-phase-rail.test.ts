import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOTDIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOTDIR, rel), 'utf8');
}

describe('DemoPhaseRail scroll (iPhone + drag)', () => {
  it('keeps the chevrons out of the chip lane (J-082)', () => {
    const src = read('components/DemoPhaseRail.tsx');
    // Measured at 428×781: the right chevron sat ON the last chip's centre, so
    // a chip tap became a nudge. The scroller now keeps a gutter on each side
    // that the 24 px (28 px at sm) arrows fill, and it no longer spans 100%.
    expect(src).toContain('mx-7');
    expect(src).toMatch(/arrow[\s\S]*h-6 w-6/);
    expect(src).toMatch(/arrow[\s\S]*sm:h-7 sm:w-7/);
    const scroller = src.match(/className="demo-phase-rail-scroll[^"]*"/)?.[0] ?? '';
    expect(scroller).not.toContain('w-full');
    // Arrows sit fully inside this 29 px row instead of crossing into the
    // music rail above (`top-[calc(50%-0.5rem)]` was 8 px outside it).
    const arrow = src.match(/const arrow =[\s\S]*?;\r?\n/)?.[0] ?? '';
    expect(arrow).toContain('top-1/2');
    expect(arrow).not.toContain('top-[calc(');
  });

  it('keeps overflow-x scroll, touch pan, and deferred pointer-drag wiring', () => {
    const src = read('components/DemoPhaseRail.tsx');
    expect(src).toContain('overflow-x-auto');
    expect(src).toContain('demo-phase-rail-scroll');
    expect(src).toContain('touch-action:pan-x');
    expect(src).toContain('-webkit-overflow-scrolling:touch');
    expect(src).toContain('onPointerDown');
    expect(src).toContain('onPointerMove');
    expect(src).toContain('scrollLeft');
    expect(src).toContain('skipClickRef');
    expect(src).toContain('data-testid="demo-phase-rail"');
    expect(src).toContain("aria-label={t(uiLang, 'scrollLeft')}");
    expect(src).toContain('shuffledDemoPhaseButtons');
    expect(src).toContain('orderSeed');
    // Tap jitter must not eat chip clicks — threshold ≥ 16px.
    expect(src).toMatch(/DRAG_CLICK_PX\s*=\s*(1[6-9]|[2-9]\d)/);
    expect(src).toContain('skipClickRef.current = drag.moved');
    // Capture only after a real drag — immediate rail capture kills chip clicks in Chrome.
    expect(src).toContain('setPointerCapture');
    expect(src).toMatch(/if \(!drag\.captured\)[\s\S]*setPointerCapture/);
    expect(src).toMatch(/onPointerDown[\s\S]*Do NOT capture yet/);
  });

  it('rotates prompts via demoPhasePrompt + per-chip tap count', () => {
    const src = read('components/DemoPhaseRail.tsx');
    expect(src).toContain('demoPhasePrompt');
    expect(src).toContain('tapCountRef');
  });

  it('ChatPanel wires DemoPhaseRail onPick into send() (hidden in Story Mode)', () => {
    const panel = read('components/ChatPanel.tsx');
    expect(panel).toContain('<DemoPhaseRail');
    expect(panel).toContain('orderSeed={demoPhaseOrderSeed}');
    expect(panel).toContain('newDemoPhaseOrderSeed');
    expect(panel).toContain('void send(prompt)');
    expect(panel).toContain('disabled={busy}');
    expect(panel).toMatch(/!loadStorySession\(\)[\s\S]*!musicPicks\?\.length[\s\S]*<DemoPhaseRail/);
  });

  it('time chip speaks world clock locally (not send / not live fetch)', () => {
    const panel = read('components/ChatPanel.tsx');
    expect(panel).toContain("id === 'time'");
    expect(panel).toContain('spokenWorldClock');
    expect(panel).toMatch(/if \(id === 'time'\)[\s\S]*sayLocal\(spoken\)/);
  });

  it('weather / news / aiNews chips fetch live facts before sayLocal (not send-only)', () => {
    const panel = read('components/ChatPanel.tsx');
    expect(panel).toContain("id === 'weather' || id === 'news' || id === 'aiNews'");
    expect(panel).toMatch(
      /if \(id === 'weather' \|\| id === 'news' \|\| id === 'aiNews'\)[\s\S]*clientLiveContext\(prompt, lang, undefined, \{ fromGesture: true \}\)[\s\S]*sayLocal\(spoken\)/,
    );
    expect(panel).toMatch(
      /if \(id === 'weather' \|\| id === 'news' \|\| id === 'aiNews'\)[\s\S]*return;/,
    );
  });
});
