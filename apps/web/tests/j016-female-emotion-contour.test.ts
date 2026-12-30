/**
 * J-016 — "girls voices too flat" (owner, 2026-11-29) / "the voice now sound
 * like robot, any method to make it more emotion".
 *
 * Root causes measured in the shipped code before this change:
 *   1. `buildEdgeSsml` scaled every contour amplitude by
 *      `pitchRoom = 0.46 - |basePitch|`. Female cast pitches sit at 0..+0.22
 *      and emotions add up to +0.3, so an emotional female voice had ~3-6%
 *      headroom and its contour collapsed to a flat constant pitch.
 *   2. Replies are queued per SENTENCE (`speak()`), so most chat lines reach
 *      the builder as ONE comma-less clause: one <prosody> span at one pitch
 *      and one rate — no movement at all. The only split path was a short
 *      connector list most chat sentences never contain.
 *   3. `clampBrowserProsody` capped pitch at 1.18 while the female device
 *      floor is 1.16 (HiuGaai 1.18), and the device contour started at 0 and
 *      ended near 1 — both ends saturated at the same value.
 *
 * These tests pin the measurable improvements: female lines now move, high
 * base-pitch emotional female lines keep their movement (window shifts, not
 * shrinks), a long single clause gets a two-span contour on a real word
 * boundary without dropping/duplicating characters, and the female device
 * floors have upward headroom inside the clamp. Voice identity is untouched
 * (J-213): the SSML still names the same `<voice>` id.
 */
import { describe, expect, it } from 'vitest';
import { breathCutIndex, buildEdgeSsml } from '../lib/edge-tts';
import { clampBrowserProsody } from '../lib/speak-text';

function pctValues(ssml: string, attr: 'pitch' | 'rate'): number[] {
  return [...ssml.matchAll(new RegExp(`${attr}='([+-]?\\d+)%'`, 'g'))].map((m) => Number(m[1]));
}
const spread = (xs: number[]) => (xs.length < 2 ? 0 : Math.max(...xs) - Math.min(...xs));
const semitones = (percent: number) => 12 * Math.log2(1 + percent / 100);

const YUE_LINE = '好開心見到你！今日過得點呀？';
const FEMALE = {
  lang: 'yue' as const,
  gender: 'female' as const,
  voiceId: 'zh-HK-HiuMaanNeural',
};

function spokenOf(ssml: string): string {
  return ssml
    .slice(ssml.indexOf('>', ssml.indexOf('<voice')) + 1, ssml.lastIndexOf('</voice>'))
    .replace(/<[^>]+>/g, '');
}

describe('J-016 — female Edge contour moves instead of holding one flat pitch', () => {
  it('a two-clause female joy line moves >= 18 pitch points (>= 2.5 semitones)', () => {
    const ssml = buildEdgeSsml(YUE_LINE, {
      ...FEMALE, expressiveness: 1.12, emotion: 'joy', emotionWeight: 0.8,
      rateDelta: 0.1256, pitchDelta: 0.134, volumeDelta: 0.134,
    });
    const pitch = pctValues(ssml, 'pitch');
    expect(pitch.length).toBe(2);
    expect(spread(pitch)).toBeGreaterThanOrEqual(18);
    expect(semitones(spread(pitch))).toBeGreaterThanOrEqual(2.5);
    expect(spread(pctValues(ssml, 'rate'))).toBeGreaterThanOrEqual(5);
    // J-213: the speaker id is unchanged.
    expect(ssml).toContain("<voice name='zh-HK-HiuMaanNeural'>");
  });

  it('a high base-pitch female emotion keeps its swing (headroom shifts, never shrinks to flat)', () => {
    // Base pitch +40% (bright cast + strong emotion): the old builder left
    // pitchRoom = 0.06 and returned a ~6-point spread, a monotone read.
    const ssml = buildEdgeSsml('真係好開心呀！你知唔知？', {
      ...FEMALE, expressiveness: 1.2, emotion: 'surprise', emotionWeight: 1,
      pitchDelta: 0.40, rateDelta: 0.15,
    });
    const pitch = pctValues(ssml, 'pitch');
    expect(pitch.length).toBe(2);
    expect(spread(pitch)).toBeGreaterThanOrEqual(15);
    // Still inside the measured-safe envelope.
    for (const p of pitch) expect(Math.abs(p)).toBeLessThanOrEqual(48);
    for (const r of pctValues(ssml, 'rate')) expect(Math.abs(r)).toBeLessThanOrEqual(42);
  });

  it('keeps the question-lift / statement-settle direction for a female voice', () => {
    const question = buildEdgeSsml('你食咗飯未？我想知呀？', { ...FEMALE, emotion: 'joy', emotionWeight: 0.8 });
    const statement = buildEdgeSsml('你食咗飯喇。我煮好咗。', { ...FEMALE, emotion: 'joy', emotionWeight: 0.8 });
    const q = pctValues(question, 'pitch');
    const s = pctValues(statement, 'pitch');
    expect(q[1]!).toBeGreaterThan(q[0]!);
    expect(s[1]!).toBeLessThan(s[0]!);
  });
});

describe('J-016 — a long single clause gets movement on a safe word boundary', () => {
  it('splits a comma-less chat sentence into two spans and keeps every character', () => {
    const line = '我今日真係好開心呀';
    const cut = breathCutIndex(line);
    expect(cut).toBeGreaterThan(0);
    const ssml = buildEdgeSsml(line, { ...FEMALE, emotion: 'joy', emotionWeight: 0.8 });
    expect(ssml.match(/<prosody/g)!.length).toBe(2);
    expect(spokenOf(ssml)).toBe(line);
    expect(spread(pctValues(ssml, 'pitch'))).toBeGreaterThan(0);
  });

  it('uses Intl.Segmenter word boundaries so 好開心見到你！ is not cut mid-word', () => {
    const line = '好開心見到你！';
    const cut = breathCutIndex(line);
    expect(cut).toBeGreaterThan(0);
    expect(line.slice(0, cut)).toBe('好開心');
    expect(line.slice(cut)).toBe('見到你！');
    const ssml = buildEdgeSsml(line, { ...FEMALE, emotion: 'joy', emotionWeight: 0.8 });
    expect(ssml.match(/<prosody/g)!.length).toBe(2);
    expect(spokenOf(ssml)).toBe(line);
  });

  it('still leaves a 6-character line as one span (short line reads naturally)', () => {
    expect(breathCutIndex('好開心見到你')).toBe(-1);
    expect(buildEdgeSsml('好開心見到你', { ...FEMALE, emotion: 'joy', emotionWeight: 0.8 }).match(/<prosody/g)!.length).toBe(1);
  });
});

describe('J-016 — device fallback female floors gain headroom instead of clipping flat', () => {
  it('generic female (1.16) and HiuGaai (1.18) can now lift above their base', () => {
    // Old ceiling was 1.18: 1.16 had 2% room and HiuGaai had ZERO.
    expect(clampBrowserProsody(1.16 * 1.04, 1.0).pitch).toBeGreaterThan(1.18);
    expect(clampBrowserProsody(1.18 * 1.035, 1.0).pitch).toBeGreaterThan(1.18);
    // Still below the ~1.3 distortion line.
    expect(clampBrowserProsody(1.6, 1.0).pitch).toBe(1.24);
    expect(clampBrowserProsody(1.0, 2.0).rate).toBe(1.12);
  });

  it('keeps the two Cantonese female device floors distinct after clamping', () => {
    const a = clampBrowserProsody(0.98, 0.94);
    const b = clampBrowserProsody(1.18, 1.1);
    expect(a).not.toEqual(b);
    expect(b.pitch).toBeGreaterThan(a.pitch);
    expect(b.rate).toBeGreaterThan(a.rate);
  });
});
