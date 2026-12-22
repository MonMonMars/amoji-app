/**
 * J-198 — owner phone report 2026-12-21 on r2026-12-21.512:
 *  1. Rule 49: a reply offered 「Michael Jackson嘅經典歌曲《Billie Jean》」.
 *  2. Rule 39/40: spoken 「今日係咩天氣？」 captioned as 「今天是什么天气?」.
 *  3. Rule 47: loading words must never leak into captions/history.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { restoreYueHeardCaption } from '../lib/yue-heard-caption';
import {
  commercialSongRefusalLine,
  guardCommercialSongReply,
  isCommercialSongAsk,
  isCommercialSongOffer,
} from '../lib/music-copyright';
import { serveCompanionLocalTurn } from '../lib/companion-local-asks';
import { COMPANION_MODALITY_RULES } from '../lib/self-modality';
import { isLoadingCaptionLine } from '../lib/chat-turn-log';
import { WAITING_BANKS } from '../lib/waiting-phase';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('J-198 heard caption stays spoken Cantonese, never Mandarin', () => {
  it('restores the owner weather question and its Whisper paraphrases', () => {
    expect(restoreYueHeardCaption('今天是什么天气?', 'yue')).toBe('今日係咩天氣？');
    expect(restoreYueHeardCaption('今天是什么天气？', 'yue')).toBe('今日係咩天氣？');
    expect(restoreYueHeardCaption('今天天气怎么样?', 'yue')).toBe('今日天氣點樣？');
    expect(restoreYueHeardCaption('今天天气如何？', 'yue')).toBe('今日天氣點樣？');
    expect(restoreYueHeardCaption('现在是什么天气', 'yue')).toBe('而家係咩天氣？');
    expect(restoreYueHeardCaption('今日係咩天氣？', 'yue')).toBe('今日係咩天氣？');
  });

  it('restores general Whisper Mandarin wording to Cantonese in yue mode', () => {
    expect(restoreYueHeardCaption('可不可以解释一下?', 'yue')).toBe('可唔可以解釋一下？');
    expect(restoreYueHeardCaption('你有没有看到我的手机?', 'yue')).toBe('你有冇睇到我嘅手機？');
    expect(restoreYueHeardCaption('我的名字是什么?', 'yue')).toBe('我嘅名字係咩？');
    const explain = restoreYueHeardCaption('可不可以解释一下这个是什么?', 'yue');
    expect(explain).toContain('可唔可以解釋');
    expect(explain).not.toContain('可不可以');
    expect(explain).not.toContain('什么');
    expect(restoreYueHeardCaption('今天冷不冷?', 'yue')).toBe('今日冷唔冷？');
  });

  it('does not touch non-yue, English, or already-Cantonese captions', () => {
    expect(restoreYueHeardCaption('今天是什么天气?', 'zh')).toBe('今天是什么天气?');
    expect(restoreYueHeardCaption('可不可以解释一下?', 'zh')).toBe('可不可以解释一下?');
    expect(restoreYueHeardCaption('What colour are your eyes?', 'yue')).toBe('What colour are your eyes?');
    expect(restoreYueHeardCaption('你好嗎？', 'yue')).toBe('你好嗎？');
    expect(restoreYueHeardCaption('我今日好開心！', 'yue')).toBe('我今日好開心！');
    expect(restoreYueHeardCaption('你隻眼係咩顏色？', 'yue')).toBe('你隻眼係咩顏色？');
  });

  it('keeps restoration on the heard STT seams, not typed captions', () => {
    expect(read('lib/speech-to-text.ts')).toContain('restoreYueHeardCaption(text, opts.lang)');
    expect(read('lib/listen.ts')).toContain('restoreYueHeardCaption(finalText, lang)');
    expect(read('lib/caption-commit.ts')).not.toContain('restoreYueHeardCaption');
  });
});

describe('J-198 Rule 49 commercial music hard guard', () => {
  it('detects commercial artists and hit titles as song asks, not ordinary mentions', () => {
    for (const ask of [
      '可唔可以播 Billie Jean？',
      'play Billie Jean',
      'play a Michael Jackson song',
      '我可以聽 Michael Jackson 嗎？',
      'play Shape of You',
      '播首周杰倫嘅歌',
      'play a Taylor Swift song',
      'can you play a song by Random Band',
      '播 Random Band 嘅歌',
    ]) {
      expect(isCommercialSongAsk(ask), ask).toBe(true);
    }
    // Ordinary mentions and original song asks must not be refused.
    expect(isCommercialSongAsk('Do you like Michael Jackson?')).toBe(false);
    expect(isCommercialSongAsk('你鍾意 Michael Jackson 嗎？')).toBe(false);
    expect(isCommercialSongAsk('sing a song about gravity')).toBe(false);
    expect(isCommercialSongAsk('sing a happy birthday song')).toBe(false);
    expect(isCommercialSongAsk('播放一首關於彩虹嘅原創歌')).toBe(false);
    expect(isCommercialSongAsk('你身高是多少？')).toBe(false);
  });

  it('refuses a commercial song ask locally in the selected language', () => {
    const ask = '可唔可以播 Billie Jean 呀？';
    const yue = serveCompanionLocalTurn({ text: ask, lang: 'yue', characterId: 'a274-maidswimsuitcosplay' });
    expect(yue?.kind).toBe('commercial-song');
    expect(yue?.line).toContain('版權');
    expect(yue?.line).toContain('原創歌');
    expect(yue?.line.toLowerCase()).not.toContain('billie');
    expect(yue?.line.toLowerCase()).not.toContain('jackson');

    const en = serveCompanionLocalTurn({ text: 'play Billie Jean', lang: 'en', characterId: 'a274-maidswimsuitcosplay' });
    expect(en?.kind).toBe('commercial-song');
    expect(en?.line.toLowerCase()).toContain('copyright');
    expect(en?.line.toLowerCase()).not.toContain('billie');

    const zh = serveCompanionLocalTurn({ text: '可以播Billie Jean吗？', lang: 'zh', characterId: 'a274-maidswimsuitcosplay' });
    expect(zh?.kind).toBe('commercial-song');
    expect(zh?.line).toContain('版權');
    expect(zh?.line).toContain('原創歌');

    const ja = serveCompanionLocalTurn({ text: 'Billie Jeanを再生して', lang: 'ja', characterId: 'a274-maidswimsuitcosplay' });
    expect(ja?.kind).toBe('commercial-song');
    expect(ja?.line).toContain('著作権');
    expect(ja?.line).not.toContain('Billie');
  });

  it('scrubs the exact owner-reported LLM promise and any commercial offer', () => {
    const ownerQuote = '我可以播一首Michael Jackson嘅經典歌曲《Billie Jean》俾你聽。';
    expect(isCommercialSongOffer(ownerQuote)).toBe(true);
    const yue = guardCommercialSongReply(ownerQuote, { lang: 'yue', characterId: 'a274-maidswimsuitcosplay' });
    expect(yue).toContain('版權');
    expect(yue).toContain('原創歌');
    expect(yue).not.toContain('Michael Jackson');
    expect(yue).not.toContain('Billie Jean');

    for (const reply of [
      'I can play Billie Jean by Michael Jackson for you.',
      '我可以播《晴天》俾你聽。',
      '我可以播一首周杰倫嘅《七里香》俾你聽。',
      'I can play a song by Taylor Swift.',
      '我可以播一首你喜歡嘅經典金曲俾你聽。',
    ]) {
      expect(isCommercialSongOffer(reply), reply).toBe(true);
      const safe = guardCommercialSongReply(reply, { lang: 'yue', characterId: 'a274-maidswimsuitcosplay' });
      expect(safe).toContain('版權');
      expect(safe).not.toMatch(/billie|jackson|周杰倫|七里香|taylor swift|晴天/i);
    }
    const enSafe = guardCommercialSongReply('I can play Michael Jackson for you.', { lang: 'en' });
    expect(enSafe.toLowerCase()).toContain('copyrighted');
    expect(enSafe.toLowerCase()).not.toContain('michael jackson');
  });

  it('leaves compliant refusals and ordinary replies untouched', () => {
    const refusal = commercialSongRefusalLine('a274-maidswimsuitcosplay', 'yue');
    expect(guardCommercialSongReply(refusal, { lang: 'yue' })).toBe(refusal);
    expect(commercialSongRefusalLine('a274-maidswimsuitcosplay', 'en').toLowerCase()).toContain('copyright');
    for (const ok of [
      '我今日好開心，我哋傾吓偈啦。',
      '我可以唱一首關於彩虹嘅原創歌俾你聽。',
      '我對眼係藍色。',
      '我可以播資料庫入面嘅原創歌，例如：啦～啦～啦～，今日見到你，真開心呀。',
    ]) {
      expect(isCommercialSongOffer(ok), ok).toBe(false);
      expect(guardCommercialSongReply(ok, { lang: 'yue' }), ok).toBe(ok);
    }
  });

  it('prompt forbids commercial music without naming any commercial title or artist', () => {
    expect(COMPANION_MODALITY_RULES).toContain('copyrighted commercial song');
    expect(COMPANION_MODALITY_RULES).toMatch(/never name, offer, or promise/i);
    expect(COMPANION_MODALITY_RULES).not.toMatch(/michael\s*jackson|billie\s*jean|taylor\s*swift|beatles|周杰倫/i);
  });

  it('wires the hard guard into every reply seam (stream, final, server, local)', () => {
    expect(read('lib/client-chat.ts')).toContain('guardCommercialSongReply');
    expect(read('lib/llm.ts')).toContain('guardCommercialSongReply');
    expect(read('app/api/chat/route.ts')).toContain('guardCommercialSongReply');
    expect(read('components/ChatPanel.tsx')).toContain('guardCommercialSongReply');
    expect(read('lib/companion-local-asks.ts')).toContain('commercialSongRefusalLine');
  });
});

describe('J-198 Rule 47 loading words stay out of chat history and captions', () => {
  it('filters every waiting-bank line and renders no visible loading text', () => {
    for (const action of ['search', 'think'] as const) {
      for (const locale of ['en', 'yue', 'zh', 'ja'] as const) {
        for (const stage of WAITING_BANKS[action][locale]) {
          for (const line of stage) expect(isLoadingCaptionLine(line), line).toBe(true);
        }
      }
    }
    const wait = read('components/ChatWaitStatus.tsx');
    expect(wait).toContain('aria-label={label');
    expect(wait).not.toMatch(/>\s*\{label\}/);
    // ChatPanel never displays wait filler as caption/history rows.
    const panel = read('components/ChatPanel.tsx');
    expect(panel).toContain('isLoadingCaptionLine(line)');
  });
});
