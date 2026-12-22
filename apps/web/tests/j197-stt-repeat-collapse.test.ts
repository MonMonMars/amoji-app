/**
 * J-197 — owner phone report (Pixel, 2026-12-21 21:00 HKT, live .512):
 *   `stt:rejected-degenerate-repetition · unit:你身高是多少你身高是多少你身高是多少
 *    · ms:13570 · peak:1.000 · voiced:40/133 · pcm:script`
 * followed by the retry hint 「聽唔到你講咩 — 再講一次？」.
 *
 * Contract pinned here:
 *   1. A legitimate short CJK question that Whisper repeats 2–4× in one
 *      transcript is collapsed to its first copy and ACCEPTED (raw chars,
 *      Cantonese untouched — Bible rules 39/40).
 *   2. True garbage loops / mash stay rejected.
 *   3. The miss hint is scoped to one failed turn (auto-clear + explicit clears).
 *   4. PCM gain is applied once from the whole segment's raw peak — no live
 *      over-amplification to peak:1.000 on the ScriptProcessor fallback.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  assessTranscript,
  collapseRepeatedPhrase,
  isDegenerateRepetition,
  normaliseSttText,
  rememberTranscript,
} from '../lib/stt-guard';
import {
  MIC_CAPTURE_GAIN_MAX,
  captureGainForPeak,
  encodePcmWavTake,
} from '../lib/mic-capture-gain';
import {
  MIC_MISS_HINT_VISIBLE_MS,
  micMissHint,
} from '../lib/mic-miss-hint';
import { STT_GAIN_TARGET_PEAK } from '../lib/speech-to-text';
import { restoreYueHeardCaption } from '../lib/yue-heard-caption';

const ROOT = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');

describe('J-197 collapse of repeated legitimate CJK phrase', () => {
  it('collapses the exact owner transcript ×3 to one copy and accepts it', () => {
    const owner = '你身高是多少你身高是多少你身高是多少';
    expect(collapseRepeatedPhrase(owner)).toBe('你身高是多少');
    const verdict = assessTranscript({
      text: owner,
      lang: 'yue',
      evidence: { voicedFrames: 40, totalFrames: 133 },
    });
    expect(verdict.accept).toBe(true);
    if (verdict.accept) {
      expect(verdict.text).toBe('你身高是多少');
      expect(verdict.normalised).toBe(normaliseSttText('你身高是多少'));
    }
  });

  it('collapses 2 and 4 exact copies, with punctuation/spacing kept on the first copy', () => {
    expect(assessTranscript({ text: '你身高是多少你身高是多少' }).accept).toBe(true);
    expect(assessTranscript({ text: '你身高是多少'.repeat(4) }).accept).toBe(true);
    const withPunct = assessTranscript({ text: '你身高是多少？ 你身高是多少？' });
    expect(withPunct.accept).toBe(true);
    if (withPunct.accept) expect(withPunct.text).toBe('你身高是多少？');
    expect(collapseRepeatedPhrase('你身高是多少，你身高是多少，你身高是多少')).toBe('你身高是多少');
  });

  it('preserves Cantonese/traditional characters exactly (no Mandarin twist)', () => {
    const repeated = '你隻眼係咩顏色？你隻眼係咩顏色？你隻眼係咩顏色？';
    const verdict = assessTranscript({ text: repeated, lang: 'yue' });
    expect(verdict.accept).toBe(true);
    if (verdict.accept) expect(verdict.text).toBe('你隻眼係咩顏色？');
    // Restore helper only touches known Whisper twists; a collapsed Cantonese
    // caption passes through as heard.
    expect(restoreYueHeardCaption('你隻眼係咩顏色？', 'yue')).toBe('你隻眼係咩顏色？');
    // Main's J-198 spoken-Cantonese restore maps written 是 → 係 for yue; it
    // keeps the Cantonese question form rather than rewriting to Mandarin.
    expect(restoreYueHeardCaption('你身高是多少', 'yue')).toBe('你身高係多少');
  });

  it('still rejects true garbage / loops / mash', () => {
    expect(collapseRepeatedPhrase('哈哈哈哈')).toBeNull();
    expect(collapseRepeatedPhrase('lalala')).toBeNull();
    expect(collapseRepeatedPhrase('ok ok ok')).toBeNull();
    expect(assessTranscript({ text: '哈哈哈哈', lang: 'yue' }).accept).toBe(false);
    expect(assessTranscript({ text: 'lalala', lang: 'yue' }).accept).toBe(false);
    expect(assessTranscript({ text: 'ok ok ok', lang: 'yue' }).accept).toBe(false);
    expect(assessTranscript({ text: '订阅 订阅 订阅 订阅' }).accept).toBe(false);
    expect(assessTranscript({ text: '好 好 好' }).accept).toBe(false);
    // 5 copies is already a loop, not a short-answer repeat.
    expect(collapseRepeatedPhrase('你身高是多少'.repeat(5))).toBeNull();
    expect(assessTranscript({ text: '你身高是多少'.repeat(5) }).accept).toBe(false);
    // Latin mash gate unchanged.
    const mash = assessTranscript({ text: 'messitsxzaxs', lang: 'yue' });
    expect(mash.accept).toBe(false);
    if (!mash.accept) expect(mash.reason).toBe('latin-mash');
    expect(isDegenerateRepetition('lalala')).toBe(true);
  });

  it('still drops the SAME accepted transcript arriving again next turn', () => {
    const first = assessTranscript({ text: '你身高是多少你身高是多少你身高是多少', lang: 'yue' });
    expect(first.accept).toBe(true);
    if (!first.accept) throw new Error('expected accept');
    const recent = rememberTranscript([], first.normalised);
    const second = assessTranscript({ text: '你身高是多少', lang: 'yue', recent });
    expect(second.accept).toBe(false);
    if (!second.accept) expect(second.reason).toBe('degenerate-repetition');
  });

  it('canonical hallucination repeats still report hallucination first', () => {
    const verdict = assessTranscript({ text: '订阅订阅订阅' });
    expect(verdict.accept).toBe(false);
    if (!verdict.accept) expect(verdict.reason).toBe('hallucination');
  });
});

describe('J-197 PCM gain — one encode-time gain, no live clipping', () => {
  it('preroll silence never over-amplifies later speech to peak:1.000', () => {
    // 100 samples of quiet preroll (0.01) then loud speech (0.5).
    const preroll = new Float32Array(100).fill(0.01);
    const speech = new Float32Array(100).fill(0.5);
    const take = encodePcmWavTake([preroll, speech], 48_000);
    expect(take).not.toBeNull();
    expect(take!.gain).toBe(1); // segment peak 0.5 → already loud, 1×
    expect(take!.peak).toBeCloseTo(0.5, 3);
    expect(take!.peak).toBeLessThan(0.999);
    // Quiet voice is boosted to target (or the 48× cap), never clipped.
    const quiet = encodePcmWavTake([new Float32Array(100).fill(0.01)], 48_000);
    expect(quiet!.gain).toBe(MIC_CAPTURE_GAIN_MAX);
    expect(quiet!.peak).toBeCloseTo(0.01 * MIC_CAPTURE_GAIN_MAX, 3);
    expect(quiet!.peak).toBeLessThan(0.709);
    const mid = encodePcmWavTake([new Float32Array(100).fill(0.02)], 48_000);
    expect(mid!.peak).toBeCloseTo(STT_GAIN_TARGET_PEAK, 2);
    expect(mid!.peak).toBeLessThan(0.709);
  });

  it('peak × gain stays below full scale across the whole quiet range', () => {
    for (let i = 0; i <= 100; i += 1) {
      const p = 0.006 + (i / 100) * 0.25;
      const g = captureGainForPeak(p);
      expect(p * g, `peak ${p}`).toBeLessThanOrEqual(STT_GAIN_TARGET_PEAK + 0.002);
    }
    expect(captureGainForPeak(0.8)).toBe(1);
  });

  it('ScriptProcessor/worklet buffer RAW PCM; setGainFromPeak does not rescale old chunks', () => {
    const gainSrc = read('lib/mic-capture-gain.ts');
    const worklet = gainSrc.slice(
      gainSrc.indexOf('class AmojiMicPcmCaptureProcessor'),
      gainSrc.indexOf("registerProcessor('${MIC_PCM_WORKLET_NAME}'"),
    );
    expect(worklet).not.toMatch(/v\s*>\s*1\s*\?\s*1\s*:\s*v\s*<\s*-1/);
    expect(worklet).toContain('copy.set(input)');
    const script = gainSrc.slice(
      gainSrc.indexOf('processor.onaudioprocess = (ev)'),
      gainSrc.indexOf('return buildTapApi(raw, hooks)', gainSrc.indexOf('processor.onaudioprocess = (ev)')),
    );
    expect(script).toContain('clampPcmChunk(new Float32Array(input))');
    expect(script).not.toContain('hooks.current');
    expect(gainSrc).not.toContain('scalePcmChunks');
    // Raw peak reported honestly (not divided by a stale live gain).
    expect(gainSrc).toMatch(/bufferedPeak\(\)\s*\{[\s\S]*?pcmChunksPeak\(h\.chunks\)/);
  });
});

describe('J-197 miss hint is scoped to one failed turn', () => {
  it('uses a short auto-clear window and keeps the exact yue line', () => {
    expect(MIC_MISS_HINT_VISIBLE_MS).toBeGreaterThan(0);
    expect(MIC_MISS_HINT_VISIBLE_MS).toBeLessThanOrEqual(10_000);
    expect(micMissHint('yue', 1)).toBe('聽唔到你講咩 — 再講一次？');
  });

  it('ChatPanel auto-clears and clears on capture/transcript/submit, character switch, history wipe, mic tap', () => {
    const panel = read('components/ChatPanel.tsx');
    // Auto-clear timer tied to MIC_MISS_HINT_VISIBLE_MS.
    const timer = panel.indexOf('MIC_MISS_HINT_VISIBLE_MS');
    expect(timer).toBeGreaterThan(0);
    expect(panel).toMatch(/setTimeout\([\s\S]{0,220}setMissHint\(null\)[\s\S]{0,80}MIC_MISS_HINT_VISIBLE_MS/);

    // New mic tap clears before deciding the path.
    const mic = panel.slice(panel.indexOf('const mic = () => {'), panel.indexOf('const mic = () => {') + 600);
    expect(mic).toContain('clearMissHint()');

    // Submit clears.
    const send = panel.slice(panel.indexOf('const send = async (override?: string) => {'));
    expect(send.slice(0, 400)).toContain('clearMissHint()');

    // Character switch effect clears.
    const charEffect = panel.slice(panel.indexOf('restoreHistoryForCharacter(characterId)') - 200);
    expect(charEffect.slice(0, 900)).toContain('setMissHint(null)');

    // History wipe clears.
    const clearHistory = panel.slice(panel.indexOf('window.addEventListener(\'amoji:clear-history\'') - 500);
    expect(clearHistory.slice(0, 600)).toContain('setMissHint(null)');

    // Successful transcript/capture paths still clear (always-on final + partial
    // + speech start + tap success).
    expect(panel).toMatch(
      /rememberTranscript\(sttRecentRef\.current, verdict\.normalised\);\s+clearMissHint\(\);/,
    );
    expect(panel.slice(panel.indexOf('onSpeechStart:')).includes('clearMissHint()')).toBe(true);
    const partial = panel.slice(panel.indexOf('onPartial: (partial)'), panel.indexOf('onSegment: (segment)'));
    expect(partial).toContain('clearMissHint()');
  });
});
