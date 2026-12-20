/**
 * J-182 — iPhone caption onset, partial:spoke trace, Cantonese reply,
 * hear-check, loading captions. Owner phone after live `.497`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { commitHeardCaption } from '../lib/caption-commit';
import { isCantHearComplaint } from '../lib/cant-hear';
import { isLoadingCaptionLine } from '../lib/chat-turn-log';
import {
  MIC_PCM_PREROLL_MS,
  pcmChunksPeak,
  trimPcmChunksToMs,
} from '../lib/mic-capture-gain';
import { replyLooksNonsense } from '../lib/reply-sanity';
import { deniesOwnVoice } from '../lib/self-modality';

const ROOT = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');

describe('J-182 caption commit is the raw STT string', () => {
  it('keeps the first word and does not rewrite Cantonese', () => {
    expect(commitHeardCaption('  你的身高是多少？  ')).toBe('你的身高是多少？');
    expect(commitHeardCaption('你聽唔聽到我講嘢？')).toBe('你聽唔聽到我講嘢？');
    expect(commitHeardCaption('你可唔可以講個笑話俾我聽？')).toBe('你可唔可以講個笑話俾我聽？');
  });
});

describe('J-182 PCM preroll keeps the onset', () => {
  it('covers the VAD start window', () => {
    expect(MIC_PCM_PREROLL_MS).toBeGreaterThanOrEqual(300);
  });

  it('trims from the front and keeps the newest samples', () => {
    const chunks = [new Float32Array([0.1, 0.2, 0.3, 0.4, 0.5, 0.6])];
    trimPcmChunksToMs(chunks, 6, 500); // 6 Hz * 0.5 s = 3 samples
    const kept = chunks.flatMap((c) => Array.from(c));
    expect(kept).toHaveLength(3);
    expect(kept[0]).toBeCloseTo(0.4, 5);
    expect(kept[1]).toBeCloseTo(0.5, 5);
    expect(kept[2]).toBeCloseTo(0.6, 5);
    expect(pcmChunksPeak(chunks)).toBeCloseTo(0.6, 5);
  });

  it('always-on starts a segment from preroll, not a wipe', () => {
    const always = read('lib/mic-always-on.ts');
    expect(always).toContain('bufferedPeak');
    expect(always).toContain('startSegment');
    expect(always).toMatch(/pcmPeak > 0 \? pcmPeak/);
    const begin = always.slice(always.indexOf('function beginSegment'), always.indexOf('function beginSegment') + 900);
    expect(begin).toContain('if (recordTap.startSegment) recordTap.startSegment()');
  });

  it('takeWav stays capturing so the next onset is already buffered', () => {
    const tap = read('lib/mic-capture-gain.ts');
    expect(tap).toContain('MIC_PCM_PREROLL_MS');
    expect(tap).toContain('startSegment()');
    const takeAt = tap.indexOf('takeWav() {');
    const take = tap.slice(takeAt, tap.indexOf('disconnect()', takeAt));
    expect(take).toContain('h.capturing = true');
    expect(take).not.toContain('h.capturing = false');
    expect(take).not.toContain('onPause');
  });
});

describe('J-182 partial:spoke marks, it does not close the turn', () => {
  it('ChatPanel marks the partial and lets the final rule close the line', () => {
    const chat = read('components/ChatPanel.tsx');
    const start = chat.indexOf('onPartial: (partial) =>');
    const end = chat.indexOf('onSegment: (segment) => {', start);
    const block = chat.slice(start, end);
    expect(block).toContain("markMicTrace(\n            'partial:spoke'");
    expect(block).not.toContain("recordMicTrace(\n            'partial:spoke'");
    expect(chat).toContain('commitHeardCaption(partialVerdict.text)');
    expect(chat).toContain('commitHeardCaption(verdict.text)');
  });
});

describe('J-182 Cantonese reply and hearing', () => {
  it('rejects the owner Mandarin replies under yue', () => {
    expect(
      replyLooksNonsense('中野 由紀子 作为一个数字伴侣 我没有身体 所以没有身高', {
        language: 'yue',
        lastUser: '你的身高是多少？',
      }),
    ).toBe(true);
    expect(
      replyLooksNonsense('我明白，我现在能通过文字听到你。', {
        language: 'yue',
        lastUser: '你不聽到我講話',
      }),
    ).toBe(true);
  });

  it('catches the text-only hearing claim', () => {
    expect(deniesOwnVoice('我明白，我现在能通过文字听到你。')).toBe(true);
  });

  it('does not treat 「你聽唔聽到我講嘢？」 as a can\'t-hear complaint', () => {
    expect(isCantHearComplaint('你聽唔聽到我講嘢？')).toBe(false);
    expect(isCantHearComplaint('你不聽到我講話')).toBe(false);
    expect(isCantHearComplaint('聽唔到')).toBe(true);
  });
});

describe('J-182 loading words stay off the chat box', () => {
  it('wait fillers are loading captions, and ChatPanel refuses to paint them', () => {
    expect(isLoadingCaptionLine('等我諗吓。')).toBe(true);
    expect(isLoadingCaptionLine('今日九龍有陽光。')).toBe(false);
    const chat = read('components/ChatPanel.tsx');
    expect(chat).toContain('isLoadingCaptionLine(line)');
  });
});
