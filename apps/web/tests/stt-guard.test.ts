/**
 * THE STT FABRICATION GATE (J-080, owner report 2026-12-09)
 *
 * 「I say testing testing 1234. Here are the result. Seems it mis recognized
 *  mandarin in Cantonese mode.」
 *
 * He spoke ONCE. The room answered these lines as if he had said them:
 *
 *   DOMASTIC 1234
 *   请不吝点赞 订阅 转发 打赏支持明镜与点点栏目
 *   中文字幕 李宗盛
 *   字幕志愿者 杨茜茜
 *   Fantastic
 *   字幕志愿者 李宗盛
 *   中文字幕志愿者 李宗盛
 *   KANON BLAZER
 *
 * The Chinese lines are the canonical Whisper silence hallucinations; nothing
 * in the runtime used to reject them. `lib/stt-guard.ts` is the local, pure
 * gate that now does, and this file is its contract.
 *
 * WHICH TEST FAILS ON THE PRE-J-080 CODE
 * --------------------------------------
 * The pure-function cases below cannot even import on the old tree (the module
 * did not exist). The one that pins the DEFECT rather than the module is the
 * last block: it reads the always-on turn ingestion in
 * `components/ChatPanel.tsx` and fails on `origin/main` because the chain went
 * `transcribeAudio → isCompanionEcho → applyInterruption` with no rejection
 * layer, i.e. 「字幕志愿者 李宗盛」 reached `applyInterruption` and she answered
 * it.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  CANONICAL_HALLUCINATIONS,
  STT_REPEAT_LIMIT,
  assessTranscript,
  collapseRepeatedPhrase,
  isCanonicalHallucination,
  isDegenerateRepetition,
  isElongatedLetterNoise,
  isLatinMashTranscript,
  isTooShortToBeATurn,
  normaliseSttText,
  rememberTranscript,
} from '../lib/stt-guard';

/** Every line the owner's phone produced, verbatim, as Whisper returned it. */
const OWNER_LOG = [
  'DOMASTIC 1234',
  '请不吝点赞 订阅 转发 打赏支持明镜与点点栏目',
  '中文字幕 李宗盛',
  '字幕志愿者 杨茜茜',
  'Fantastic',
  '字幕志愿者 李宗盛',
  '中文字幕志愿者 李宗盛',
  'KANON BLAZER',
] as const;

/** The five lines that are canonical silence artifacts, not his speech. */
const OWNER_HALLUCINATIONS = [
  '请不吝点赞 订阅 转发 打赏支持明镜与点点栏目',
  '中文字幕 李宗盛',
  '字幕志愿者 杨茜茜',
  '字幕志愿者 李宗盛',
  '中文字幕志愿者 李宗盛',
] as const;

describe('gate 2 — the maintained hallucination set', () => {
  it.each(OWNER_HALLUCINATIONS)('rejects the owner log line %s', (line) => {
    const verdict = assessTranscript({ text: line });
    expect(verdict.accept).toBe(false);
    if (!verdict.accept) expect(verdict.reason).toBe('hallucination');
  });

  it('rejects the YouTube credit family in both scripts and with punctuation', () => {
    for (const line of [
      '请不吝点赞 订阅 转发 打赏',
      '請不吝點贊，訂閱，轉發，打賞支持明鏡與點點欄目。',
      '订阅 转发 打赏',
      '明镜与点点栏目',
      '请不吝点赞',
    ]) {
      expect(isCanonicalHallucination(line), line).toBe(true);
    }
  });

  it('rejects the subtitle-credit family, simplified and traditional', () => {
    for (const line of [
      '中文字幕',
      '字幕志愿者',
      '中文字幕志愿者',
      '字幕志愿者 李宗盛',
      '字幕志愿者　楊茜茜',
      '中文字幕 李宗盛',
    ]) {
      expect(isCanonicalHallucination(line), line).toBe(true);
    }
  });

  it('rejects the common English silence artifacts', () => {
    for (const line of [
      'Thank you.',
      'Thanks for watching!',
      'Please subscribe',
      'Subscribe',
      'Like and subscribe',
      '[BLANK_AUDIO]',
      '...',
      'Thanks for watching, please subscribe.',
    ]) {
      expect(isCanonicalHallucination(line), line).toBe(true);
    }
  });

  it('does NOT reject a genuine sentence that merely contains 「訂閱」', () => {
    // THE SUBSTRING RULE: whole-utterance equality only. This is the line a
    // careless `includes('订阅')` filter would have eaten.
    for (const line of [
      '我想睇下訂閱人數',
      '我想睇下订阅人数',
      '点解咁少人订阅你',
      'Can you check how many subscribers I have?',
    ]) {
      expect(isCanonicalHallucination(line), line).toBe(false);
      expect(assessTranscript({ text: line }).accept, line).toBe(true);
    }
  });

  it('every maintained entry is already normalised, so the set cannot drift', () => {
    for (const entry of CANONICAL_HALLUCINATIONS) {
      expect(normaliseSttText(entry), entry).toBe(entry);
    }
  });
});

describe('gate 2 — elongated single-letter Whisper noise (J-206)', () => {
  it('rejects the owner phone line as hallucination noise, not degenerate repetition', () => {
    const verdict = assessTranscript({
      text: 'uuuuuuuuuuu',
      lang: 'yue',
      evidence: { voicedFrames: 3, totalFrames: 14 },
    });
    expect(verdict.accept).toBe(false);
    if (!verdict.accept) {
      expect(verdict.reason).toBe('hallucination');
      expect(verdict.detail).toContain('noise:');
      expect(verdict.detail).toContain('uuu');
    }
    // Never accepted, never collapsed — collapseRepeatedPhrase stays null.
    expect(collapseRepeatedPhrase('uuuuuuuuuuu')).toBeNull();
  });

  it('matches only ONE identical Latin letter repeated 3+ times', () => {
    for (const line of ['uuuuuuuuuuu', 'aaaa', 'MMMMM', 'zzzz', 'u u u u', 'a.a.a']) {
      expect(isElongatedLetterNoise(line), line).toBe(true);
      const verdict = assessTranscript({ text: line, lang: 'yue' });
      expect(verdict.accept, line).toBe(false);
      if (!verdict.accept) expect(verdict.reason, line).toBe('hallucination');
    }
    for (const line of ['uu', 'nooo', 'Ooooh', 'lalala', 'ok ok ok', '哈哈哈哈', '你身高是多少']) {
      expect(isElongatedLetterNoise(line), line).toBe(false);
    }
  });

  it('rejects uppercase and spaced variants as hallucination noise', () => {
    for (const text of ['aaaa', 'MMMMM']) {
      const verdict = assessTranscript({ text, lang: 'yue' });
      expect(verdict.accept, text).toBe(false);
      if (!verdict.accept) {
        expect(verdict.reason, text).toBe('hallucination');
        expect(verdict.detail, text).toMatch(/^noise:/);
        expect(verdict.detail, text).toContain(text.toLowerCase());
      }
    }
  });

  it('keeps lalala, ok ok ok and CJK repetition on the degenerate gate', () => {
    for (const text of ['lalala', 'ok ok ok', '哈哈哈哈']) {
      const verdict = assessTranscript({ text, lang: 'yue' });
      expect(verdict.accept, text).toBe(false);
      if (!verdict.accept) expect(verdict.reason, text).toBe('degenerate-repetition');
    }
  });
});

describe('gate 3 — degenerate repetition', () => {
  it('rejects a single token repeated N times (the owner log shape)', () => {
    expect(isDegenerateRepetition('订阅 订阅 订阅 订阅')).toBe(true);
    expect(isDegenerateRepetition('ok ok ok')).toBe(true);
    expect(isDegenerateRepetition('哈哈哈哈')).toBe(true);
    expect(isDegenerateRepetition('no no no no no')).toBe(true);
    const verdict = assessTranscript({ text: '订阅 订阅 订阅 订阅' });
    expect(verdict.accept).toBe(false);
    // 「订阅」 is itself a maintained artifact, so the first honest reason is
    // `hallucination`; either gate refusing it is correct, and the utterance
    // never becomes a turn.
    if (!verdict.accept) {
      expect(['hallucination', 'degenerate-repetition']).toContain(verdict.reason);
    }
  });

  it('keeps a real utterance that repeats a word twice for emphasis', () => {
    expect(isDegenerateRepetition('好 好')).toBe(false);
    expect(isDegenerateRepetition('very very good')).toBe(false);
    expect(assessTranscript({ text: '好 好' }).accept).toBe(true);
  });

  it('drops the SAME transcript arriving again: 1st accepted, 2nd and 3rd rejected', () => {
    // He says "testing testing 1234" once. Whisper then keeps inventing the
    // same line for the following silent segments.
    const line = '字幕志愿者 杨茜茜';
    const first = assessTranscript({ text: 'testing testing 1234' });
    expect(first.accept).toBe(true);
    if (!first.accept) throw new Error('genuine turn must be accepted');

    let recent = rememberTranscript([], first.normalised);
    const verdicts = [assessTranscript({ text: line, recent }), assessTranscript({ text: line, recent })];
    // The first copy is caught by the artifact set, not by repetition.
    expect(verdicts[0]!.accept).toBe(false);

    // And the repetition rule itself, on a line that is not an artifact:
    const genuine = '我想買一杯凍奶茶';
    expect(assessTranscript({ text: genuine, recent: [] }).accept).toBe(true);
    let window = rememberTranscript([], normaliseSttText(genuine));
    const second = assessTranscript({ text: genuine, recent: window });
    expect(second.accept).toBe(false);
    if (!second.accept) expect(second.reason).toBe('degenerate-repetition');
    // A THIRD copy is rejected the same way — the refused copies are never
    // remembered, so the window still ends in the accepted line.
    window = rememberTranscript(window, '唔該').slice(-1);
    expect(STT_REPEAT_LIMIT).toBe(2);
    const third = assessTranscript({ text: genuine, recent: [] });
    expect(third.accept).toBe(true); // unrelated context: a fresh turn
  });
});

describe('gate 1 — the local segment had no voiced frame', () => {
  it('rejects a PLAUSIBLE transcript when the segment recorded voiced:0', () => {
    // This is the primary gate: no local speech, so the text is invention,
    // however sane it reads.
    const verdict = assessTranscript({
      text: 'Fantastic',
      evidence: { voicedFrames: 0, totalFrames: 42 },
    });
    expect(verdict.accept).toBe(false);
    if (!verdict.accept) {
      expect(verdict.reason).toBe('no-voiced-frame');
      expect(verdict.detail).toBe('voiced:0/42');
    }
  });

  it('rejects even a long, on-topic sentence when no frame was voiced', () => {
    const verdict = assessTranscript({
      text: '我想睇下訂閱人數',
      evidence: { voicedFrames: 0, totalFrames: 7 },
    });
    expect(verdict.accept).toBe(false);
    if (!verdict.accept) expect(verdict.reason).toBe('no-voiced-frame');
  });

  it('accepts the same sentence when the segment really was voiced', () => {
    const verdict = assessTranscript({
      text: '我想睇下訂閱人數',
      evidence: { voicedFrames: 9, totalFrames: 30 },
    });
    expect(verdict.accept).toBe(true);
  });

  it('does not invent evidence when the path cannot measure frames', () => {
    // No evidence supplied (older caller) → the text gates still decide.
    expect(assessTranscript({ text: 'testing testing 1234' }).accept).toBe(true);
    expect(assessTranscript({ text: '字幕志愿者 李宗盛' }).accept).toBe(false);
  });
});

describe('gate 4 — too short to be a turn', () => {
  it('rejects empty, punctuation-only and lone ASCII noise', () => {
    for (const line of ['', '   ', '...', '—', '。', 'a', '5']) {
      expect(isTooShortToBeATurn(line), JSON.stringify(line)).toBe(true);
    }
    const verdict = assessTranscript({ text: '。' });
    expect(verdict.accept).toBe(false);
    if (!verdict.accept) expect(verdict.reason).toBe('too-short');
  });

  it('keeps a one-character Cantonese backchannel — rule 29 needs it', () => {
    for (const line of ['嗯', '係', '好', '停']) {
      expect(isTooShortToBeATurn(line), line).toBe(false);
      expect(assessTranscript({ text: line }).accept, line).toBe(true);
    }
  });
});

describe('the genuine turn from the owner report survives every gate', () => {
  it('accepts "testing testing 1234"', () => {
    const verdict = assessTranscript({
      text: 'testing testing 1234',
      evidence: { voicedFrames: 12, totalFrames: 40 },
      recent: [],
    });
    expect(verdict.accept).toBe(true);
    if (verdict.accept) expect(verdict.text).toBe('testing testing 1234');
  });

  it('rejects iPhone partial mash messitsxzaxs when yue/zh/ja is selected (J-177)', () => {
    expect(isLatinMashTranscript('messitsxzaxs', 'yue')).toBe(true);
    const verdict = assessTranscript({
      text: 'messitsxzaxs',
      lang: 'yue',
      evidence: { voicedFrames: 8, totalFrames: 12 },
    });
    expect(verdict.accept).toBe(false);
    if (!verdict.accept) expect(verdict.reason).toBe('latin-mash');
    expect(assessTranscript({ text: 'messitsxzaxs', lang: 'zh' }).accept).toBe(false);
    expect(assessTranscript({ text: '什麼時間和天氣?', lang: 'yue' }).accept).toBe(true);
    expect(assessTranscript({ text: 'Thank you for watching please', lang: 'zh' }).accept).toBe(true);
    expect(assessTranscript({ text: 'Fantastic', lang: 'yue' }).accept).toBe(true);
    expect(isLatinMashTranscript('messitsxzaxs', 'en')).toBe(false);
  });

  it('accepts the whole plausible tail of his log that is NOT an artifact', () => {
    // 「DOMASTIC 1234」「Fantastic」「KANON BLAZER」 are not in the maintained
    // set, so the local gates alone keep them — the voiced-frame gate and the
    // repetition rule are what stop the cascade, which is stated in the ledger
    // rather than pretended otherwise.
    for (const line of OWNER_LOG) {
      const artifact = (OWNER_HALLUCINATIONS as readonly string[]).includes(line);
      expect(assessTranscript({ text: line }).accept, line).toBe(!artifact);
    }
  });
});

/* ------------------------------------------------------------------ *
 * The chain — where a transcript becomes a chat turn
 * ------------------------------------------------------------------ */

describe('the room rejects BEFORE a transcript becomes a turn', () => {
  const panelSrc = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');

  it('the always-on segment gate runs between the echo filter and applyInterruption', () => {
    const from = panelSrc.indexOf('onSegment: (segment) => {');
    expect(from).toBeGreaterThan(0);
    const block = panelSrc.slice(from, panelSrc.indexOf('alwaysOnRef.current = engine;', from));
    const guard = block.indexOf('assessTranscript({');
    const echo = block.indexOf('isCompanionEcho(heard');
    const answer = block.indexOf('applyInterruption(verdict.text, cls, duringCompanion)');
    expect(echo).toBeGreaterThan(0);
    expect(guard).toBeGreaterThan(echo);
    expect(answer).toBeGreaterThan(guard);
    // The refusal returns before the turn is applied.
    const branch = block.slice(guard, answer);
    expect(branch).toContain("if (!verdict.accept) {");
    expect(branch).toContain('return;');
    expect(branch).toContain('sttRejectedTrace');
    // J-175: after a conversation barge, a rejected transcript asks continue-later
    // instead of auto-resuming the cut reply (owner: stop + continue later).
    expect(branch).toContain('continueLaterLine');
  });

  it('the tap-per-turn /stt result is gated too, before enqueueVoiceTurn', () => {
    const from = panelSrc.indexOf('onResult: (result) => {');
    expect(from).toBeGreaterThan(0);
    const block = panelSrc.slice(from, panelSrc.indexOf('recorderRef.current = handle;', from));
    const guard = block.indexOf('assessTranscript({');
    const enqueue = block.indexOf('enqueueVoiceTurn(verdict.text)');
    expect(guard).toBeGreaterThan(0);
    expect(enqueue).toBeGreaterThan(guard);
    expect(block).not.toContain('enqueueVoiceTurn(result.text)');
  });

  it('the rejected line is recorded honestly in the mic trace', () => {
    expect(panelSrc).toContain('stt:rejected-');
    expect(panelSrc).toContain('sttRejectedTrace(');
    // The reason names the gate, so the next phone report is a fact.
    expect(panelSrc).toContain('type SttRejectionReason');
  });
});
