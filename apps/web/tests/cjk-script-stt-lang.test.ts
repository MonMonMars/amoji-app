/**
 * J-164 helpers remain; J-178: selected-locale STT hints (yue stays yue).
 * Worker must not remap Cantonese to Whisper `zh` — that produced Mandarin
 * captions. Raw transcript still feeds caption + LLM (no S2T refine hop).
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
import { languageHint, transcriptFromJson } from '../lib/speech-to-text';
import { sttRequestLang } from '../lib/stt-language';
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

  it('Whisper language hint passes selected locale (Worker asks yue, not zh)', () => {
    expect(languageHint('yue')).toBe('yue');
    expect(languageHint('zh')).toBe('zh');
    expect(languageHint('en')).toBe('en');
    expect(languageHint('ja')).toBe('ja');
    expect(languageHint(undefined)).toBe('auto');
    expect(sttRequestLang('yue')).toBe('yue');
  });

  it('does not rewrite a Mandarin Whisper string into Cantonese on the client', () => {
    // Owner: show what the user said. If Whisper returned 今天什麼天氣?, the
    // caption stays that string — no 咩/什麼 polish hop.
    expect(transcriptFromJson({ text: '今天什麼天氣?' })).toBe('今天什麼天氣?');
  });

  it('asks the LLM for Traditional Chinese replies when zh is selected', () => {
    const block = languageBlock('zh');
    expect(block).toMatch(/繁體/);
    expect(block).not.toMatch(/简体中文/);
  });

  it('labels the zh language card as 繁體中文', () => {
    expect(LANGS.find((l) => l.id === 'zh')?.native).toBe('繁體中文');
  });

  it('keeps a clause-pause window while J-198 overlaps STT with the tail', () => {
    // J-198: 1 200 ms commit trail (was 1 800) + 500 ms speculative settle.
    expect(VAD_END_MS).toBe(1_200);
    expect(MIC_SILENCE_MS).toBe(1_000);
  });
});
