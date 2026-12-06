// Shared background-music level contract (r2026-11-29.314).
//
// Owner (2026-11-29): "BGM too loud, make it less loud." This is a repeat
// complaint. The Settings → Background sound mute switch already exists, so
// what is left is a LOUDNESS BALANCE problem, not a missing control: at the
// default 80 step a dance / stream bed sat only ~10 dB under her spoken voice
// and nothing ducked it while she talked, so the music stepped on the words.
//
// Every path that can make sustained background sound writes its gain through
// `bgmGain()` — one contract, no stray hardcoded level:
//   • lib/music.ts  — procedural band, Karplus-Strong piano, and the
//                     song / dance / streamed library beds
//   • lib/sfx.ts    — the ambient scene bed (rain, fire, wind, crickets…)
//
// TARGET RELATIONSHIP (default 80 step; her voice is 0.80 linear ≈ −1.9 dBFS)
//   idle, music bed : 0.30 × 0.80 × 0.20 = 0.048  ≈ −26.4 dBFS → −24.4 dB
//   speaking        : 0.048 × 0.178 (−15 dB) = 0.0085 ≈ −41.4 dBFS → −39.4 dB
// Broadcast practice keeps music 15–20 dB under dialogue for intelligibility;
// the owner (2026-12-05) asked for MORE than that — "much quieter — barely
// audible under her voice" — so the idle bed now sits ~24 dB down and ducks a
// further 15 dB while she speaks. Still resolvable when she is silent (≈−26
// dBFS is a quiet room bed, not silence); effectively gone under a syllable.
//
// A sung performance (CLIP_BASE_GAIN.song, `voiceVol`) is foreground content,
// not a bed: it keeps its level while idle, but it still ducks under a spoken
// line so TTS is never masked by her own song.
//
// Headroom: peak voice 0.80 + ducked bed 0.0085 + one-shot SFX ≤0.16 = 0.97
// worst case, and foley is voice-held for the speaking window (lib/sfx.ts
// `sfxVoiceHold`), so the audible sum stays below full scale.

export type BgmRole = 'bgmVol' | 'voiceVol';

/**
 * Idle trim applied to every music bed: 0.20 linear ≈ −14.0 dB.
 *
 * History: 0.55 (r2026-11-29.314) still read as "BGM too loud" to the owner
 * on 2026-12-05, so this is the substantial cut, not a token nudge: 8.8 dB
 * quieter at idle than the .364 ship. The owner's slider stays meaningful —
 * this is one constant applied to every bed, not a magic number per call.
 */
export const BGM_IDLE_TRIM = 0.2;

/** Same number in dB, derived so the two can never drift apart. */
export const BGM_IDLE_TRIM_DB = 20 * Math.log10(BGM_IDLE_TRIM);

/**
 * Extra attenuation while she is speaking. −12 dB (r314) still left the bed
 * audible under words, so 2026-12-05 takes it to −15 dB.
 */
export const BGM_DUCK_DB = -15;

/** Linear form of {@link BGM_DUCK_DB} ≈ 0.178. */
export const BGM_DUCK_FACTOR = Math.pow(10, BGM_DUCK_DB / 20);

/**
 * Contract targets, in dB relative to her spoken voice at the default step.
 * The loudest idle bed measures −24.4 dB and −39.4 dB while she speaks.
 */
export const BGM_TARGET_IDLE_UNDER_VOICE_DB = -24;
export const BGM_TARGET_SPEAKING_UNDER_VOICE_DB = -39;

/** How often the speech-active signal is polled (see lib/bgm-duck.ts). */
export const BGM_DUCK_POLL_MS = 100;

/**
 * Release shape: each poll closes 40% of the remaining distance back to the
 * idle bed, i.e. a smooth ≈1 s return instead of a step. Attack is immediate
 * (the duck is already down on the first syllable).
 */
export const BGM_DUCK_RELEASE_RATE = 0.4;

/** A music bed is trimmed; a sung performance is foreground and is not. */
export function bgmIdleTrimFor(role: BgmRole): number {
  return role === 'bgmVol' ? BGM_IDLE_TRIM : 1;
}

/**
 * One gain value for every background sink.
 *
 * @param base       engine base level (theme volume, clip base, ambient step…)
 * @param stepLinear user's Settings step as 0…1 (20/40/60/80/100 → 0.2…1)
 * @param role       `bgmVol` beds are trimmed; `voiceVol` songs are not
 * @param duck       shared speech-duck factor (1 idle, {@link BGM_DUCK_FACTOR} speaking)
 * @param on         0 when Settings → Background sound is muted, else 1
 */
export function bgmGain(
  base: number,
  stepLinear: number,
  role: BgmRole,
  duck = 1,
  on = 1,
): number {
  const safeBase = Number.isFinite(base) ? Math.max(0, base) : 0;
  const safeStep = Number.isFinite(stepLinear) ? Math.max(0, Math.min(1, stepLinear)) : 0;
  const safeDuck = Number.isFinite(duck) ? Math.max(0, Math.min(1, duck)) : 1;
  const safeOn = Number.isFinite(on) && on > 0 ? Math.min(1, on) : 0;
  // Element `volume` and a GainNode both cap at 1; clamping here keeps a
  // stacked base+step from ever asking for more than full scale.
  return Math.min(1, safeBase * bgmIdleTrimFor(role) * safeStep * safeDuck * safeOn);
}

/** Linear → dBFS, for diagnostics, tests and the PR write-up. */
export function bgmDb(linear: number): number {
  if (!Number.isFinite(linear) || linear <= 0) return -Infinity;
  return 20 * Math.log10(linear);
}
