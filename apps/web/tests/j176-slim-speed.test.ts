/**
 * J-176 — slim stacked patches; poke immediate; stop few-second stage freeze.
 *
 * The 2026-12-19 WIP was cut at `.491`. Most of it already shipped later:
 *   · J-187 (`.502`): poke SFX in the chat-page tap turn, warmed overlay
 *     impact (not queued `new Audio`), memoized WebGL stage;
 *   · J-194 (`.511`): explicit iPhone fast-poke path (pre-decoded WebAudio,
 *     no whole-room poke rerender);
 *   · J-157 (`.474`): phone chat-room decor off (SceneFX/KenBurns/underwater);
 *   · J-228/J-231/J-234: stall/latency/mic/barge seams.
 * What remained genuinely unshipped and still valid is the decorative frame
 * pacing (orb + scene particles painted every display frame) and the status
 * plate timer not sharing the iPhone tick profile. This test pins those plus
 * the already-shipped immediacy seams they must not regress.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DECOR_FRAME_MS, decorFrameDue } from '../lib/decor-frame-pace';
import { deviceProfileFrom } from '../lib/render-budget';
import { iphoneStatusTickMs } from '../lib/iphone-poke-speed';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

const iPhone = deviceProfileFrom({
  devicePixelRatio: 3,
  coarsePointer: true,
  maxTouchPoints: 5,
  screenWidth: 390,
  screenHeight: 844,
});

const pc = deviceProfileFrom({
  devicePixelRatio: 2,
  coarsePointer: false,
  maxTouchPoints: 0,
  screenWidth: 1512,
  screenHeight: 982,
});

describe('J-176 decorative canvases paint near 30 fps', () => {
  it('paces frames at ~32 ms and never starves the first/still frame', () => {
    expect(DECOR_FRAME_MS).toBeGreaterThanOrEqual(32);
    expect(DECOR_FRAME_MS).toBeLessThanOrEqual(34);
    expect(decorFrameDue(1000, 1000)).toBe(false);
    expect(decorFrameDue(1016, 1000)).toBe(false);
    expect(decorFrameDue(1031, 1000)).toBe(false);
    expect(decorFrameDue(1032, 1000)).toBe(true);
    expect(decorFrameDue(1033, 1000)).toBe(true);
    expect(decorFrameDue(Number.NaN, 1000)).toBe(true);
  });

  it('EmotionOrb and SceneFX both use the shared frame gate', () => {
    const orb = read('components/EmotionOrb.tsx');
    expect(orb).toContain('DECOR_FRAME_MS');
    expect(orb).toContain('decorFrameDue(now, last)');
    // Still keeps the J-187 single still frame on iPhone.
    expect(orb).toContain('orbStillFrame');
    const fx = read('components/SceneFX.tsx');
    expect(fx).toContain('DECOR_FRAME_MS');
    expect(fx).toContain('decorFrameDue(now, last)');
    // Hidden-tab disarm stays (J-157).
    expect(fx).toContain('cancelAnimationFrame');
    expect(fx).toMatch(/document\.hidden/);
  });
});

describe('J-176 status plate shares the iPhone tick profile', () => {
  it('uses 1 s on iPhone and keeps 250 ms on PC', () => {
    const plate = read('components/StatusPlate.tsx');
    expect(plate).toContain('iphoneStatusTickMs');
    expect(plate).toContain('isAppleTouchDevice');
    expect(plate).not.toContain('setMood(dominantMood(getLatestFrame())), 250');
    expect(iphoneStatusTickMs(iPhone, { appleTouch: true })).toBe(1000);
    expect(iphoneStatusTickMs(pc, { appleTouch: false })).toBe(250);
  });
});

describe('J-176 already-shipped immediacy seams stay intact', () => {
  it('poke SFX still fires in the chat-page tap, not after ChatPanel render', () => {
    const page = read('app/chat/page.tsx');
    expect(page).toContain('playPokeBurst(');
    expect(page).toContain('shouldSpeakPokeResponse');
    const panel = read('components/ChatPanel.tsx');
    const pokeBlock = panel.slice(
      panel.indexOf('const lastPokeRef = useRef(pokeCount)'),
      panel.indexOf('const lastHandRef = useRef(handHoldCount)'),
    );
    expect(pokeBlock).not.toContain('playPokeBurst');
  });

  it('idle poke impact still uses the warmed overlay, not the speech queue', () => {
    const voice = read('lib/voice.ts');
    const burst = voice.slice(
      voice.indexOf('export function playPokeBurst'),
      voice.indexOf('export function playLaughBurst'),
    );
    expect(burst).toContain('playPokeSfxPriority');
    expect(burst).not.toContain('enqueueSpeechJob');
  });

  it('stage is still memoized so status/poke bookkeeping does not reconcile WebGL', () => {
    expect(read('components/CompanionCanvas.tsx')).toContain('export default memo(CompanionCanvas)');
  });
});
