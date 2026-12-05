// J-026 — BGM must be MUCH quieter (owner 2026-12-05: "much quieter — barely
// audible under her voice").
//
// `.364` shipped a 0.55 idle trim and a −12 dB speech duck. The owner still
// reported "BGM too loud", so this test pins the new numbers and — importantly
// — pins them BELOW the shipped values. Without the ceiling assertion a later
// agent could nudge the bed back up in a "balance" change and no other test
// would notice, because every other test derives from the same constant.
//
// The bed must stay audible when she is silent (not muted, not a no-op) and
// must be effectively out of the way while she speaks.

import { describe, expect, it } from 'vitest';
import { CLIP_BASE_GAIN } from '../lib/performance-clips';
import {
  BGM_DUCK_DB,
  BGM_DUCK_FACTOR,
  BGM_IDLE_TRIM,
  BGM_IDLE_TRIM_DB,
  BGM_TARGET_IDLE_UNDER_VOICE_DB,
  BGM_TARGET_SPEAKING_UNDER_VOICE_DB,
  bgmDb,
  bgmGain,
} from '../lib/bgm-mix';

/** Her spoken level at the default 80 step (lib/playback-volume.ts). */
const VOICE_DEFAULT = 0.8;
/** What `.364` shipped — the level the owner called "too loud". */
const SHIPPED_364_TRIM = 0.55;
const SHIPPED_364_DUCK_DB = -12;

const idleBed = () => bgmGain(CLIP_BASE_GAIN.dance, 0.8, 'bgmVol');
const speakingBed = () => idleBed() * BGM_DUCK_FACTOR;

describe('the chat music bed is much quieter than .364', () => {
  it('cuts the idle trim well past a token nudge', () => {
    // More than half the linear amplitude is gone (2.75× ≈ −8.8 dB).
    expect(BGM_IDLE_TRIM).toBeLessThanOrEqual(SHIPPED_364_TRIM / 2);
    expect(SHIPPED_364_TRIM / BGM_IDLE_TRIM).toBeGreaterThanOrEqual(2);
    expect(BGM_IDLE_TRIM_DB).toBeLessThanOrEqual(-13);
    // Hard ceiling: a future "balance" pass may go quieter, never louder.
    expect(BGM_IDLE_TRIM).toBeLessThanOrEqual(0.2);
  });

  it('ducks deeper under speech than .364 did', () => {
    expect(BGM_DUCK_DB).toBeLessThan(SHIPPED_364_DUCK_DB);
    expect(BGM_DUCK_DB).toBeLessThanOrEqual(-15);
    // Derived factor stays in sync with the dB constant.
    expect(BGM_DUCK_FACTOR).toBeCloseTo(Math.pow(10, BGM_DUCK_DB / 20), 10);
  });

  it('sits at least 24 dB under her voice while idle', () => {
    const bed = idleBed();
    expect(bgmDb(bed / VOICE_DEFAULT)).toBeLessThanOrEqual(BGM_TARGET_IDLE_UNDER_VOICE_DB);
    // −24.4 dB actual — comfortably below the −24 dB contract.
    expect(bgmDb(bed / VOICE_DEFAULT)).toBeCloseTo(-24.44, 1);
  });

  it('is barely audible under a spoken line, yet not muted', () => {
    const ducked = speakingBed();
    expect(bgmDb(ducked / VOICE_DEFAULT)).toBeLessThanOrEqual(BGM_TARGET_SPEAKING_UNDER_VOICE_DB);
    expect(bgmDb(ducked / VOICE_DEFAULT)).toBeCloseTo(-39.44, 1);
    // Silence is Settings → Background sound's job, not the level's.
    expect(ducked).toBeGreaterThan(0.004);
  });

  it('stays perceptible when she is silent', () => {
    // ≈ −26.4 dBFS: a quiet room bed, not silence.
    expect(bgmDb(idleBed())).toBeGreaterThan(-30);
    expect(idleBed()).toBeGreaterThan(0.04);
  });

  it('never trims a sung performance (foreground, only ducks)', () => {
    expect(bgmGain(CLIP_BASE_GAIN.song, 0.8, 'voiceVol')).toBeCloseTo(CLIP_BASE_GAIN.song * 0.8, 6);
    expect(bgmGain(CLIP_BASE_GAIN.song, 0.8, 'voiceVol', BGM_DUCK_FACTOR))
      .toBeCloseTo(CLIP_BASE_GAIN.song * 0.8 * BGM_DUCK_FACTOR, 6);
  });
});
