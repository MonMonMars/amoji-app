/**
 * J-197 — owner phone 2026-12-21 21:00 HKT (live r2026-12-21.512):
 *
 *   `stt:rejected-degenerate-repetition · unit:你身高是多少你身高是多少你身高是多少 ·`
 *   `ms:13570 · peak:1.000 · voiced:40/133 · pcm:script`
 *
 * One real question 「你身高是多少」 came back three times concatenated and the
 * whole turn was dropped. This suite pins:
 *   1. exact repeated CJK phrase (2–4 copies) collapses to ONE copy, keeping
 *      leading characters, punctuation and the original (Cantonese) script;
 *   2. genuine loops / noise / Latin mash stay rejected;
 *   3. the collapsed line still enters the repeated-transcript loop window;
 *   4. live capture gain never over-amplifies a later louder syllable into
 *      hard clip `peak:1.000`, on either PCM backend; values clamp once at
 *      encode and the ScriptProcessor buffer is reset after takeWav.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  assessTranscript,
  collapseRepeatedPhrase,
  normaliseSttText,
  rememberTranscript,
} from '../lib/stt-guard';
import {
  MIC_CAPTURE_CLIP_CEILING,
  appendLimitedPcmBlock,
  captureGainForPeak,
  limitCaptureGain,
  pcmBlockPeak,
} from '../lib/mic-capture-gain';

const ROOT = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');

describe('J-197 — repeated short phrase collapses instead of rejecting', () => {
  it('accepts the exact owner phone line collapsed to one phrase', () => {
    const line = '你身高是多少你身高是多少你身高是多少';
    expect(collapseRepeatedPhrase(line)).toBe('你身高是多少');
    const verdict = assessTranscript({
      text: line,
      evidence: { voicedFrames: 40, totalFrames: 133 },
      lang: 'yue',
    });
    expect(verdict.accept).toBe(true);
    if (verdict.accept) {
      expect(verdict.text).toBe('你身高是多少');
      expect(verdict.normalised).toBe('你身高是多少');
    }
  });

  it.each([2, 3, 4])('collapses %i exact copies to the first copy', (copies) => {
    const phrase = '你身高是多少';
    const verdict = assessTranscript({ text: phrase.repeat(copies), lang: 'yue' });
    expect(verdict.accept).toBe(true);
    if (verdict.accept) expect(verdict.text).toBe(phrase);
  });

  it('keeps leading characters, trailing punctuation and original Cantonese script', () => {
    expect(collapseRepeatedPhrase('你身高是多少？你身高是多少？')).toBe('你身高是多少？');
    expect(collapseRepeatedPhrase('你身高是多少？ 你身高是多少？ 你身高是多少？')).toBe('你身高是多少？');
    expect(collapseRepeatedPhrase('請問你身高是多少請問你身高是多少')).toBe('請問你身高是多少');
    const canto = '你嘅身高係幾多你嘅身高係幾多你嘅身高係幾多';
    const verdict = assessTranscript({ text: canto, lang: 'yue' });
    expect(verdict.accept).toBe(true);
    // Never translated or rewritten into Mandarin.
    if (verdict.accept) expect(verdict.text).toBe('你嘅身高係幾多');
  });

  it('still rejects true single-character / single-token loops and 5+ copies', () => {
    for (const line of ['哈哈哈哈', 'ok ok ok', 'no no no no no', 'lalala']) {
      expect(collapseRepeatedPhrase(line), line).toBeNull();
      const verdict = assessTranscript({ text: line });
      expect(verdict.accept, line).toBe(false);
      if (!verdict.accept) expect(verdict.reason, line).toBe('degenerate-repetition');
    }
    const five = '你身高是多少'.repeat(5);
    expect(collapseRepeatedPhrase(five)).toBeNull();
    const verdict = assessTranscript({ text: five, lang: 'yue' });
    expect(verdict.accept).toBe(false);
    if (!verdict.accept) expect(verdict.reason).toBe('degenerate-repetition');
    // A 6× (or 8×) loop must NOT be mis-read as "2 copies of a double phrase".
    for (const copies of [6, 8]) {
      const loop = '你身高是多少'.repeat(copies);
      expect(collapseRepeatedPhrase(loop), `x${copies}`).toBeNull();
      expect(assessTranscript({ text: loop, lang: 'yue' }).accept, `x${copies}`).toBe(false);
    }
  });

  it('collapses a 4× two-character phrase to ONE copy, not two', () => {
    expect(collapseRepeatedPhrase('多謝多謝多謝多謝')).toBe('多謝');
    const verdict = assessTranscript({ text: '多謝多謝多謝多謝', lang: 'yue' });
    expect(verdict.accept).toBe(true);
    if (verdict.accept) expect(verdict.text).toBe('多謝');
  });

  it('keeps canonical hallucinations, Latin mash and two-word emphasis gating intact', () => {
    const artifact = assessTranscript({ text: '感谢观看感谢观看感谢观看' });
    expect(artifact.accept).toBe(false);
    if (!artifact.accept) expect(artifact.reason).toBe('hallucination');

    const mash = assessTranscript({ text: 'messitsxzaxs', lang: 'yue' });
    expect(mash.accept).toBe(false);
    if (!mash.accept) expect(mash.reason).toBe('latin-mash');

    expect(assessTranscript({ text: '好 好' }).accept).toBe(true);
    expect(assessTranscript({ text: '你身高是多少你身高是多少你身高是多少' }).accept).toBe(true);
    expect(assessTranscript({ text: '订阅 订阅 订阅 订阅' }).accept).toBe(false);
  });

  it('a collapsed repeated line still hits the repeated-transcript loop gate', () => {
    const first = assessTranscript({ text: '你身高是多少你身高是多少你身高是多少' });
    expect(first.accept).toBe(true);
    if (!first.accept) throw new Error('collapsed turn must be accepted');
    expect(first.normalised).toBe(normaliseSttText('你身高是多少'));
    const window = rememberTranscript([], first.normalised);
    const second = assessTranscript({ text: '你身高是多少', recent: window });
    expect(second.accept).toBe(false);
    if (!second.accept) expect(second.reason).toBe('degenerate-repetition');
  });
});

describe('J-197 — capture gain cannot hard-clip to peak:1.000', () => {
  it('lowers the gain when a louder speech block arrives after a quiet onset', () => {
    // Quiet preroll peak 0.012 chooses the 48× cap; raw speech at 0.05 under
    // that gain would be 2.4 → clamped to 1.000 in the old code.
    const g = captureGainForPeak(0.012);
    expect(g).toBe(48);
    const rawSpeechPeak = 0.05;
    expect(rawSpeechPeak * g).toBeGreaterThan(1);
    const limited = limitCaptureGain(g, rawSpeechPeak);
    expect(limited).toBeLessThan(g);
    expect(rawSpeechPeak * limited).toBeLessThanOrEqual(MIC_CAPTURE_CLIP_CEILING + 1e-9);
  });

  it('leaves quiet blocks alone and never attenuates below 1', () => {
    expect(limitCaptureGain(48, 0.01)).toBe(48);
    expect(limitCaptureGain(48, 0)).toBe(48);
    expect(limitCaptureGain(1, 0.99)).toBe(1);
    expect(pcmBlockPeak(new Float32Array([-0.4, 0.1, 0.25]))).toBeCloseTo(0.4, 6);
  });

  it('rescales buffered preroll PCM together with the new block — no clipped sample', () => {
    // Existing preroll was scaled by 48×: quiet room 0.012 → 0.576.
    const chunks = [new Float32Array([0.576, -0.576])];
    const loudBlock = new Float32Array([0.05, -0.05, 0, 0.02]);
    const result = appendLimitedPcmBlock(chunks, 48, loudBlock);
    expect(result.gain).toBeLessThan(48);
    expect(result.gain).toBeGreaterThan(1);
    expect(result.chunks).toBe(chunks);
    expect(chunks).toHaveLength(2);
    const peak = Math.max(...chunks.map((c) => pcmBlockPeak(c)));
    expect(peak).toBeLessThanOrEqual(MIC_CAPTURE_CLIP_CEILING + 1e-9);
    // The new block is scaled by the limited gain, not clamped to 1.
    expect(pcmBlockPeak(chunks[1]!)).toBeCloseTo(0.05 * result.gain, 5);
    // Quiet preroll rescaled by the same ratio, retaining its shape.
    expect(chunks[0]![0]!).toBeCloseTo(0.012 * result.gain, 5);
    expect(chunks[0]![1]!).toBeCloseTo(-0.012 * result.gain, 5);
  });

  it('both PCM backends use the shared limiter; ScriptProcessor buffer resets on takeWav', () => {
    const src = read('lib/mic-capture-gain.ts');
    expect(src).toContain('MIC_CAPTURE_CLIP_CEILING');
    expect(src).toContain('pushRawPcmBlock');
    expect(src).toContain('appendLimitedPcmBlock');
    // ScriptProcessor and worklet message both funnel raw PCM into the limiter.
    expect(src).toContain('pushRawPcmBlock(hooks, input)');
    expect(src).toContain('pushRawPcmBlock(hooks, new Float32Array(msg.samples))');
    // Worklet no longer applies/clamps gain itself; it forwards raw PCM.
    const worklet = src.slice(src.indexOf('const MIC_PCM_WORKLET_SOURCE'), src.indexOf('registerProcessor'));
    expect(worklet).not.toContain('_gain');
    expect(worklet).toContain('copy.set(input)');
    expect(worklet).not.toMatch(/v > 1 \? 1/);
    // Old per-chunk clamp is gone: clamp happens once, at encode.
    expect(src).not.toContain('clampPcmChunk');
    const encode = src.slice(src.indexOf('function encodeFromChunks'), src.indexOf('function sleep'));
    expect(encode).toMatch(/if \(v > 1\) v = 1/);
    // ScriptProcessor fallback still writes outputBuffer and does not keep old
    // sampled chunks after takeWav (stays capturing for next preroll only).
    expect(src).toMatch(/outputBuffer\.getChannelData\(c\)\.fill\(0\)/);
    const takeAt = src.indexOf('takeWav() {');
    const take = src.slice(takeAt, src.indexOf('disconnect()', takeAt));
    expect(take).toContain('h.chunks.length = 0');
    expect(take).toContain('h.current = 1');
    expect(take).toContain('h.capturing = true');
  });
});
