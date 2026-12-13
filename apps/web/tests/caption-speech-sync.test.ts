/**
 * Owner reports (2026-12-11), ONE layer — what she says out loud and what the
 * room shows must stay in step, and she must never say the same thing twice:
 *
 *  1. "The character sometimes will repeat the news or repeat the talk."
 *  2. "Sometimes there are no chat history showing while talking or after
 *     talking. I believe the speech should sync with the chat history. Like a
 *     caption of movie. The character keep talking."
 *
 * This suite drives the REAL serial speech queue (lib/voice.ts) with a stub TTS
 * tier so the only thing under test is the timing of the two things the owner
 * compared:
 *   · the caption event (`amoji:speech-caption`) — the subtitle the room paints;
 *   · the spoken jobs the tier is actually asked to play.
 *
 * Pinned here:
 *  B1  the clause she is on is on screen BEFORE any MP3 starts (a slow tier must
 *      not leave the room blank while her voice is already running),
 *  B2  the caption is NOT cleared between sentences of one reply (only at the
 *      very end), so settled subtitle lines stay up while she keeps talking,
 *  B3  a reply cut for a poke resumes at the NEXT unspoken sentence and the
 *      caption follows the new sentence — not the one already heard,
 *  A1  a line that just finished sounding is refused if it comes back inside
 *      the repeat window (one reply, one playback),
 *  A2  a line that never sounded stays re-speakable (the rescue tap is kept).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * NOTE: `lib/voice.ts` is imported DYNAMICALLY inside each test. It registers
 * its gesture-replay listener at module load, so a static import would be
 * evaluated before the `window` stub below exists and the tap path would look
 * broken for a reason that has nothing to do with the app.
 */

/** Every caption event the room would receive, in order ('' = clear). */
const captions: string[] = [];
const taps: Array<() => void> = [];

class FakeCustomEvent<T = unknown> {
  type: string;
  detail?: T;
  constructor(type: string, init?: { detail?: T }) {
    this.type = type;
    this.detail = init?.detail;
  }
}

vi.stubGlobal('CustomEvent', FakeCustomEvent);
vi.stubGlobal('window', {
  addEventListener: (type: string, fn: () => void) => {
    if (type === 'pointerdown') taps.push(fn);
  },
  removeEventListener: () => {},
  dispatchEvent: (e: Event) => {
    const ev = e as unknown as { type: string; detail?: { line?: string } };
    if (ev.type === 'amoji:speech-caption') captions.push(ev.detail?.line ?? '');
    return true;
  },
});

/** One spoken job handed to the stub tier. */
const sink: Array<{ text: string; start: () => void; settle: () => void }> = [];
/** Test switch: the tier accepts the line and never starts audio. */
let tierSilent = false;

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
  speakGtts: (text: string, opts: Record<string, unknown>) =>
    new Promise<void>((resolve) => {
      sink.push({
        text,
        start: () => (opts.onPlaying as (() => void) | undefined)?.(),
        settle: resolve,
      });
      if (tierSilent) return;
      // A tier that starts playing immediately (the common case).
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
  for (let i = 0; i < 40; i += 1) await Promise.resolve();
}

/** Let a newly enqueued job reach the tier (drain uses a zero-delay start). */
async function pump(): Promise<void> {
  await flush();
  await vi.advanceTimersByTimeAsync(0);
  await flush();
}

const lastCaption = () => captions[captions.length - 1] ?? '';

describe('defect B — subtitles track the voice, not the wire', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    sink.length = 0;
    captions.length = 0;
    tierSilent = false;
    const voice = await import('../lib/voice');
    voice.resetFinishedLineForTests();
    // Move the fake clock past any audio-start stamp an earlier test left
    // behind (a fresh fake clock restarts at the real time, which can be a
    // second BEHIND the previous test's advanced clock). `voiceStartedSince()`
    // is the app's own proof of sound and must not leak across cases.
    await vi.advanceTimersByTimeAsync(5_000);
  });

  afterEach(async () => {
    const voice = await import('../lib/voice');
    voice.stopSpeaking();
    vi.clearAllTimers();
    vi.useRealTimers();
    sink.length = 0;
    captions.length = 0;
    tierSilent = false;
    voice.resetFinishedLineForTests();
  });

  it('B1: the clause is on screen with its voice, and by the grace at the latest', async () => {
    const voice = await import('../lib/voice');
    // J-103 (owner 2026-12-13: 「the voice come after the caption for one or two
    // seconds, which is a huge delay」): the subtitle may no longer be painted
    // one round trip ahead of a voice that is about to arrive. While the tier is
    // still fetching, the room stays quiet; the grace timer is the fallback that
    // keeps a slow or dead line from leaving it blank forever.
    tierSilent = true;
    voice.speak('The long news line she is reading now.', 'a01-shino', 'en', undefined, undefined, 1, 0, { resumable: true });
    await pump();
    expect(sink).toHaveLength(1);
    expect(captions.filter(Boolean)).toEqual([]);
    await vi.advanceTimersByTimeAsync(voice.OPENING_CAPTION_GRACE_MS);
    expect(captions.filter(Boolean)).toEqual(['The long news line she is reading now']);
    // …and it is the caption, not the history: the front line is what a movie
    // subtitle is. The event carries the exact clause she is speaking.
    expect(lastCaption()).toBe('The long news line she is reading now');

    sink[0]!.settle();
    await pump();
  }, 20_000);

  it('B2: one reply keeps ONE subtitle across its sentences, cleared only at the end', async () => {
    const voice = await import('../lib/voice');
    voice.speak('First sentence here. Second sentence follows.', 'a01-shino', 'en', undefined, undefined, 1, 0, {
      resumable: true,
    });
    await pump();
    expect(sink.map((s) => s.text)).toEqual(['First sentence here.']);

    // The first sentence ends; the reply keeps talking.
    sink[0]!.settle();
    await pump();
    expect(sink.map((s) => s.text)).toEqual(['First sentence here.', 'Second sentence follows.']);
    // No clear between the sentences: a clear here is one subtitle blink per
    // full stop, and it is what dropped settled lines mid-delivery.
    expect(captions).not.toContain('');
    expect(lastCaption()).toContain('Second sentence follows');

    // Only the last sentence ends the caption run.
    sink[1]!.settle();
    await pump();
    expect(lastCaption()).toBe('');
  }, 20_000);

  it('B3: a reply cut for a poke resumes at the NEXT sentence, caption following it', async () => {
    const voice = await import('../lib/voice');
    voice.speak('One is spoken. Two comes next.', 'a01-shino', 'en', undefined, undefined, 1, 0, { resumable: true });
    await pump();
    expect(sink[0]!.text).toBe('One is spoken.');

    // The poke takes the speaker while sentence one is audible.
    const token = voice.pauseSpeechForOverlay();
    sink[0]!.settle();
    await pump();
    voice.resumeSpeechAfterOverlay(token);
    await pump();

    // Sentence one is NOT replayed (that is "repeat the talk"); the resume
    // starts at the first unspoken sentence, and the subtitle follows it.
    expect(sink.map((s) => s.text)).toEqual(['One is spoken.', 'Two comes next.']);
    expect(lastCaption()).toContain('Two comes next');
  }, 20_000);
});

describe('defect A — one line is spoken once', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    sink.length = 0;
    captions.length = 0;
    tierSilent = false;
    const voice = await import('../lib/voice');
    voice.resetFinishedLineForTests();
    // See the defect-B setup: a fresh fake clock can restart behind an earlier
    // test's advanced clock, which would make a stale `voiceStartedAt` look
    // newer than this line's attempt.
    await vi.advanceTimersByTimeAsync(5_000);
  });

  afterEach(async () => {
    const voice = await import('../lib/voice');
    voice.stopSpeaking();
    vi.clearAllTimers();
    vi.useRealTimers();
    sink.length = 0;
    tierSilent = false;
    voice.resetFinishedLineForTests();
  });

  it('A1: a line that just finished sounding is refused when it comes back', async () => {
    const voice = await import('../lib/voice');
    voice.speak('Today’s news: the harbour is open.', 'a01-shino', 'en', undefined, undefined, 1, 0, { resumable: true });
    await pump();
    expect(sink).toHaveLength(1);

    // Heard end to end.
    sink[0]!.settle();
    await pump();

    // A retry / reconnect / second lane re-dispatches the SAME line right after
    // the finish. The room must not say it again.
    voice.speak('Today’s news: the harbour is open.', 'a01-shino', 'en', undefined, undefined, 1, 0, { resumable: true });
    await pump();
    expect(sink.map((s) => s.text)).toEqual(['Today’s news: the harbour is open.']);

    // Outside the repeat window a deliberate re-say still works.
    await vi.advanceTimersByTimeAsync(voice.REPEAT_GUARD_MS + 50);
    voice.speak('Today’s news: the harbour is open.', 'a01-shino', 'en', undefined, undefined, 1, 0, { resumable: true });
    await pump();
    expect(sink).toHaveLength(2);
  }, 20_000);

  it('A3: the same words in a different language are a different job — not refused', async () => {
    const voice = await import('../lib/voice');
    voice.speak('The real answer is here.', 'a01-shino', 'yue', undefined, undefined, 1, 0, { resumable: true });
    await pump();
    expect(sink).toHaveLength(1);
    sink[0]!.settle();
    await pump();

    // A genuinely NEW turn right after a finish. It happens to use identical
    // words but another language — a different job. Keying the repeat guard on
    // text alone swallowed this (`thinking-filler-voice.test.ts`).
    voice.speak('The real answer is here.', 'a01-shino', 'en', undefined, undefined, 1, 0, { resumable: true });
    await pump();
    expect(sink.map((s) => s.text)).toEqual(['The real answer is here.', 'The real answer is here.']);
  }, 20_000);

  it('A4: the same words for a different character are a different job', async () => {
    const voice = await import('../lib/voice');
    voice.speak('Hello there.', 'a01-shino', 'en', undefined, undefined, 1, 0, { resumable: true });
    await pump();
    sink[0]!.settle();
    await pump();
    voice.speak('Hello there.', 'a02-mika', 'en', undefined, undefined, 1, 0, { resumable: true });
    await pump();
    expect(sink).toHaveLength(2);
  }, 20_000);

  it('A2: a line that never sounded stays re-speakable (rescue kept)', async () => {
    const voice = await import('../lib/voice');
    tierSilent = true;
    voice.speak('A line that never sounds.', 'a01-shino', 'en', undefined, undefined, 1, 0, { resumable: true });
    await pump();
    expect(sink).toHaveLength(1);

    // The silent-line watchdog cuts it: no audio ever started, so the line must
    // NOT be remembered as "already said" — the rescue tap (and the caller's
    // own retry) can still speak it.
    await vi.advanceTimersByTimeAsync(voice.SILENT_LINE_RELEASE_MS);
    await pump();
    expect(voice.lineJustFinished('A line that never sounds.', 'a01-shino', 'en')).toBe(false);

    tierSilent = false;
    voice.speak('A line that never sounds.', 'a01-shino', 'en', undefined, undefined, 1, 0, { resumable: true });
    await pump();
    expect(sink.map((s) => s.text)).toEqual([
      'A line that never sounds.',
      'A line that never sounds.',
    ]);
  }, 30_000);
});

describe('defect B4 — a long reply seals its WHOLE text into history', () => {
  it('B4: every clause of a long news reply survives the seal, not just the cap', async () => {
    const { commitCaptionLines, captionRepeatsTail } = await import('../lib/speech-caption');
    // A news/story reply is many clauses. The room's on-screen ladder is capped
    // so a phone never shows a paragraph, but the SEAL — the chat message that
    // stays after she stops — must carry all of them. With only the ladder's
    // tail the sealed body would be a fragment (owner 2026-12-11: "no chat
    // history showing … after talking").
    const clauses = Array.from({ length: 24 }, (_, i) => `Clause ${i + 1} of the news.`);
    let history: string[] = [];
    for (const clause of clauses) {
      // Same rule the room applies: a re-dispatched tail adds no duplicate.
      if (!captionRepeatsTail(history, clause)) history = [...history, clause];
    }
    const sealed = commitCaptionLines(history, '');
    expect(sealed).toHaveLength(clauses.length);
    expect(sealed).toEqual(clauses);
    // The first line is still there — a fragment would have dropped it.
    expect(sealed[0]).toBe('Clause 1 of the news.');
    expect(sealed[sealed.length - 1]).toBe('Clause 24 of the news.');
  });

  it('B4b: a re-dispatched clause never becomes a second history line', async () => {
    const { commitCaptionLines } = await import('../lib/speech-caption');
    const sealed = commitCaptionLines(
      ['First sentence here.', 'Second sentence follows.'],
      'Second sentence follows.',
    );
    expect(sealed).toEqual(['First sentence here.', 'Second sentence follows.']);
  });
});
