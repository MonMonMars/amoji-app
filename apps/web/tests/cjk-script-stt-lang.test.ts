/**
 * J-164 helpers remain; J-170 / Bible 39 softens the user-transcript path:
 * raw STT (no S2T refine), no wrong-language drop, Whisper hint = auto for yue/zh.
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
import { languageHint } from '../lib/speech-to-text';
import { VAD_END_MS } from '../lib/voice-activity';
import { MIC_SILENCE_MS } from '../lib/mic-state';

describe('CJK script helpers (available, not forced on STT)', () => {
  it('marks yue and zh as Traditional languages', () => {
    expect(wantsTraditionalScript('yue')).toBe(true);
    expect(wantsTraditionalScript('zh')).toBe(true);
    expect(wantsTraditionalScript('en')).toBe(false);
  });

  it('toTraditional / preferSelectedScript still convert when called', () => {
    expect(toTraditional('谢谢观看')).toBe('謝謝觀看');
    expect(preferSelectedScript('我喜欢这首歌', 'zh')).toBe('我喜歡這首歌');
    expect(preferSelectedScript('hello', 'en')).toBe('hello');
  });

  it('isWrongLanguageForSelection still detects Latin-heavy under zh (detector only)', () => {
    expect(isWrongLanguageForSelection('Thank you for watching', 'zh')).toBe(true);
    expect(isWrongLanguageForSelection('我想食飯', 'yue')).toBe(false);
  });
});

describe('J-170 raw STT feed (Bible 39)', () => {
  it('does not reject English under zh — feed his words', () => {
    const v = assessTranscript({
      text: 'Thank you for watching please',
      lang: 'zh',
      evidence: { voicedFrames: 8, totalFrames: 12 },
    });
    expect(v.accept).toBe(true);
    if (v.accept) expect(v.text).toMatch(/Thank you/i);
  });

  it('Whisper language hint is auto for yue/zh (no forced Mandarin)', () => {
    expect(languageHint('yue')).toBe('auto');
    expect(languageHint('zh')).toBe('auto');
    expect(languageHint('en')).toBe('en');
    expect(languageHint('ja')).toBe('ja');
  });

  it('asks the LLM for Traditional Chinese replies when zh is selected', () => {
    const block = languageBlock('zh');
    expect(block).toMatch(/繁體/);
    expect(block).not.toMatch(/简体中文/);
  });

  it('labels the zh language card as 繁體中文', () => {
    expect(LANGS.find((l) => l.id === 'zh')?.native).toBe('繁體中文');
  });

  it('lengthens the always-on end silence so a clause pause is not a cut (J-173)', () => {
    expect(VAD_END_MS).toBe(1_800);
    expect(MIC_SILENCE_MS).toBe(1_500);
  });
});
