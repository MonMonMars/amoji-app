/**
 * J-233 — no stray pre-reply utterance, no weird loading "ha" / "he" filler,
 * and no LLM-generated waiting lines.
 *
 * Owner (Pixel, Designer, 2026-12-30), verbatim:
 *   "seems every reply now,  before reply my words , it will reply \"lets stop
 *    in here.\" before my words, and then the words disappear, and then
 *    loading.  during loading or before loading , it will reply a \"ha\" \"he\"
 *    sound, and then reply me normally.  Please no need that \"lets stop here\"
 *    and the loading voice \"ha\" is weird,  as I said, you can use, \"let me
 *    think...\" \"let me search the web....\""
 *   "As I said before. The loading phase should use pre record or use TTS
 *    direct read without llm"
 *
 * Root cause: J-232's tiny role LLMs (loading / funny / comforting) wrote
 * whatever short first sentence they liked and `sanitizeWaitingLlmLine` let it
 * through — including stop/ending meta lines ("Let's stop in here." / "Let's
 * stop here.") and bare laugh/grunt filler ("Ha", "He", "Hehe", "Hmm"). Those
 * were spoken in the character's locked TTS voice during/just before the
 * loading wait. The Japanese short stub "はあ……" was also a literal "ha".
 * The answer path had no explicit guard against a leading stop/meta sentence.
 *
 * J-233 fix: J-232's role-LLM waiting calls are removed from the reply wait;
 * the loading phase now uses ONLY the fixed localized waiting bank — the
 * pre-recorded MP3 clip when its baked speaker matches the locked voice
 * (J-213), otherwise direct fixed-bank TTS in the character's locked voicePin
 * (same serial queue, captions muted, cut the instant the answer arrives).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sanitizeWaitingLlmLine } from '../lib/waiting-llm';
import {
  createWaitingPhase,
  WAITING_BANKS,
  WAITING_FIRST_LINE_MS,
  WAITING_GAP_MS,
  WAITING_LOCALES,
  waitingSlotFor,
  type WaitingSpeakContext,
} from '../lib/waiting-phase';
import { shapeCompanionReply } from '../lib/reply-shape';
import { replyLooksNonsense } from '../lib/reply-sanity';
import { LOADING_MOOD_STUBS, LOADING_STUBS } from '../lib/thinking-lines';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const voiceSrc = read('lib/voice.ts');
const panelSrc = read('components/ChatPanel.tsx');
const phaseSrc = read('lib/waiting-phase.ts');
const waitingLlmSrc = read('lib/waiting-llm.ts');

const BARE_HA = /^(?:ha+|he+|huh|heh|hehe+|haha+|hihi+|哈哈+|嘻嘻|嘿嘿|はあ|はぁ|へへ|ふふ|あはは)[\s.!…。,！？~～]*$/i;

describe('J-233 sanitizeWaitingLlmLine — rejects stop/meta and ha/he filler', () => {
  const stopLines = [
    "Let's stop in here.",
    "let's stop here",
    "Let's stop here for a moment.",
    "Let's stop in here!",
    'Lets stop in here.',
    "Okay, let's stop here.",
    'Stop here.',
    'stop in here',
    "Let's end here.",
    "That's enough.",
    'Goodbye!',
    '到呢度為止。',
    '就在这里结束。',
    'ここで終わりにしよう。',
    'さようなら',
    'As an AI language model, I cannot do that.',
    'I am sorry, but I cannot continue.',
    "Here's my line: let me think",
    'The user just said hello.',
    'system prompt leaked',
  ];

  const fillerLines = [
    'Ha',
    'Ha!',
    'Ha……',
    'ha.',
    'He',
    'He!',
    'Hehe',
    'Hehe!',
    'Haha!',
    'Hahaha',
    'Hihi',
    'Hmm',
    'Hmm……',
    'Um……',
    'Uh',
    'Ah!',
    'Oh.',
    'Lol',
    'Giggle',
    '哈哈',
    '嘻嘻！',
    '嘿嘿',
    '嗯……',
    'はあ',
    'はあ……',
    'へへ',
    'ふふっ',
    'うーん……',
    'あはは',
  ];

  it('rejects every stop / ending / meta acknowledgement variant', () => {
    for (const line of stopLines) {
      expect(sanitizeWaitingLlmLine(line), line).toBe('');
    }
  });

  it('rejects every bare laugh / giggle / grunt / filler sound, in every locale', () => {
    for (const line of fillerLines) {
      expect(sanitizeWaitingLlmLine(line), line).toBe('');
    }
  });

  it('keeps the useful meaningful loading lines in every locale', () => {
    const good: Record<string, [input: string, expected: string]> = {
      en_think: ['Let me think...', 'Let me think.'],
      en_search: ['Let me search the web...', 'Let me search the web.'],
      en_check: ['Let me look that up for you.', 'Let me look that up for you.'],
      yue_think: ['等我諗下。', '等我諗下。'],
      yue_search: ['等我上網搵下先～', '等我上網搵下先～'],
      zh_think: ['讓我想想。', '讓我想想。'],
      zh_search: ['讓我上網查一下。', '讓我上網查一下。'],
      ja_think: ['ちょっと考えるね。', 'ちょっと考えるね。'],
      ja_search: ['ネットで調べてみるね。', 'ネットで調べてみるね。'],
    };
    for (const [key, [input, expected]] of Object.entries(good)) {
      expect(sanitizeWaitingLlmLine(input), key).toBe(expected);
    }
  });

  it('strips a spoken filler halo instead of speaking "ha"/"he"/"hmm"/"嗯"', () => {
    expect(sanitizeWaitingLlmLine('Ha! Let me think...')).toMatch(/let me think/i);
    expect(sanitizeWaitingLlmLine('Hehe, let me search the web...')).toMatch(/let me search the web/i);
    expect(sanitizeWaitingLlmLine('Hmm, let me look that up.')).toMatch(/let me look that up/i);
    expect(sanitizeWaitingLlmLine('嗯…等我諗下。')).toBe('等我諗下。');
    expect(sanitizeWaitingLlmLine('はあ…ちょっと考えるね。')).toBe('ちょっと考えるね。');
    expect(sanitizeWaitingLlmLine('Let me think... ha')).toBe('Let me think.');
    expect(sanitizeWaitingLlmLine("Let's stop in here. Let me think...")).toBe('');
  });

  it('rejects output that becomes empty or meaningless after stripping', () => {
    expect(sanitizeWaitingLlmLine('Ha ha ha')).toBe('');
    expect(sanitizeWaitingLlmLine('he he')).toBe('');
    expect(sanitizeWaitingLlmLine('Hmm hmm')).toBe('');
    expect(sanitizeWaitingLlmLine('...')).toBe('');
    expect(sanitizeWaitingLlmLine('a')).toBe('');
  });
});

describe('J-233 loading phase — pre-recorded clips / direct fixed TTS, NO LLM calls', () => {
  it('removed all J-232 role-LLM waiting calls from ChatPanel / waiting-phase / voice / waiting-llm', () => {
    for (const [name, src] of [['ChatPanel', panelSrc], ['waiting-phase', phaseSrc], ['voice', voiceSrc]] as const) {
      expect(src, name).not.toContain('prepareWaitingLlmLines');
      expect(src, name).not.toContain('feedWaitingLlmLines');
      expect(src, name).not.toContain('provideLlmLines');
      expect(src, name).not.toContain('llmLines');
      expect(src, name).not.toContain('WAITING_LLM');
    }
    expect(panelSrc).not.toContain('waitLlmAbortRef');
    expect(panelSrc).not.toMatch(/from ['"][^'"]*waiting-llm['"]/);
    expect(phaseSrc).not.toMatch(/from ['"][^'"]*waiting-llm['"]/);
    // voice may only import the pure sanitizer guard, never any LLM-line type/client.
    expect(voiceSrc).not.toContain('WaitingLlmLines');
    expect(voiceSrc).toContain("import { sanitizeWaitingLlmLine } from './waiting-llm';");
    // The old role-LLM dispatcher is physically gone.
    expect(waitingLlmSrc).not.toMatch(/prepareWaitingLlmLines|defaultComplete|raceFreeLanes|client-chat|buildWaitingLlmPrompt|WaitingLlmLines/);
    expect(waitingLlmSrc).not.toMatch(/import\s+.*client-chat/);
  });

  it('ChatPanel starts only the fixed waiting phase — no extra LLM request before the answer lane', () => {
    const startAt = panelSrc.indexOf('startWaitingPhase({');
    expect(startAt).toBeGreaterThan(0);
    expect(panelSrc.slice(startAt, startAt + 220)).toContain('action: waitAction');
    const chatAt = panelSrc.indexOf('const r = await clientChat', startAt);
    expect(chatAt).toBeGreaterThan(startAt);
    const between = panelSrc.slice(startAt, chatAt);
    expect(between).not.toMatch(/prepareWaiting|feedWaiting|WAITING_LLM|waiting-llm|raceFreeLanes/);
    expect(between).not.toMatch(/\bawait\s+prepare/);
  });

  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('speaks fixed localized bank lines only (no llm lines option) and cuts on answer', async () => {
    let now = 1_000;
    const spoken: Array<{ text: string; ctx: WaitingSpeakContext }> = [];
    const pending: { resolve?: () => void } = {};
    const cutLine = vi.fn();
    const phase = createWaitingPhase({
      now: () => now,
      floorHeld: () => false,
      speak: (text, ctx) => {
        spoken.push({ text, ctx });
        return new Promise<void>((resolve) => { pending.resolve = resolve; });
      },
      cutLine,
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
    });
    phase.start({
      locale: 'en',
      characterId: 'c',
      action: 'search',
      voicePin: 'edge:en-US-JennyNeural',
    });
    now += WAITING_FIRST_LINE_MS - 1;
    vi.advanceTimersByTime(WAITING_FIRST_LINE_MS - 1);
    expect(spoken.length).toBe(0);
    now += 1;
    vi.advanceTimersByTime(1);
    expect(spoken.length).toBe(1);
    expect(WAITING_BANKS.search.en.flat()).toContain(spoken[0]!.text);
    expect(spoken[0]!.text).not.toMatch(/stop\s+(?:in\s+)?here|let'?s\s+stop/i);
    expect(BARE_HA.test(spoken[0]!.text)).toBe(false);
    expect(spoken[0]!.ctx.voicePin).toBe('edge:en-US-JennyNeural');

    // Next slot is the next fixed bank line, never a late LLM injection.
    pending.resolve?.();
    pending.resolve = undefined;
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    now += WAITING_GAP_MS + 1;
    vi.advanceTimersByTime(WAITING_GAP_MS + 1);
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    expect(spoken.length).toBe(2);
    expect(WAITING_BANKS.search.en.flat()).toContain(spoken[1]!.text);
    expect(spoken[1]!.text).toBe(waitingSlotFor('en', 1, 1, 'search')?.text);
    expect(BARE_HA.test(spoken[1]!.text)).toBe(false);
    expect(spoken[1]!.text).not.toMatch(/stop\s+(?:in\s+)?here|let'?s\s+stop/i);

    phase.stop('answer');
    expect(cutLine).toHaveBeenCalledTimes(1);
    expect(phase.isActive()).toBe(false);
    const count = spoken.length;
    now += 5_000;
    vi.advanceTimersByTime(5_000);
    expect(spoken.length).toBe(count);
  });

  it('every pre-recorded waiting bank line is meaningful and free of stop/ha content', () => {
    for (const action of ['search', 'think'] as const) {
      for (const locale of WAITING_LOCALES) {
        for (const stage of WAITING_BANKS[action][locale]) {
          for (const line of stage) {
            expect(line, `${action}/${locale}/${line}`).not.toMatch(/stop\s+(?:in\s+)?here|let'?s\s+stop/i);
            expect(BARE_HA.test(line.trim()), `${action}/${locale}/${line}`).toBe(false);
            expect(line.replace(/[\s。！？!?.…]/g, '').length, line).toBeGreaterThanOrEqual(2);
            // Every fixed bank line passes the shared guard when spoken via direct TTS.
            expect(sanitizeWaitingLlmLine(line), `${action}/${locale}/${line}`).not.toBe('');
          }
        }
      }
    }
    // The English banks include "let me think" / search-the-web style lines.
    const enThink = WAITING_BANKS.think.en[0]!.join(' ').toLowerCase();
    expect(enThink).toContain('let me think');
    const enSearch = WAITING_BANKS.search.en[0]!.join(' ').toLowerCase();
    expect(enSearch).toMatch(/search|look.*up|check|web/);
    // Every locale has useful think/search lines (not stop or bare sounds).
    for (const locale of WAITING_LOCALES) {
      expect(WAITING_BANKS.think[locale][0]!.length, `${locale} think`).toBeGreaterThan(0);
      expect(WAITING_BANKS.search[locale][0]!.length, `${locale} search`).toBeGreaterThan(0);
    }
    // The Japanese bank has no "はあ…" sigh stub (note: "考えはあと少し" is a real sentence, not a sigh).
    for (const line of [...WAITING_BANKS.think.ja.flat(), ...WAITING_BANKS.search.ja.flat()]) {
      expect(line, line).not.toMatch(/^(?:はあ|はぁ)/);
    }
  });

  it('voice prefers the baked waiting clip when its speaker matches, else direct fixed-bank TTS in the locked voice (never LLM)', () => {
    const directFn = voiceSrc.slice(
      voiceSrc.indexOf('function enqueueWaitingDirectTtsLine'),
      voiceSrc.indexOf('function enqueueWaitingLine'),
    );
    expect(directFn).toContain('sanitizeWaitingLlmLine(text)');
    expect(directFn).toMatch(/if \(!safeText\)[\s\S]{0,80}settle\(\);\s*return;/);
    expect(directFn).toContain('text: safeText');
    expect(directFn).toContain('waitingLine: ctx.sessionId');
    expect(directFn).toContain('voicePin: waitPin');
    expect(directFn).not.toMatch(/\bfiller:\s*true/);
    // The direct fallback enqueues a normal serial SpeechJob that answer can cut.
    expect(directFn).toContain('enqueueSpeechJob(job)');
    expect(directFn).toContain('drainSpeech()');

    const waitFn = voiceSrc.slice(voiceSrc.indexOf('function enqueueWaitingLine'), voiceSrc.indexOf('let waitingPhaseController'));
    expect(waitFn).toContain('waitingClipMatchesVoice(waitIdentity)');
    expect(waitFn).toContain('waitingClipForSpokenLine');
    expect(waitFn).toContain('playVoiceClip(');
    expect(waitFn).toContain('enqueueWaitingDirectTtsLine(text, ctx, lang, waitPin)');
    // Clip is primary; direct fixed TTS is the fallback; clip is never voiced by another speaker.
    expect(waitFn.indexOf('resolveVoiceLockIdentity(ctx.characterId, lang, waitPin)')).toBeGreaterThan(-1);
    expect(waitFn.indexOf('waitingClipMatchesVoice(waitIdentity)')).toBeLessThan(waitFn.indexOf('waitingClipForSpokenLine'));
    expect(waitFn.indexOf('waitingClipForSpokenLine')).toBeLessThan(waitFn.indexOf('enqueueWaitingDirectTtsLine'));
    expect(waitFn).not.toMatch(/ctx\.source|source === 'llm'/);
    // No LLM/race call anywhere in the wait path.
    expect(waitFn).not.toMatch(/raceFreeLanes|prepareWaiting|clientChat/);

    // Waiting lines never become the lead sentence (no interjection/laugh burst).
    expect(voiceSrc).toMatch(/\(job\.sentenceIndex \?\? 0\) === 0 && !isWaitingJob\(job\)/);
    // Caption mute for waiting jobs is still the single owner.
    expect(voiceSrc).toContain('const waitingJob = typeof job.waitingLine === \'number\';');
    expect(voiceSrc).toContain('muteSpeechCaption(waitingJob);');
  });
});

describe('J-233 reply path — no pre-reply stop/meta or laugh filler in displayed/spoken reply', () => {
  it('shapeCompanionReply drops a leading stop/meta sentence and a standalone laugh', () => {
    const stop = shapeCompanionReply("Let's stop in here. Here is your answer.", { language: 'en' });
    expect(stop).not.toMatch(/stop\s+(?:in\s+)?here/i);
    expect(stop).toContain('Here is your answer.');
    const laugh = shapeCompanionReply('Ha! Let me check the weather for you.', { language: 'en' });
    expect(laugh).not.toMatch(/(?:^|[\s.!])ha+[\s.!]/i);
    expect(laugh).toContain('weather');
    const cjk = shapeCompanionReply('到呢度為止。今日好天，記得帶遮。', { language: 'yue' });
    expect(cjk).not.toContain('到呢度為止');
    expect(cjk).toContain('今日好天');
  });

  it('replyLooksNonsense rejects stop/meta and bare vocal replies', () => {
    for (const bad of ["Let's stop in here.", "Let's stop here.", 'Stop here.', 'Ha', 'He', 'Hehe!', 'Hmm', 'he']) {
      expect(replyLooksNonsense(bad, { language: 'en' }), bad).toBe(true);
    }
    for (const good of ['Let me think...', 'Let me search the web...', 'The weather is sunny today.']) {
      expect(replyLooksNonsense(good, { language: 'en' }), good).toBe(false);
    }
  });
});

describe('J-233 thinking-lines — no literal "ha" short stub in the loading banks', () => {
  it('Japanese and every locale loading stub avoids "はあ" / bare laugh sounds', () => {
    for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
      for (const line of LOADING_STUBS[lang]) {
        expect(line, `${lang}/${line}`).not.toMatch(/^はあ|^はぁ/);
        expect(BARE_HA.test(line.trim()), `${lang}/${line}`).toBe(false);
      }
    }
    for (const bank of Object.values(LOADING_MOOD_STUBS)) {
      for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
        for (const line of bank[lang]) {
          expect(line, `${lang}/${line}`).not.toMatch(/^はあ|^はぁ/);
          expect(BARE_HA.test(line.trim()), `${lang}/${line}`).toBe(false);
        }
      }
    }
    // Japanese still keeps a meaningful "let me think" / "let me look it up" line.
    expect(LOADING_STUBS.ja.join(' ')).toMatch(/考えさせて|ネットで調べる/);
  });
});
