/**
 * J-126 — the mouth is gated on REAL playback.
 *
 * Owner, 2026-12-13, verbatim:
 *   「the mouth move should sync with the caption and voice talking. never mouth
 *     open if no voice talking. can mouth open for poke voice.」
 *
 * The failure this pins: `notifySpeaking()` is called when the REPLY TEXT
 * arrives (ChatPanel), while the audio may still be downloading, may fail, or
 * may be queued behind another line. The old `sampleSpeech()` treated that text
 * clock as "speaking", so the jaw flapped with no sound and parked half-open
 * whenever the stop path did not run. The gate is now the speech pipeline's own
 * audio-start / audio-end callbacks (the same ones the caption is painted
 * from), so "the mouth moves" and "you can hear her" are the same fact.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as speech from '../lib/speech';
import { clearSpeechLevel } from '../lib/speech';
import { clearSpeechCaption, dispatchSpeechCaption } from '../lib/speech-caption';

const LINE = '哈哈，你戳到我的頭，仲想玩嗎？';

/**
 * The gate lives in module scope, so every case starts from the documented
 * "everything stopped" state — exactly what `stopSpeaking()` leaves behind —
 * instead of a slow `vi.resetModules()` + re-import under parallel load.
 */
function resetMouth(): void {
  speech.endLipSync(0);
  speech.setMouthSuppressed(false);
  clearSpeechLevel();
}

/** Minimal media element double: only the events `followAudioElement` binds. */
function clock() {
  const listeners = new Map<string, Array<() => void>>();
  return {
    duration: 4.2,
    currentTime: 0,
    addEventListener(type: string, fn: () => void) {
      const list = listeners.get(type) ?? [];
      list.push(fn);
      listeners.set(type, list);
    },
    fire(type: string) {
      for (const fn of listeners.get(type) ?? []) fn();
    },
  };
}

describe('J-126 · no audio, no mouth', () => {
  const s = speech;
  beforeEach(() => { resetMouth(); });

  it('is exactly closed at rest — nothing ever opens it', () => {
    expect(s.isMouthAudible()).toBe(false);
    for (const t of [0, 1_000, 60_000]) expect(s.sampleSpeech(t)).toBeNull();
  });

  it('text arriving is not sound: a reply whose voice never loads stays shut', () => {
    const t0 = 2_000_000;
    // This is what ChatPanel does the instant a reply exists — before any audio.
    s.notifySpeaking(LINE, t0);
    for (let i = 0; i < 40; i += 1) {
      expect(s.sampleSpeech(t0 + i * 100)).toBeNull();
    }
  });

  it('a queued line cannot inherit the previous line\'s mouth', () => {
    const t0 = 3_000_000;
    const id = s.noteSpeechStarted('first line', t0);
    expect(s.sampleSpeech(t0 + 100)).not.toBeNull();
    s.finishLipSync(id, t0 + 200, 0);
    // The next sentence's TEXT is already known and queued.
    s.notifySpeaking('second line is waiting in the queue', t0 + 210);
    expect(s.sampleSpeech(t0 + 400)).toBeNull();
  });
});

describe('J-126 · sound opens it, silence closes it hard', () => {
  const s = speech;
  beforeEach(() => { resetMouth(); });

  it('moves while audio plays (non-zero and changing)', () => {
    const t0 = 4_000_000;
    s.noteSpeechStarted(LINE, t0);
    const seen: number[] = [];
    for (let i = 1; i <= 12; i += 1) {
      const sp = s.sampleSpeech(t0 + i * 90);
      expect(sp).not.toBeNull();
      expect(sp!.mouth).toBeGreaterThan(0);
      expect(sp!.mouth).toBeLessThanOrEqual(1);
      seen.push(sp!.mouth);
    }
    expect(new Set(seen.map((m) => m.toFixed(3))).size).toBeGreaterThan(3);
  });

  it('returns to exactly closed on end — 25 reply cycles, no drift', () => {
    let t = 5_000_000;
    for (let cycle = 0; cycle < 25; cycle += 1) {
      const id = s.noteSpeechStarted(LINE, t);
      const mid = s.sampleSpeech(t + 600);
      expect(mid).not.toBeNull();
      expect(mid!.mouth).toBeGreaterThan(0);
      // Whatever the tail, the mouth is a hard rest the frame the audio ends.
      s.finishLipSync(id, t + 700);
      expect(s.sampleSpeech(t + 700)).toBeNull();
      expect(s.sampleSpeech(t + 705)).toBeNull();
      // No speaker here either — the next line must re-open on its own start.
      t += 5_000;
    }
  });

  it('a pause closes it and the next play re-opens the same line', () => {
    const t0 = 6_000_000;
    const el = clock();
    s.noteSpeechStarted('a line that gets paused by the tab', t0);
    s.followAudioElement(el, true);
    el.fire('play');
    expect(s.sampleSpeech(t0 + 120)).not.toBeNull();
    el.fire('pause');
    expect(s.sampleSpeech(t0 + 130)).toBeNull();
    // Coming back restores the SAME line — no new sentence needed.
    el.fire('play');
    expect(s.sampleSpeech(t0 + 140)).not.toBeNull();
  });

  it('a failed element load closes it (audio error is silence)', () => {
    const t0 = 7_000_000;
    const el = clock();
    s.noteSpeechStarted('a line whose file 404s', t0);
    s.followAudioElement(el, true);
    expect(s.sampleSpeech(t0 + 100)).not.toBeNull();
    el.fire('error');
    expect(s.sampleSpeech(t0 + 110)).toBeNull();
  });

  it('a hidden tab cannot move her mouth', () => {
    const t0 = 8_000_000;
    s.noteSpeechStarted(LINE, t0);
    expect(s.sampleSpeech(t0 + 100)).not.toBeNull();
    s.setMouthSuppressed(true);
    expect(s.sampleSpeech(t0 + 110)).toBeNull();
    s.setMouthSuppressed(false);
    expect(s.sampleSpeech(t0 + 120)).not.toBeNull();
  });

  it('the song-stop path silences it for good', () => {
    const t0 = 9_000_000;
    s.feedSpeechLevel(0.6, 'aa', 140, t0);
    expect(s.sampleSpeech(t0 + 10)?.mouth).toBeCloseTo(0.6, 5);
    s.silenceMouth();
    expect(s.sampleSpeech(t0 + 20)).toBeNull();
    // The text clock is NOT allowed to pick the jaw back up after the audio.
    s.notifySpeaking(LINE, t0);
    expect(s.sampleSpeech(t0 + 30)).toBeNull();
  });

  it('a character switch / abort mid-sentence leaves it closed', () => {
    const t0 = 10_000_000;
    s.noteSpeechStarted(LINE, t0);
    expect(s.sampleSpeech(t0 + 300)).not.toBeNull();
    s.endLipSync(t0 + 400); // stopSpeaking() → endLipSync() on switch/abort
    expect(s.sampleSpeech(t0 + 400)).toBeNull();
    expect(s.sampleSpeech(t0 + 4_000)).toBeNull();
  });
});

describe('J-126 · poke voice is audio (and only when it sounds)', () => {
  const s = speech;
  beforeEach(() => { resetMouth(); });

  it('a poke clip that plays opens the mouth and closes it on its end', async () => {
    const t0 = 11_000_000;
    const el = clock();
    // play-voice-clip.ts arms the gate inside the overlay's own `play` — never
    // at tap time — so a clip that never sounds cannot move her jaw.
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const clip = readFileSync(join(__dirname, '../lib/play-voice-clip.ts'), 'utf8');
    const overlay = clip.slice(clip.indexOf('export function playVoiceClipOverlay'));
    const onplay = overlay.slice(overlay.indexOf('audio.onplay'), overlay.indexOf('overlayTimer = setTimeout'));
    expect(onplay).toContain('noteSpeechStarted(');
    expect(onplay).toContain('followAudioElement(');

    s.noteSpeechStarted('poke voice', t0);
    s.followAudioElement(el, true);
    el.fire('play');
    expect(s.sampleSpeech(t0 + 80)).not.toBeNull();
    el.fire('ended');
    expect(s.sampleSpeech(t0 + 90)).toBeNull();
    s.finishLipSync(s.currentLipSession(), t0 + 100);
    expect(s.sampleSpeech(t0 + 110)).toBeNull();
  });

  it('a silent poke (muted SFX / no clip) never moves the mouth', async () => {
    const t0 = 12_000_000;
    // The muted-SFX poke path returns before any audio element exists, so the
    // only poke that can arm the gate is one that really plays a clip.
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const voice = readFileSync(join(__dirname, '../lib/voice.ts'), 'utf8');
    const burst = voice.slice(voice.indexOf('export function playPokeBurst('), voice.indexOf('export function playLaughBurst('));
    expect(burst).toContain('if (!audibleSfx) return;');
    for (let i = 0; i < 20; i += 1) expect(s.sampleSpeech(t0 + i * 50)).toBeNull();
  });
});

describe('J-126 · one notion of "speaking": the caption', () => {
  const s = speech;
  beforeEach(() => { resetMouth(); });

  it('the mouth follows the line the caption is on, and stops with it', () => {
    const events: string[] = [];
    vi.stubGlobal('window', {
      dispatchEvent: (e: Event) => { events.push((e as CustomEvent).detail.line); return true; },
    });
    vi.stubGlobal('CustomEvent', class {
      detail: { line: string };
      constructor(_type: string, init?: { detail?: { line: string } }) {
        this.detail = init?.detail ?? { line: '' };
      }
    });
    try {
      const t0 = 13_000_000;
      const lastEvent = () => events[events.length - 1];
      // The tiers dispatch the caption and arm the mouth in the SAME audio-start
      // callback (voice.ts onHeard / gtts onplay / synth onstart).
      dispatchSpeechCaption('哈哈，你戳到我的頭');
      expect(lastEvent()).toBe('哈哈，你戳到我的頭');
      expect(s.sampleSpeech(t0)).toBeNull(); // text/caption alone is not sound
      s.noteSpeechStarted('哈哈，你戳到我的頭', t0);
      expect(s.sampleSpeech(t0 + 200)).not.toBeNull();
      s.finishLipSync(s.currentLipSession(), t0 + 400);
      clearSpeechCaption();
      expect(lastEvent()).toBe('');
      expect(s.sampleSpeech(t0 + 410)).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('the caption and the mouth share one playing signal in the real tiers', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const voice = readFileSync(join(__dirname, '../lib/voice.ts'), 'utf8');
    const gtts = readFileSync(join(__dirname, '../lib/gtts.ts'), 'utf8');

    /** The mouth-arming call must live in the same audio-start callback. */
    const armsNear = (src: string, captionCall: string, window = 700) => {
      const at = src.indexOf(captionCall);
      expect(at, captionCall).toBeGreaterThan(0);
      return src.slice(at, at + window);
    };

    // gTTS: the caption that is painted and the onPlaying that arms the mouth
    // are inside the SAME `audio.onplay` block.
    expect(armsNear(gtts, 'dispatchSpeechCaption(piece.text)')).toContain('opts.onPlaying?.()');

    // The browser-voice tier: caption + noteSpeechStarted in the same onstart.
    expect(armsNear(voice, 'dispatchSpeechCaption(u.text)')).toContain('noteSpeechStarted(');

    // A user cut / character switch closes the mouth in the same call that
    // clears the caption.
    const stop = voice.slice(voice.indexOf('export function stopSpeaking(): void {'), voice.indexOf('export function stopSpeakingForInterrupt'));
    expect(stop).toContain('endLipSync()');
    expect(stop).toContain('clearSpeechCaption()');
  });
});
