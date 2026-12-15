import { describe, expect, it } from 'vitest';
import { deviceProfileFrom } from '../lib/render-budget';
import {
  chatRoomDecor,
  isChatRoomSlim,
  readChatRoomDecor,
} from '../lib/chat-room-slim';

const iPhone = deviceProfileFrom({
  devicePixelRatio: 3,
  coarsePointer: true,
  maxTouchPoints: 5,
  screenWidth: 390,
  screenHeight: 844,
});

const iPad = deviceProfileFrom({
  devicePixelRatio: 2,
  coarsePointer: true,
  maxTouchPoints: 5,
  screenWidth: 1024,
  screenHeight: 1366,
});

const pcRetina = deviceProfileFrom({
  devicePixelRatio: 2,
  coarsePointer: false,
  maxTouchPoints: 0,
  screenWidth: 1512,
  screenHeight: 982,
});

const pcTouchLaptop = deviceProfileFrom({
  devicePixelRatio: 2,
  coarsePointer: false,
  maxTouchPoints: 10,
  screenWidth: 1440,
  screenHeight: 960,
});

describe('isChatRoomSlim', () => {
  it('slims a real iPhone and iPad', () => {
    expect(isChatRoomSlim(iPhone)).toBe(true);
    expect(isChatRoomSlim(iPad)).toBe(true);
  });

  it('never slims a mouse-driven PC (including touchscreen laptops)', () => {
    expect(isChatRoomSlim(pcRetina)).toBe(false);
    expect(isChatRoomSlim(pcTouchLaptop)).toBe(false);
  });

  it('slims reduced-motion even on desktop', () => {
    expect(isChatRoomSlim(pcRetina, { reducedMotion: true })).toBe(true);
  });
});

describe('chatRoomDecor', () => {
  it('turns off sakura FX, Ken Burns, and underwater motion on iPhone', () => {
    expect(chatRoomDecor(iPhone)).toEqual({
      sceneFx: false,
      kenBurns: false,
      underwaterAnimate: false,
    });
  });

  it('keeps every decorative layer on desktop', () => {
    expect(chatRoomDecor(pcRetina)).toEqual({
      sceneFx: true,
      kenBurns: true,
      underwaterAnimate: true,
    });
  });

  it('strips decor for prefers-reduced-motion on desktop', () => {
    expect(chatRoomDecor(pcRetina, { reducedMotion: true })).toEqual({
      sceneFx: false,
      kenBurns: false,
      underwaterAnimate: false,
    });
  });
});

describe('readChatRoomDecor', () => {
  it('SSR / no-window profile keeps desktop decor (phone path needs a real profile)', () => {
    expect(readChatRoomDecor(undefined)).toEqual({
      sceneFx: true,
      kenBurns: true,
      underwaterAnimate: true,
    });
  });
});

describe('wiring guards', () => {
  it('SceneBackdrop refuses SceneFX and Ken Burns when slim', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const src = readFileSync(
      join(__dirname, '../components/SceneBackdrop.tsx'),
      'utf8',
    );
    expect(src).toContain('chatRoomDecor');
    expect(src).toContain('readDeviceProfile');
    expect(src).toContain('decor?.kenBurns');
    expect(src).toContain('decor?.sceneFx');
    // Must not mount SceneFX before the slim read settles on phone.
    expect(src).toMatch(/fx && <SceneFX/);
  });

  it('SceneFX cancels its rAF while the tab is hidden', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const src = readFileSync(
      join(__dirname, '../components/SceneFX.tsx'),
      'utf8',
    );
    expect(src).toContain('visibilitychange');
    expect(src).toContain('cancelAnimationFrame');
    expect(src).toMatch(/document\.hidden/);
  });

  it('underwaterRunMode freezes motion when slim', async () => {
    const { underwaterRunMode } = await import('../lib/underwater');
    expect(
      underwaterRunMode({
        active: true,
        hidden: false,
        reducedMotion: false,
        slim: true,
      }),
    ).toBe('still');
    expect(
      underwaterRunMode({
        active: true,
        hidden: false,
        reducedMotion: false,
        slim: false,
      }),
    ).toBe('animate');
  });
});
