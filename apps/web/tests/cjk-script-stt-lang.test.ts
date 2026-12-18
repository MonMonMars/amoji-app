/**
 * J-164 helpers remain; J-175 restores selected-locale STT hints (yue/zh → Worker)
 * so Cantonese is not left as bare auto → Mandarin. Raw transcript still feeds
 * caption + LLM (Bible 39 — no S2T refine hop).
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

  it('Whisper language hint passes selected locale (Worker maps yue→zh)', () => {
    expect(languageHint('yue')).toBe('yue');
    expect(languageHint('zh')).toBe('zh');
    expect(languageHint('en')).toBe('en');
    expect(languageHint('ja')).toBe('ja');
    expect(languageHint(undefined)).toBe('auto');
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
