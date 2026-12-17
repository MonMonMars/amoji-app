/**
 * J-164 — Traditional script + reject English when Chinese is selected.
 */
import { describe, expect, it } from 'vitest';
import {
  isWrongLanguageForSelection,
  preferSelectedScript,
  toTraditional,
  wantsTraditionalScript,
} from '../lib/cjk-script';
import { assessTranscript } from '../lib/stt-guard';
import { languageBlock } from '../lib/llm';
import { LANGS } from '../lib/prefs';
import { VAD_END_MS } from '../lib/voice-activity';
import { MIC_SILENCE_MS } from '../lib/mic-state';

describe('J-164 script + language fit', () => {
  it('marks yue and zh as Traditional languages', () => {
    expect(wantsTraditionalScript('yue')).toBe(true);
    expect(wantsTraditionalScript('zh')).toBe(true);
    expect(wantsTraditionalScript('en')).toBe(false);
  });

  it('converts Whisper Simplified into Traditional for yue/zh', () => {
    expect(toTraditional('谢谢观看')).toBe('謝謝觀看');
    expect(preferSelectedScript('我喜欢这首歌', 'zh')).toBe('我喜歡這首歌');
    expect(preferSelectedScript('我喜欢这首歌', 'yue')).toBe('我喜歡這首歌');
    expect(preferSelectedScript('hello', 'en')).toBe('hello');
  });

  it('rejects mostly-English transcripts when Chinese is selected', () => {
    expect(isWrongLanguageForSelection('Thank you for watching', 'zh')).toBe(true);
    expect(isWrongLanguageForSelection('hello world today', 'yue')).toBe(true);
    expect(isWrongLanguageForSelection('我想食飯', 'yue')).toBe(false);
    expect(isWrongLanguageForSelection('Thank you for watching', 'en')).toBe(false);
  });

  it('assessTranscript names wrong-language for English under zh', () => {
    const v = assessTranscript({
      text: 'Thank you for watching please',
      lang: 'zh',
      evidence: { voicedFrames: 8, totalFrames: 12 },
    });
    expect(v.accept).toBe(false);
    if (!v.accept) expect(v.reason).toBe('wrong-language');
  });

  it('asks the LLM for Traditional Chinese, never Simplified', () => {
    const block = languageBlock('zh');
    expect(block).toMatch(/繁體/);
    expect(block).not.toMatch(/简体中文/);
  });

  it('labels the zh language card as 繁體中文', () => {
    expect(LANGS.find((l) => l.id === 'zh')?.native).toBe('繁體中文');
  });

  it('lengthens the always-on end silence so a clause pause is not a cut', () => {
    expect(VAD_END_MS).toBe(1_200);
    expect(MIC_SILENCE_MS).toBe(1_000);
  });
});
