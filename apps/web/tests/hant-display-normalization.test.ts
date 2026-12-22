import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  fitUiScript,
  preferSelectedScript,
  toHant,
  toTraditional,
} from '../lib/cjk-script';
import { fitAssistantReply } from '../lib/spoken-lang';
import { LANGS, STRINGS, t, type StrKey } from '../lib/prefs';
import { languageBlock } from '../lib/llm';
import { localFallbackReply } from '../lib/client-chat';
import { brainFailureLine, brainFailureNote } from '../lib/reply-failure';
import { demoPhaseLabel, demoPhasePrompt } from '../lib/demo-phase';
import { micIssueCopy } from '../lib/mic-recovery';
import { creditsDoc } from '../lib/credits';
import { starSceneCopy } from '../lib/star-scene';
import { introText } from '../lib/character-intro';
import { taglineFor } from '../lib/cast-japanese-names';
import {
  railDanceAria,
  railDanceNote,
  railFailedNote,
  railFallbackAria,
  railFallbackNote,
} from '../lib/music-rail-text';
import {
  formatTopicSuggestionLine,
  pickTopicSuggestions,
} from '../lib/topic-suggestions';
import { pickPerformanceClip, clipLabel } from '../lib/performance-clips';
import { edgeSampleText } from '../lib/voice-catalog';
import { greetingText } from '../lib/voice-clips';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

/** A string rendered through toHant() must be a fixed point (no Simplified
 *  glyphs, no rare OpenCC variants like 祕/喫/裏 that product HK usage rejects). */
function expectHant(text: string, label = text) {
  expect(toHant(text), `${label}: leaked non-Hant text`).toBe(text);
}

describe('J-201 Traditional Chinese display normalization (zh / yue)', () => {
  it('labels the Chinese language option 繁體中文', () => {
    expect(LANGS.find((l) => l.id === 'zh')?.native).toBe('繁體中文');
    expect(LANGS.find((l) => l.id === 'yue')?.native).toBe('廣東話');
  });

  it('t() renders every zh UI string in Traditional script (no Simplified leak)', () => {
    for (const key of Object.keys(STRINGS) as StrKey[]) {
      const zh = t('zh', key);
      expectHant(zh, `t('zh', '${key}')`);
      // en / ja are untouched by the zh script fit.
      expect(t('en', key)).toBe(STRINGS[key].en);
      expect(t('ja', key)).toBe(STRINGS[key].ja);
    }
  });

  it('t() covers loading, error, retry and settings labels', () => {
    for (const key of [
      'statusThinking',
      'reloadOutOfDate',
      'reloadOutOfDateAction',
      'micOff',
      'micOpening',
      'sendBtn',
      'settings',
    ] as StrKey[]) {
      expectHant(t('zh', key), key);
    }
    expect(t('zh', 'statusThinking')).toBe('正在想…');
    expect(t('zh', 'reloadOutOfDateAction')).toBe('重新載入');
  });

  it('preferSelectedScript converts STT captions to Traditional without translating Cantonese', () => {
    expect(preferSelectedScript('今天是什么天气?', 'zh')).toBe('今天是什麼天氣?');
    expect(preferSelectedScript('我说好,听不听到我说话?', 'zh')).toBe('我說好,聽不聽到我說話?');
    // Script conversion only — yue captions keep the speaker's exact words.
    expect(preferSelectedScript('今天是什么天气?', 'yue')).toBe('今天是什麼天氣?');
    expect(preferSelectedScript('可不可以解释一下', 'yue')).toBe('可不可以解釋一下');
    expect(preferSelectedScript('hello', 'en')).toBe('hello');
    expect(preferSelectedScript('こんにちは', 'ja')).toBe('こんにちは');
  });

  it('speech-to-text returns captions through preferSelectedScript', () => {
    const src = read('lib/speech-to-text.ts');
    expect(src).toContain("import { preferSelectedScript } from './cjk-script'");
    expect(src).toContain('preferSelectedScript(recovered, opts.lang)');
  });

  it('ChatPanel runs captions and assistant lines through the script seam', () => {
    const src = read('components/ChatPanel.tsx');
    expect(src).toContain('preferSelectedScript(');
    expect(src).toContain('fitAssistantReply(');
  }, 30_000);

  it('fitAssistantReply converts zh and yue assistant lines to Traditional, leaves en/ja alone', () => {
    expect(fitAssistantReply('今天天气很晴朗，听听到吗？', 'zh')).toBe('今天天氣很晴朗，聽聽到嗎？');
    expectHant(fitAssistantReply('今天天气很晴朗，听听到吗？', 'zh'));
    expectHant(fitAssistantReply('今天天气很晴朗，听听到吗？', 'yue'));
    expect(fitAssistantReply('hello there', 'en')).toBe('hello there');
    expect(fitAssistantReply('こんにちは', 'ja')).toBe('こんにちは');
  });

  it('local fallback and failure copy are Traditional for zh', () => {
    const out = localFallbackReply('今天是什么天气?', 'zh', 'unreachable');
    expectHant(out.reply);
    const line = brainFailureLine('zh');
    const note = brainFailureNote('zh');
    expectHant(line);
    expectHant(note);
    expect(line).toContain('語言模型');
    expect(note).toContain('連接');
  });

  it('LLM system prompt requires Traditional Chinese for zh', () => {
    const block = languageBlock('zh');
    expect(block).toContain('Traditional Chinese');
    expect(block).toContain('繁體中文');
    expect(block).toContain('絕不可以用簡化字');
    expectHant(block);
  });

  it('phase buttons, mic recovery, credits, star scene, intros and rail copy are Traditional', () => {
    expect(demoPhaseLabel('weather', 'zh')).toBe('天氣');
    expectHant(demoPhasePrompt('weather', 'zh', 0));
    expectHant(demoPhasePrompt('news', 'zh', 0));

    const mic = micIssueCopy('no-speech-api', 'zh', {
      apple: false,
      standalone: false,
      platform: 'other',
    });
    expectHant(mic.title);
    expectHant(mic.body);
    for (const step of mic.steps) expectHant(step);

    const credits = creditsDoc('zh');
    for (const value of [
      credits.title,
      credits.intro,
      credits.modelsHeading,
      credits.fallbackHeading,
      credits.cc0Heading,
      credits.cc0Body,
      credits.back,
      credits.workLabel,
      credits.byLabel,
      credits.licenseLabel,
      credits.sourceLabel,
    ]) {
      expectHant(value);
    }

    const star = starSceneCopy('zh');
    expectHant(star.title);
    expectHant(star.mode);
    expectHant(star.hint);

    expectHant(introText('Mochi', '海邊的貓', 'zh'));
    expectHant(introText('Jun', '圖書館裡的貓', 'zh'));
    expectHant(taglineFor({
      id: 'x',
      name: 'Yumi',
      tagline: { zh: '今天想和你一起看海', en: 'Today I want to watch the sea with you' },
    }, 'zh'));

    expectHant(railDanceNote('zh'));
    expectHant(railFallbackNote('zh', 'Ocean'));
    expectHant(railFailedNote('zh'));
    expectHant(railDanceAria('zh'));
    expectHant(railFallbackAria('zh', 'Ocean'));
  });

  it('topic suggestions, song labels and voice samples are Traditional for zh', () => {
    expectHant(formatTopicSuggestionLine('zh', pickTopicSuggestions('zh', 1, 3), '不用急，挑个你喜欢的就好：'));
    const song = pickPerformanceClip({ kind: 'song', gender: 'male', lang: 'zh', n: 0 });
    expectHant(clipLabel(song, 'zh'));
    expect(clipLabel(song, 'zh')).toContain('男聲');
    expectHant(edgeSampleText('zh'));
    expectHant(greetingText('zh', 'nice'));
    expect(greetingText('zh', 'nice')).toBe('很高興認識你。');
  });

  it('HK usage restores natural characters rather than rare OpenCC variants', () => {
    expect(toHant('放松')).toBe('放鬆');
    expect(toHant('里里面')).toBe('裡裡面');
    expect(toHant('这里有一只猫')).toBe('這裡有一隻貓');
    expect(fitUiScript('今天天气不错', 'en')).toBe('今天天气不错');
    expect(toTraditional('听')).toBe('聽');
  });
});
