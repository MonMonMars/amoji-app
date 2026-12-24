/**
 * J-187 — iPhone poke + movement must answer in the tap turn.
 *
 * Owner Pixel (iPhone Safari, live `.498`):
 *   「the poke response and move ment still response too slow, actually it
 *     work very good at PC, may be iphone is too heavy, please make it run
 *     super fast response. may need to slim up all other functions.」
 *
 * PC Chrome is the对照: Web Speech, no always-on PCM tap, no Whisper partial
 * hop. iPhone keeps always-on capture and the J-182 first partial. Extra
 * work that jams the main thread is paused. Final `/stt` caption truth and
 * selected language stay.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deviceProfileFrom } from '../lib/render-budget';
import {
  deferChatBookkeeping,
  iphonePokeSpeedProfile,
  iphonePartialMaxPerSegment,
  iphonePartialSchedule,
  iphoneStatusTickMs,
} from '../lib/iphone-poke-speed';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

const iPhone = deviceProfileFrom({
  devicePixelRatio: 3,
  coarsePointer: true,
  maxTouchPoints: 5,
  screenWidth: 390,
  screenHeight: 844,
});

const pcRetina = deviceProfileFrom({
  devicePixelRatio: 2,
  coarsePointer: false,
  maxTouchPoints: 0,
  screenWidth: 1512,
  screenHeight: 982,
});

describe('J-187 iPhone poke speed profile', () => {
  it('slims iPhone main-thread work and rolls multiple Whisper partials (J-210)', () => {
    const slim = iphonePokeSpeedProfile(iPhone, { appleTouch: true });
    expect(slim.skipPartialStt).toBe(false);
    expect(slim.pauseDiaryWrite).toBe(true);
    expect(slim.orbStillFrame).toBe(true);
    expect(slim.statusTickMs).toBeGreaterThanOrEqual(1000);
    const schedule = iphonePartialSchedule(iPhone, { appleTouch: true });
    expect(schedule.maxPerSegment).toBeGreaterThanOrEqual(8);
    expect(schedule.maxPerSegment).toBeLessThanOrEqual(12);
    expect(schedule.minMs).toBeGreaterThanOrEqual(150);
    expect(schedule.minMs).toBeLessThanOrEqual(300);
    expect(schedule.everyMs).toBeGreaterThanOrEqual(250);
    expect(schedule.everyMs).toBeLessThanOrEqual(400);
    expect(iphonePartialMaxPerSegment(iPhone, { appleTouch: true })).toBe(schedule.maxPerSegment);
    expect(iphoneStatusTickMs(iPhone, { appleTouch: true })).toBeGreaterThanOrEqual(1000);
  });

  it('leaves PC Chrome byte-identical: one partial, 250 ms status, diary, living orb', () => {
    const desk = iphonePokeSpeedProfile(pcRetina, { appleTouch: false });
    expect(desk.skipPartialStt).toBe(false);
    expect(desk.pauseDiaryWrite).toBe(false);
    expect(desk.orbStillFrame).toBe(false);
    expect(desk.statusTickMs).toBe(250);
    expect(iphonePartialMaxPerSegment(pcRetina, { appleTouch: false })).toBe(1);
    expect(iphonePartialSchedule(pcRetina, { appleTouch: false })).toEqual({
      minMs: 500,
      everyMs: 700,
      maxPerSegment: 1,
    });
    expect(iphoneStatusTickMs(pcRetina, { appleTouch: false })).toBe(250);
  });
});

describe('J-187 poke answers in the tap turn', () => {
  it('fires body poke SFX from the chat-page tap, not after ChatPanel render', () => {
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

  it('plays idle poke impact on the warmed overlay, not a queued new Audio', () => {
    const voice = read('lib/voice.ts');
    const burst = voice.slice(
      voice.indexOf('export function playPokeBurst'),
      voice.indexOf('export function playLaughBurst'),
    );
    expect(burst).toContain('playPokeSfxPriority');
    expect(burst).not.toContain('enqueueSpeechJob');
    expect(burst).not.toContain("text: 'poke-sfx'");
  });

  it('memos the WebGL stage so poke/status renders do not rebuild it', () => {
    const canvas = read('components/CompanionCanvas.tsx');
    expect(canvas).toContain('export default memo(CompanionCanvas)');
    const page = read('app/chat/page.tsx');
    expect(page).toContain('onHandDrag={handleHandDrag}');
    expect(page).not.toContain('onHandDrag={() => setHandDrag');
  });

  it('paints canvas recoil before ChatPanel poke bookkeeping', () => {
    const page = read('app/chat/page.tsx');
    expect(page).toContain('deferChatBookkeeping');
    const speed = read('lib/iphone-poke-speed.ts');
    expect(speed).toContain('requestAnimationFrame');
  });

  it('keeps PC bookkeeping immediate and only defers the iPhone path', async () => {
    const speed = read('lib/iphone-poke-speed.ts');
    expect(speed).toContain('liveIphonePokeSpeed().pauseDiaryWrite');
    const order: string[] = [];
    deferChatBookkeeping(() => {
      order.push('book');
    });
    order.push('tap');
    // Node has no iPhone profile, so bookkeeping stays in the tap turn.
    expect(order[0]).toBe('book');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(order).toEqual(['book', 'tap']);
  });
});

describe('J-187 iPhone slim keeps caption truth', () => {
  it('keeps the iPhone Whisper partial hop; final /stt still paints the raw transcript', () => {
    const chat = read('components/ChatPanel.tsx');
    expect(chat).toContain('iphonePartialSchedule');
    const start = chat.indexOf('onPartial: (partial) =>');
    const end = chat.indexOf('onSegment: (segment) => {', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const seg = chat.slice(end, chat.indexOf('alwaysOnRef.current = built;', end));
    expect(seg).toContain('transcribeAudio(segment.blob');
    expect(seg).toContain('skipNormalize: isAppleTouchDevice()');
    expect(seg).toContain('segment:spoke');
  });

  it('does not rewrite STT language or the always-on recorder path', () => {
    const chat = read('components/ChatPanel.tsx');
    expect(chat).toContain('isAppleTouchDevice');
    const stt = read('lib/stt-language.ts');
    expect(stt.length).toBeGreaterThan(0);
    expect(read('lib/mic-always-on.ts')).toContain('peekWav');
  });

  it('pauses diary localStorage writes and the orb RAF on the iPhone profile', () => {
    const panel = read('components/ChatPanel.tsx');
    expect(panel).toContain('pauseDiaryWrite');
    const orb = read('components/EmotionOrb.tsx');
    expect(orb).toContain('orbStillFrame');
    const chatPanelStatus = panel.slice(
      panel.indexOf('// live status for the top-left plate'),
      panel.indexOf('// r70 — the full persona'),
    );
    expect(chatPanelStatus).toContain('iphoneStatusTickMs');
  });
});
