import { describe, expect, it } from 'vitest';
import {
  EDGE_CAST_TABLE, breathCutIndex, buildEdgeSsml, contourGain, edgeStyleFor, edgeStyleWhitelist,
} from '../lib/edge-tts';
import { EMOTION_IDS } from '@amoji/emotion-core';

/**
 * Emotion → contour amplitude, 2026-11-29.
 *
 * The owner: "the voice now sound like robot, any method to make it more
 * emotion". Pixel is the Cantonese male (zh-HK-WanLungNeural), and that voice
 * ships NO `mstts:express-as` style set at all — and the builder has styles
 * switched off globally (`EDGE_EXPRESS_AS_ENABLED = false`, measured to cost a
 * retry and never reach the mp3). So SSML <prosody> contour is the only emotive
 * lever that exists, and it used to swing ±6% pitch / ±4% rate for a whole
 * two-clause line — 0.9 of a semitone, i.e. a constant pitch offset.
 *
 * These tests pin the widened, emotion-scaled contour and the safety envelope
 * (never a third <prosody>, never a style a voice cannot sing, never a unit the
 * socket refuses).
 */

const LANGS = ['yue', 'zh', 'ja', 'en'] as const;
const UNKNOWN = 'cosmic_dread';

function pctValues(ssml: string, attr: 'pitch' | 'rate'): number[] {
  return [...ssml.matchAll(new RegExp(`${attr}='([+-]?\\d+)%'`, 'g'))].map((m) => Number(m[1]));
}
const spread = (xs: number[]) => (xs.length < 2 ? 0 : Math.max(...xs) - Math.min(...xs));
const semitones = (percent: number) => 12 * Math.log2(1 + percent / 100);

/** One representative Cantonese reply, two clauses. */
const YUE_LINE = '好開心見到你！今日過得點呀？';
const PIXEL = {
  lang: 'yue' as const,
  gender: 'male' as const,
  character: 'pixel-face',
  voiceId: 'zh-HK-WanLungNeural',
};

describe('contourGain — emotion strength is the amplitude of the prosody contour', () => {
  it('a stronger feeling swings wider than a faint one', () => {
    expect(contourGain('joy', 0.95)).toBeGreaterThan(contourGain('joy', 0.4));
    expect(contourGain('anger', 1)).toBeGreaterThan(contourGain('anger', 0.6));
  });

  it('high-arousal moods act wider than low-arousal moods at the same weight', () => {
    expect(contourGain('joy', 0.8)).toBeGreaterThan(contourGain('sadness', 0.8));
    expect(contourGain('excitement', 0.8)).toBeGreaterThan(contourGain('boredom', 0.8));
    // Low arousal still moves — a sad line is low and slow, not dead flat.
    expect(contourGain('sadness', 0.8)).toBeGreaterThan(0.8);
  });

  it('unknown emotions fall back to neutral instead of throwing or going flat', () => {
    expect(contourGain(UNKNOWN, 0.8)).toBeCloseTo(contourGain('neutral', 0.8), 6);
    expect(Number.isFinite(contourGain(UNKNOWN, Number.NaN))).toBe(true);
  });
});

describe('buildEdgeSsml — measured contour range for the Cantonese male', () => {
  it('a two-clause joy line now moves ~3 semitones instead of ~0.9', () => {
    // Before (measured 2026-11-29 on the shipped builder):
    //   pitch +15% / +21% → spread 6 points = 0.88 st
    //   rate  +15% / +11% → spread 4 points
    const ssml = buildEdgeSsml(YUE_LINE, {
      ...PIXEL, expressiveness: 1.12, emotion: 'joy', emotionWeight: 0.8,
      rateDelta: 0.1256, pitchDelta: 0.134, volumeDelta: 0.134,
    });
    const pitch = pctValues(ssml, 'pitch');
    expect(pitch.length).toBe(2);
    expect(spread(pitch)).toBeGreaterThanOrEqual(18);
    expect(semitones(spread(pitch))).toBeGreaterThanOrEqual(2.5);
    expect(spread(pctValues(ssml, 'rate'))).toBeGreaterThanOrEqual(5);
  });

  it('widens with the emotion weight, same line, same voice', () => {
    const opts = { ...PIXEL, expressiveness: 1.12, emotion: 'joy', forcePlain: true };
    const faint = buildEdgeSsml(YUE_LINE, { ...opts, emotionWeight: 0.35 });
    const strong = buildEdgeSsml(YUE_LINE, { ...opts, emotionWeight: 1 });
    expect(spread(pctValues(strong, 'pitch'))).toBeGreaterThan(spread(pctValues(faint, 'pitch')));
  });

  it('sadness stays narrower than joy but the statement still settles downward', () => {
    const joy = buildEdgeSsml(YUE_LINE, { ...PIXEL, emotion: 'joy', emotionWeight: 0.8 });
    const sad = buildEdgeSsml('我好攰。唔想講嘢。', { ...PIXEL, emotion: 'sadness', emotionWeight: 0.8 });
    expect(spread(pctValues(sad, 'pitch'))).toBeLessThan(spread(pctValues(joy, 'pitch')));
    // A declarative line falls: the second half is lower than the first. The
    // old builder lifted the second half regardless of sentence type.
    const [first, second] = pctValues(sad, 'pitch');
    expect(second!).toBeLessThan(first!);
  });

  it('a question lifts into its tail, a statement settles', () => {
    const question = buildEdgeSsml('你食咗飯未？' + '我想知呀？', { ...PIXEL, emotion: 'joy', emotionWeight: 0.8 });
    const statement = buildEdgeSsml('你食咗飯喇。' + '我煮好咗。', { ...PIXEL, emotion: 'joy', emotionWeight: 0.8 });
    const q = [...pctValues(question, 'pitch')];
    const s = [...pctValues(statement, 'pitch')];
    expect(q[1]!).toBeGreaterThan(q[0]!);
    expect(s[1]!).toBeLessThan(s[0]!);
  });
});

describe('single unpunctuated clause — a breath split, never a mid-word cut', () => {
  it('splits at a real phrase-initial word and keeps every character', () => {
    const line = '我今日放工之後好想快啲見到你';
    const cut = breathCutIndex(line);
    expect(cut).toBe(line.indexOf('之後'));
    const ssml = buildEdgeSsml(line, { ...PIXEL, emotion: 'love', emotionWeight: 0.8 });
    expect(ssml.match(/<prosody/g)!.length).toBe(2);
    const spoken = ssml.slice(ssml.indexOf('>', ssml.indexOf('<voice')) + 1, ssml.lastIndexOf('</voice>'))
      .replace(/<[^>]+>/g, '');
    expect(spoken).toBe(line);
  });

  it('never cuts inside a word just because it is the middle', () => {
    // 天氣 must survive: no phrase marker near the midpoint, so no cut.
    expect(breathCutIndex('今日天氣幾好')).toBe(-1);
    expect(breathCutIndex('你好呀')).toBe(-1);
    expect(breathCutIndex('Hello there my friend')).toBe(-1);
  });

  it('keeps the single-span line when there is no safe boundary', () => {
    const ssml = buildEdgeSsml('好開心見到你', { ...PIXEL, emotion: 'joy', emotionWeight: 0.8 });
    expect(ssml.match(/<prosody/g)!.length).toBe(1);
  });
});

describe('style safety — nothing can make a line silent', () => {
  const emotions = [...EMOTION_IDS, UNKNOWN] as string[];

  it('a style-less voice never receives express-as, for any emotion', () => {
    for (const lang of LANGS) {
      for (const emotion of emotions) {
        for (const opts of [
          { lang, gender: 'male' as const, voiceId: 'zh-HK-WanLungNeural', emotion },
          { lang, gender: 'male' as const, voiceId: 'ja-JP-KeitaNeural', emotion },
        ]) {
          const ssml = buildEdgeSsml('你好呀，今日幾好。', opts);
          expect(ssml, `${opts.voiceId} ${emotion}`).not.toContain('express-as');
          expect(ssml).not.toContain('xmlns:mstts');
        }
      }
    }
  });

  it('every style the resolver can return is on that voice whitelist (whole CAST table)', () => {
    const cast = Object.entries(EDGE_CAST_TABLE);
    expect(cast.length).toBeGreaterThan(10);
    for (const [character, byLang] of cast) {
      for (const lang of Object.keys(byLang)) {
        const voiceId = byLang[lang]!;
        const allowed = edgeStyleWhitelist(voiceId);
        for (const emotion of emotions) {
          const style = edgeStyleFor(voiceId, emotion);
          if (style === null) continue;
          expect(allowed, `${character}/${lang} ${voiceId} has no whitelist but resolved ${style}`).toBeTruthy();
          expect(allowed!.includes(style), `${voiceId} ${emotion} → ${style}`).toBe(true);
          expect(style.length).toBeGreaterThan(0);
        }
        // And what the builder actually emits is either no style at all or a
        // whitelisted one — never an empty style attribute.
        const ssml = buildEdgeSsml('你好呀', { lang, gender: character === 'pixel-face' ? 'male' : 'female', character, emotion: 'joy' });
        expect(ssml).not.toMatch(/style=''/);
        expect(ssml).not.toMatch(/style='\s*'/);
      }
    }
  });

  it('stays inside the measured-safe envelope for every emotion at maximum expression', () => {
    for (const emotion of emotions) {
      for (const expressiveness of [0.5, 1, 1.8]) {
        const ssml = buildEdgeSsml('我真係好開心呀！你知唔知？', {
          ...PIXEL, emotion, emotionWeight: 1, expressiveness,
          pitchDelta: 0.4, rateDelta: 0.3, volumeDelta: 0.5, // bright-tier floor case
        });
        expect(ssml.match(/<prosody/g)!.length).toBeLessThanOrEqual(2);
        expect(ssml).not.toContain('<break');
        expect(ssml).not.toContain('express-as');
        expect(ssml).not.toMatch(/volume\s*=\s*['"][^'"]*dB['"]/);
        for (const p of pctValues(ssml, 'pitch')) expect(Math.abs(p), `${emotion} ${expressiveness}`).toBeLessThanOrEqual(48);
        for (const r of pctValues(ssml, 'rate')) expect(Math.abs(r), `${emotion} ${expressiveness}`).toBeLessThanOrEqual(42);
      }
    }
  });

  it('melody mode keeps its own notes and the two-element budget', () => {
    const ssml = buildEdgeSsml('啦啦啦，啦啦啦。', { ...PIXEL, emotion: 'joy', emotionWeight: 1, melody: [0.1, 0.25, -0.05] });
    expect(ssml.match(/<prosody/g)!.length).toBeLessThanOrEqual(2);
    expect(ssml).not.toContain('express-as');
  });
});
