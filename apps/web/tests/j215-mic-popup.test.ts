/**
 * J-215 — the popup over the mic button that said "the device cannot voice out".
 *
 * Owner Pixel/Mon (2026-12-23, iPhone Safari):
 *   "I don't know why, the mic button always suddenly has a pop up, a pop up
 *    over the mic button, and say the device cannot voice out, please check."
 *
 * The surface was the 8 s no-audio watchdog's `replayHint` chip
 * (「佢把聲出唔到嚟——撳任何地方重播」). Two bugs made it pop up over the mic:
 *
 *  1. `stopSpeaking()` never cancelled the watchdog or bumped a stop
 *     generation, so a reply the app deliberately cut (mic open / barge-in /
 *     turn change) raised "her voice didn't come out" 8 s later over the live
 *     mic. A cut is not silence.
 *  2. The chip was an `absolute -top-11` badge floating over the mic button
 *     and outside the one-attention-slot arbitration (`lib/audio-attention`),
 *     so it could overlap the mic and stack beside mic/sound notices.
 *
 * Fix: `lib/replay-notice.ts` pure gate + stop generation, watchdog cancelled
 * on every deliberate stop, copy no longer blames the device, and the hint now
 * renders in flow inside `chat-attention-slot` under a `replay` claim that
 * yields to a real mic failure and outranks the sound banner.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  replayHintBlamesDevice,
  shouldRaiseReplayNotice,
} from '../lib/replay-notice';
import {
  audioAttentionAllows,
  audioAttentionHides,
  audioAttentionOwner,
  claimAudioAttention,
  releaseAudioAttention,
  __resetAudioAttentionForTests,
} from '../lib/audio-attention';
import { t, type Lang } from '../lib/prefs';

const web = join(__dirname, '..');
const read = (path: string) => readFileSync(join(web, path), 'utf8');

// ---- pure watchdog gate -----------------------------------------------------

describe('J-215 — shouldRaiseReplayNotice only blames a live, unstopped silent line', () => {
  const base = {
    audioStartedSinceAttempt: false,
    lineStillCurrent: true,
    stopSeqAtAttempt: 3,
    stopSeqNow: 3,
    documentHidden: false,
  };

  it('raises for a genuinely silent current line', () => {
    expect(shouldRaiseReplayNotice(base)).toBe(true);
  });

  it('never raises after a deliberate cut / stop (stop generation moved)', () => {
    expect(shouldRaiseReplayNotice({ ...base, stopSeqNow: base.stopSeqAtAttempt + 1 })).toBe(
      false,
    );
  });

  it('never raises when audio already started', () => {
    expect(shouldRaiseReplayNotice({ ...base, audioStartedSinceAttempt: true })).toBe(false);
  });

  it('never raises for a superseded line or while the page is hidden', () => {
    expect(shouldRaiseReplayNotice({ ...base, lineStillCurrent: false })).toBe(false);
    expect(shouldRaiseReplayNotice({ ...base, documentHidden: true })).toBe(false);
  });
});

// ---- copy honesty -----------------------------------------------------------

describe('J-215 — replay hint copy names one silent line, never a broken device', () => {
  const langs: Lang[] = ['en', 'yue', 'zh', 'ja'];
  it('does not claim the device cannot voice out in any language', () => {
    for (const lang of langs) {
      const copy = t(lang, 'replayHint');
      expect(copy.length, lang).toBeGreaterThan(5);
      expect(replayHintBlamesDevice(copy), `${lang}: ${copy}`).toBe(false);
    }
    // The owner's reported Cantonese phrasing is gone.
    expect(t('yue', 'replayHint')).not.toContain('出唔到嚟');
  });
});

// ---- attention slot + placement --------------------------------------------

describe('J-215 — replay hint lives in the one attention slot, not over the mic', () => {
  beforeEach(() => __resetAudioAttentionForTests());
  afterEach(() => __resetAudioAttentionForTests());

  it('mic > replay > speaker > sound precedence is preserved', () => {
    claimAudioAttention('sound');
    claimAudioAttention('speaker');
    claimAudioAttention('replay');
    expect(audioAttentionOwner()).toBe('replay');
    expect(audioAttentionHides('sound')).toBe(true);
    expect(audioAttentionHides('speaker')).toBe(true);
    claimAudioAttention('mic');
    expect(audioAttentionOwner()).toBe('mic');
    expect(audioAttentionHides('replay')).toBe(true);
    releaseAudioAttention('mic');
    expect(audioAttentionOwner()).toBe('replay');
    releaseAudioAttention('replay');
    expect(audioAttentionOwner()).toBe('speaker');
    expect(audioAttentionAllows('sound')).toBe(false);
  });

  it('renders in flow inside chat-attention-slot with pointer-events-none and claim wiring', () => {
    const chat = read('components/ChatPanel.tsx');
    const slotStart = chat.indexOf('data-testid="chat-attention-slot"');
    const micRow = chat.indexOf('<div className="relative flex w-full items-center gap-2.5">');
    expect(slotStart).toBeGreaterThan(-1);
    expect(micRow).toBeGreaterThan(slotStart);
    const slot = chat.slice(slotStart, micRow);
    expect(slot).toContain('data-testid="replay-hint"');
    expect(slot).toContain('audioAttentionAllows(\'replay\', audioAttention)');
    expect(slot).toMatch(/data-testid="replay-hint"[\s\S]{0,300}pointer-events-none/);
    // The old floating chip over the mic button is gone.
    expect(chat).not.toContain('absolute -top-11');
    expect(chat).not.toContain('animate-bounce');
    // Its own claim effect owns/releases the slot.
    expect(chat).toContain("claimAudioAttention('replay')");
    expect(chat).toContain("releaseAudioAttention('replay')");
    // The mic button stays rendered/tappable regardless of the hint, and a
    // fresh mic tap clears any stale chip.
    expect(chat).toContain('onClick={() => mic()}');
    const micHandler = chat.slice(chat.indexOf('const mic = () => {'), chat.indexOf('const mic = () => {') + 700);
    expect(micHandler).toContain('dismissReplayHint()');
  });

  it('voice.ts cancels the watchdog and retires the hint on every deliberate stop', () => {
    const voice = read('lib/voice.ts');
    const stop = voice.slice(
      voice.indexOf('export function stopSpeaking(): void'),
      voice.indexOf('export function stopSpeakingForInterrupt'),
    );
    expect(stop).toContain('noteSpeechStopped()');
    expect(stop).toContain('dismissReplayHint()');
    const cardAudition = voice.slice(
      voice.indexOf('export function stopSpeakingForCardAudition(): void'),
      voice.indexOf('function speakThinkingFiller'),
    );
    expect(cardAudition).toContain('noteSpeechStopped()');
    expect(cardAudition).toContain('dismissReplayHint()');
    const watchdog = voice.slice(
      voice.indexOf('function armNoAudioWatchdog'),
      voice.indexOf('export function dismissReplayHint'),
    );
    expect(watchdog).toContain('shouldRaiseReplayNotice');
    expect(watchdog).toContain('stopSeqNow: speechStopSeq');
  });
});

// ---- behavioural: real watchdog with fake timers ---------------------------

const sink: Array<{ text: string; settle: () => void }> = [];
let tierSilent = false;
const taps: Array<() => void> = [];
const events: Array<{ type: string; detail: unknown }> = [];

class FakeCustomEvent {
  type: string;
  detail: unknown;
  constructor(type: string, init?: { detail?: unknown }) {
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
  dispatchEvent: (ev: { type?: string; detail?: unknown }) => {
    events.push({ type: ev?.type ?? '', detail: ev?.detail });
    return true;
  },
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
  speakGtts: (text: string, opts: Record<string, unknown>) =>
    new Promise<void>((resolve) => {
      sink.push({ text, settle: resolve });
      if (tierSilent) return;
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

const hintEvents = () =>
  events.filter(
    (e) =>
      e.type === 'amoji:voice-replay-hint' &&
      (e.detail as { armed?: boolean } | undefined)?.armed === true,
  );

describe('J-215 — no spurious popup from normal mic / audio-session transitions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sink.length = 0;
    events.length = 0;
    tierSilent = true;
  });

  afterEach(async () => {
    const voice = await import('../lib/voice');
    voice.stopSpeaking();
    vi.clearAllTimers();
    vi.useRealTimers();
    sink.length = 0;
    events.length = 0;
    tierSilent = false;
  }, 30_000);

  it('a cut reply (mic open / barge-in) never raises the replay hint 8 s later', async () => {
    const voice = await import('../lib/voice');
    await vi.advanceTimersByTimeAsync(1000);
    voice.speak('A reply the user cuts by tapping the mic.', 'a01-shino', 'en', undefined, undefined, 1, 0, {
      resumable: true,
    });
    await flush();
    expect(sink).toHaveLength(1);
    // User interrupts before any tier's audio-start fires.
    voice.stopSpeakingForInterrupt();
    events.length = 0; // ignore the dismiss event from the cut itself
    await vi.advanceTimersByTimeAsync(8_500);
    await flush();
    expect(hintEvents()).toHaveLength(0);
    // And a tap after the cut does not resurrect the cut line either.
    for (const tap of taps) tap();
    await flush();
    expect(sink).toHaveLength(1);
  }, 30_000);

  it('a genuinely silent line still surfaces the one honest hint', async () => {
    const voice = await import('../lib/voice');
    await vi.advanceTimersByTimeAsync(1000);
    voice.speak('A line that really never sounds.', 'a01-shino', 'en', undefined, undefined, 1, 0, {
      resumable: true,
    });
    await flush();
    expect(sink).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(8_200);
    await flush();
    expect(hintEvents()).toHaveLength(1);
  }, 30_000);

  it('recovery clears a visible hint, and a line that started audio never raises one', async () => {
    const voice = await import('../lib/voice');
    await vi.advanceTimersByTimeAsync(1000);
    // A genuinely silent line raises the hint...
    voice.speak('A line that really never sounds.', 'a01-shino', 'en', undefined, undefined, 1, 0, {
      resumable: true,
    });
    await flush();
    await vi.advanceTimersByTimeAsync(8_200);
    await flush();
    expect(hintEvents()).toHaveLength(1);
    // ...and the next deliberate recovery/stop dismisses it (armed:false).
    voice.stopSpeaking();
    const dismissed = events.filter(
      (e) =>
        e.type === 'amoji:voice-replay-hint' &&
        (e.detail as { armed?: boolean } | undefined)?.armed === false,
    );
    expect(dismissed.length).toBeGreaterThan(0);

    // A line that starts audio never raises the hint.
    events.length = 0;
    tierSilent = false;
    voice.speak('A line that starts fine.', 'a01-shino', 'en', undefined, undefined, 1, 0, {
      resumable: true,
    });
    await flush();
    expect(sink.length).toBeGreaterThanOrEqual(2);
    await vi.advanceTimersByTimeAsync(8_500);
    await flush();
    expect(hintEvents()).toHaveLength(0);

    // Cutting a fresh silent line retires its watchdog before it can accuse.
    events.length = 0;
    tierSilent = true;
    voice.speak('Cut me before I sound.', 'a01-shino', 'en', undefined, undefined, 1, 0, {
      resumable: true,
    });
    await flush();
    voice.stopSpeaking();
    await vi.advanceTimersByTimeAsync(8_500);
    await flush();
    expect(hintEvents()).toHaveLength(0);
  }, 30_000);
});
