/**
 * THE ROW OF THE TABLE COMES FROM LIVE PLAYBACK (J-079, owner rules 29/31).
 *
 * 「The character either resume and continue the same conversation or answer the
 *  user new questions. It based on what the user talking during character
 *  talking.」  (rule 29)
 *
 * 「For the news and story telling, the conversation keep going and end the story
 *  and news first. And answer the new question later.」  (rule 31)
 *
 * WHAT WAS WRONG (recorded honestly as a limit of J-078)
 * -----------------------------------------------------
 * `playingClassNow()` asked `loadStorySession()`, which reports that a story is
 * LOADED — not that it is being TOLD. After one visit to story mode, every
 * ordinary reply in that session was classified `story`, so his backchannel or
 * new question was QUEUED behind a reply instead of resuming or switching it.
 * That is exactly the behaviour rule 29 forbids and rule 31 limits to news and
 * storytelling.
 *
 * So these tests fail on the pre-J-079 code in the only way that matters: the
 * row picked from "a story session exists, she is silent" is `conversation`, and
 * the table therefore resumes/switches instead of queueing. The same query with
 * her speech still owning the speaker is `story`, and still queues.
 *
 * The `news` branch had the same shape of dishonesty in a different material: a
 * wall-clock window estimated from characters. It can close while she is still
 * reading (his question cuts the read) and stay open after she finished (his
 * line is queued behind nothing). The last block pins the honest witness — the
 * live speech queue — with the real `speak()` path, not a copy of the rule.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { decideInterruption, isNewsReadLine, playingClassOf, type PlayingFacts } from '../lib/mic-interruption';

const web = join(__dirname, '..');
const panelSrc = readFileSync(join(web, 'components/ChatPanel.tsx'), 'utf8');

const silentStory: PlayingFacts = {
  musicAudible: false,
  storyLoaded: true,
  speechOwned: false,
  newsReadLive: false,
};

const speakingStory: PlayingFacts = { ...silentStory, speechOwned: true };

describe('the row is chosen from what is audible, not from what is loaded', () => {
  it('a LOADED story that is silent is conversation — the J-079 defect', () => {
    expect(playingClassOf(silentStory)).toBe('conversation');
  });

  it('a story that is really being spoken stays story', () => {
    expect(playingClassOf(speakingStory)).toBe('story');
  });

  it('music is never reclassified by a story or a read', () => {
    expect(playingClassOf({ ...speakingStory, musicAudible: true })).toBe('music');
    expect(playingClassOf({
      musicAudible: true,
      storyLoaded: false,
      speechOwned: false,
      newsReadLive: true,
    })).toBe('music');
  });

  it('a loaded-but-silent story plus a short backchannel RESUMES her, never queues', () => {
    // The exact user-visible failure: 「嗯」 while an ordinary reply is not
    // playing used to be queued because a story session existed.
    const d = decideInterruption({
      playing: playingClassOf(silentStory),
      utterance: '嗯',
      lastCompanionLine: '我今日留咗喺屋企整蛋糕。',
    });
    expect(d.action).toBe('interrupt-resume');
    expect(d.queues).toBe(false);
  });

  it('a new question in that same state SWITCHES to it', () => {
    const d = decideInterruption({
      playing: playingClassOf(silentStory),
      utterance: '你頭先講咗啲咩？',
      lastCompanionLine: '我今日留咗喺屋企整蛋糕。',
    });
    expect(d.action).toBe('interrupt-switch');
    expect(d.queues).toBe(false);
  });

  it('an actually-spoken story still QUEUES his line — rule 31 is not widened away', () => {
    for (const utterance of ['嗯', '你頭先講咗啲咩？']) {
      const d = decideInterruption({
        playing: playingClassOf(speakingStory),
        utterance,
        lastCompanionLine: '從前有個小村莊……',
      });
      expect(d.action).toBe('queue');
      expect(d.queues).toBe(true);
    }
  });
});

describe('the news row is the live read, not a wall-clock estimate', () => {
  it('a read that is still in the queue is news', () => {
    expect(playingClassOf({
      musicAudible: false,
      storyLoaded: false,
      speechOwned: true,
      newsReadLive: true,
    })).toBe('news');
  });

  it('a read that has finished cannot outlive its own utterance', () => {
    // The queue says the line is gone; whatever a character-count estimate would
    // still claim, she is silent now and his line is answered.
    expect(playingClassOf({
      musicAudible: false,
      storyLoaded: false,
      speechOwned: false,
      newsReadLive: false,
    })).toBe('conversation');
  });

  it('the component asks the queue whether the read is still being spoken', () => {
    const from = panelSrc.indexOf('const playingClassNow = ');
    expect(from).toBeGreaterThan(0);
    const block = panelSrc.slice(from, panelSrc.indexOf('const answerPendingQuestion', from));
    // The old unconditional story test is GONE.
    expect(block).not.toMatch(/if \(loadStorySession\(\)\) return 'story'/);
    // The row is the pure selector, fed with live speech ownership…
    expect(block).toContain('playingClassOf({');
    expect(block).toMatch(/speechOwned:\s*isSpeaking\(\)\s*\|\|\s*speechPending\(\)/);
    // …and the read is proved by the queue, not by `Date.now()`.
    expect(block).toContain('speechStillQueued(readLine)');
    expect(block).not.toContain('newsReadUntilRef');
    expect(panelSrc).not.toContain('newsReadUntilRef');
    // A long read is remembered as a LINE (sayLocal sets it per spoken line).
    expect(panelSrc).toMatch(/newsReadLineRef\.current = isNewsReadLine\(/);
  });

  it('the row is snapshotted BEFORE the barge-in cut, so a hold cannot fake a story', () => {
    // J-175 hard-stops with `stopSpeakingForInterrupt()` (ChatGPT/Grok cancel).
    // Re-reading the row AFTER the cut would let a silent story look spoken.
    const block = panelSrc.slice(
      panelSrc.indexOf('onBargeIn: () => {'),
      panelSrc.indexOf('onPhase: (phase, note)'),
    );
    const read = block.indexOf('const cls = playingClassNow();');
    const store = block.indexOf('armBarge(cls)');
    const cut = block.indexOf('stopSpeakingForInterrupt()');
    expect(read).toBeGreaterThan(0);
    expect(store).toBeGreaterThan(read);
    expect(cut).toBeGreaterThan(store);
    expect(block).toContain('preserveCutNow()');
    expect(block).not.toContain('pauseSpeechForOverlay()');

    const startBlock = panelSrc.slice(
      panelSrc.indexOf('onSpeechStart: ({ duringCompanion }) => {'),
      panelSrc.indexOf('onSegment: (segment) => {'),
    );
    expect(startBlock).toContain('onOwnerSegmentOpen');
    expect(startBlock).toContain('duringCompanion');
  });
});

/* ------------------------------------------------------------------ *
 * The live queue is the witness — through the real speak() path
 * ------------------------------------------------------------------ */

const sink: Array<{ text: string; settle: () => void }> = [];

vi.stubGlobal('window', {
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
});

vi.mock('../lib/gtts', () => ({
  PITCH_BIAS_MALE: 0.64,
  PITCH_BIAS_FEMALE: 1.30,
  GTTS_PITCH_BIAS_MIN: 0.38,
  GTTS_PITCH_BIAS_MAX: 1.72,
  GTTS_YUE_MALE_PACE_FLOOR: 0.38,
  stopGtts: () => {},
  pauseGttsForTabHide: () => {},
  resumeGttsForTabShow: () => {},
  pauseAfterClause: () => 0,
  splitClauses: (text: string) => [text],
  splitChunks: (text: string) => [text],
  speakGtts: (text: string, opts: Record<string, unknown>) => new Promise<void>((resolve) => {
    sink.push({ text, settle: resolve });
    (opts.onPlaying as (() => void) | undefined)?.();
  }),
}));

vi.mock('../lib/edge-tts', () => ({
  pauseEdgeForTabHide: () => {},
  resumeEdgeForTabShow: () => {},
  speakEdge: () => Promise.reject(new Error('edge blocked')),
  stopEdge: () => {},
  getTtsProxy: () => null,
  resolveEdgeVoice: () => ({ name: 'stub' }),
  edgeEndpointsDead: () => true,
  resetEdgeHealth: () => {},
}));

vi.mock('../lib/play-voice-clip', () => ({
  isVoiceClipPlaying: () => false,
  playGestureClipSync: () => {},
  playVoiceClip: () => Promise.resolve(),
  playVoiceClipOverlay: () => {},
  stopVoiceClip: () => {},
}));

vi.mock('../lib/sfx', () => ({
  sfxEnabled: () => false,
  setSfxEnabled: () => {},
  playSfx: () => {},
  resumeSfxContext: () => {},
  sfxVoiceHold: () => {},
  sfxVoiceRelease: () => {},
}));

async function flush(): Promise<void> {
  for (let i = 0; i < 32; i += 1) await Promise.resolve();
}

const NEWS_READ = '今日香港天氣大致多雲，有幾陣驟雨，氣溫介乎二十六至三十度，吹和緩東風，海面有湧浪，外出記得帶傘，亦要留意天文台最新消息。下晝轉吹清勁偏東風，離岸及高地間中吹強風，周末氣溫略為下降，早晚有幾陣薄霧。';

describe('the live speech queue is the honest witness for a read', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sink.length = 0;
  });

  afterEach(async () => {
    const voice = await import('../lib/voice');
    voice.stopSpeaking();
    vi.clearAllTimers();
    vi.useRealTimers();
    sink.length = 0;
  });

  it('the read stays "in progress" only while it is actually being spoken', async () => {
    expect(isNewsReadLine(NEWS_READ, true)).toBe(true);
    // `sayLocal` hands `speak()` text that is ALREADY cleaned, and the queue
    // matches the line it was given. Cleaning is idempotent for a read, so the
    // remembered line can be compared against the live queue verbatim.
    const { cleanForSpeech } = await import('../lib/speak-text');
    expect(cleanForSpeech(cleanForSpeech(NEWS_READ))).toBe(cleanForSpeech(NEWS_READ));
    const voice = await import('../lib/voice');
    voice.speak(NEWS_READ, 'mei', 'yue');
    await flush();
    expect(voice.speechStillQueued(NEWS_READ)).toBe(true);
    expect(playingClassOf({
      musicAudible: false,
      storyLoaded: false,
      speechOwned: true,
      newsReadLive: voice.speechStillQueued(NEWS_READ),
    })).toBe('news');

    // She finishes: the queue no longer owns the line, so the row is
    // conversation even though a character-count estimate would still be
    // "inside" its window for tens of seconds.
    voice.stopSpeaking();
    expect(voice.speechStillQueued(NEWS_READ)).toBe(false);
    expect(playingClassOf({
      musicAudible: false,
      storyLoaded: false,
      speechOwned: voice.speechStillQueued(NEWS_READ),
      newsReadLive: voice.speechStillQueued(NEWS_READ),
    })).toBe('conversation');
  });

  it('an ordinary reply is not mistaken for the read', async () => {
    const voice = await import('../lib/voice');
    voice.speak(NEWS_READ, 'mei', 'yue');
    await flush();
    expect(voice.speechStillQueued('我今日留咗喺屋企整蛋糕。')).toBe(false);
  });
});
