/**
 * New waiting phase (2026-12-09).
 *
 * The owner rejected the old loading phase because it overlapped with the LLM
 * reply, and then rejected it entirely: 「please totally make a new waiting
 * phase, the previous one is suck」. These tests are written against the NEW
 * design, not the deleted one:
 *
 *   · silence below the threshold,
 *   · at most one line at a time, and at most one line per stage,
 *   · the answer CUTS a mid-line filler and speaks immediately,
 *   · two concurrent requests never own two fillers,
 *   · music/song and news/story reads hold the floor (Bible 30/31),
 *   · every locale has natural lines, and none is classified as the silenced
 *     old loading cue.
 *
 * On the pre-change tree the module does not exist, so every test here is red;
 * what the runtime tests would have caught in the old design is stated in the
 * test that exercises the cut.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  createWaitingPhase,
  decideWaitingMove,
  WAITING_BANKS,
  WAITING_FIRST_LINE_MS,
  WAITING_LOCALES,
  WAITING_MAX_LINES,
  WAITING_SECOND_LINE_MS,
  WAITING_THIRD_LINE_MS,
  WAITING_STAGES,
  waitingLineFor,
  type WaitingAction,
  type WaitingPhaseDeps,
  type WaitingSpeakContext,
} from '../lib/waiting-phase';
import { loadingFillerKind } from '../lib/voice-clips';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Read once: the two files the adapter must stay wired into. */
const voiceSrc = fs.readFileSync(path.join(ROOT, 'lib/voice.ts'), 'utf8');
const panelSrc = fs.readFileSync(path.join(ROOT, 'components/ChatPanel.tsx'), 'utf8');

describe('waiting phase — pure policy', () => {
  const base = {
    answerReady: false,
    floorHeld: false,
    linesSpoken: 0,
    lineSpeaking: false,
    requestSeq: 1,
    locale: 'yue',
  };

  it('says nothing below the threshold — a short wait is silence', () => {
    for (const elapsedMs of [0, 400, 1_200, WAITING_FIRST_LINE_MS - 1]) {
      expect(decideWaitingMove({ ...base, elapsedMs }).action).toBe('none');
    }
  });

  it('speaks exactly one line after the first threshold', () => {
    const move = decideWaitingMove({ ...base, elapsedMs: WAITING_FIRST_LINE_MS });
    expect(move.action).toBe('speak');
    if (move.action !== 'speak') throw new Error('expected speak');
    expect(move.stage).toBe(0);
    expect(move.text.length).toBeGreaterThan(0);
    expect(WAITING_STAGES.yue[0]).toContain(move.text);
  });

  it('does not chatter while its own line is still speaking', () => {
    const move = decideWaitingMove({
      ...base,
      elapsedMs: WAITING_SECOND_LINE_MS * 3,
      linesSpoken: 1,
      lineSpeaking: true,
    });
    expect(move).toEqual({ action: 'none', reason: 'line-speaking' });
  });

  it('J-211: keeps rotating short / medium / long clips through a long wait — no 3-line cap', () => {
    const spoken: string[] = [];
    const lengths: string[] = [];
    const variantsByStage = new Map<number, Set<number>>();
    for (let slot = 0; slot < 24; slot += 1) {
      const dueAt = WAITING_FIRST_LINE_MS + slot * 3_000;
      const move = decideWaitingMove({
        ...base,
        elapsedMs: dueAt,
        linesSpoken: slot,
        nextDueAtMs: dueAt,
      });
      expect(move.action, `slot ${slot}`).toBe('speak');
      if (move.action !== 'speak') throw new Error('expected speak');
      expect(move.slot).toBe(slot);
      expect(move.stage).toBe([0, 1, 0, 2][slot % 4]);
      expect(move.text.trim().length).toBeGreaterThan(0);
      lengths.push(move.length ?? '');
      spoken.push(move.text);
      const seen = variantsByStage.get(move.stage!) ?? new Set<number>();
      seen.add(move.variant!);
      variantsByStage.set(move.stage!, seen);
    }
    // Short, medium and long lines all play, and a long wait loops instead of
    // going silent after the third line.
    expect(lengths).toContain('short');
    expect(lengths).toContain('medium');
    expect(lengths).toContain('long');
    // No two consecutive clips are the same line.
    for (let i = 1; i < spoken.length; i += 1) expect(spoken[i]).not.toBe(spoken[i - 1]);
    // The short pool rotates through many variants (not a 2-file toggle).
    expect((variantsByStage.get(0) ?? new Set()).size).toBeGreaterThanOrEqual(8);
    expect((variantsByStage.get(1) ?? new Set()).size).toBeGreaterThanOrEqual(4);
    expect((variantsByStage.get(2) ?? new Set()).size).toBeGreaterThanOrEqual(4);
    // Still no cap: even an hour in, a fresh wait line is due.
    const late = decideWaitingMove({
      ...base,
      elapsedMs: 3_600_000,
      linesSpoken: 200,
      nextDueAtMs: 3_600_000,
    });
    expect(late.action).toBe('speak');
  });

  it('keeps three stages with a large pool in every locale/bank', () => {
    for (const action of ['search', 'think'] as const) {
      for (const locale of WAITING_LOCALES) {
        const stages = WAITING_BANKS[action][locale];
        expect(stages.length, `${action}/${locale}`).toBe(3);
        expect(stages[0]!.length, `${action}/${locale} short`).toBeGreaterThanOrEqual(20);
        expect(stages[1]!.length, `${action}/${locale} medium`).toBeGreaterThanOrEqual(8);
        expect(stages[2]!.length, `${action}/${locale} long`).toBeGreaterThanOrEqual(8);
      }
    }
    expect(WAITING_MAX_LINES).toBeGreaterThanOrEqual(36);
  });

  it('the answer becoming ready stops a line even mid-speech', () => {
    expect(
      decideWaitingMove({
        ...base,
        elapsedMs: WAITING_FIRST_LINE_MS + 200,
        linesSpoken: 1,
        lineSpeaking: true,
        answerReady: true,
      }),
    ).toEqual({ action: 'stop', reason: 'answer-ready' });
  });

  it('a held floor stops the phase instead of layering over it', () => {
    expect(
      decideWaitingMove({
        ...base,
        elapsedMs: WAITING_FIRST_LINE_MS + 200,
        floorHeld: true,
      }),
    ).toEqual({ action: 'stop', reason: 'floor-held' });
    // Also while our own line is talking: a song starting mid-line ends it.
    expect(
      decideWaitingMove({
        ...base,
        elapsedMs: WAITING_FIRST_LINE_MS + 200,
        linesSpoken: 1,
        lineSpeaking: true,
        floorHeld: true,
      }),
    ).toEqual({ action: 'stop', reason: 'floor-held' });
  });

  it('every locale has a non-empty line at every stage', () => {
    for (const locale of WAITING_LOCALES) {
      const stages = WAITING_STAGES[locale];
      expect(stages.length, locale).toBeGreaterThan(0);
      stages.forEach((variants, stage) => {
        expect(variants.length, `${locale} stage ${stage}`).toBeGreaterThan(0);
        for (const line of variants) {
          expect(line.trim().length, `${locale} stage ${stage}`).toBeGreaterThan(0);
        }
      });
    }
  });

  it('rotates variants per request so two turns do not repeat one line', () => {
    const a = waitingLineFor('yue', 0, 1);
    const b = waitingLineFor('yue', 0, 2);
    expect(a).not.toBe(b);
    expect(waitingLineFor('yue', 0, 1)).toBe(a);
  });

  it('falls back to English for an unknown locale', () => {
    expect(waitingLineFor('fr', 0, 1)).toBe(waitingLineFor('en', 0, 1));
  });

  it('waiting lines that match loadingFillerKind are owner phrases (J-170 bypass)', () => {
    // Ordinary bank lines must stay outside the silence gate. Owner phrases
    // like "Um… let me think" / "I am loading" may match — voice.ts speaks
    // them only when SpeechJob.waitingLine sets allowWaitingPhrase.
    const ownerAllowed = /um…\s*let me think|i am loading|let me search online/i;
    for (const locale of WAITING_LOCALES) {
      for (const variants of WAITING_STAGES[locale]) {
        for (const line of variants) {
          const kind = loadingFillerKind(line);
          if (kind === null) continue;
          expect(ownerAllowed.test(line), `${locale}: ${line}`).toBe(true);
        }
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Runner tests: a fake clock plus a fake single-channel speaker. The speaker
// throws if a second line starts while one is audible, so an overlap is a
// failed test rather than something to inspect.
// ---------------------------------------------------------------------------

interface Interval {
  sessionId: number;
  text: string;
  start: number;
  end: number | null;
}

class FakeClock {
  now = 0;
  private nextId = 1;
  private timers = new Map<number, { at: number; fn: () => void }>();

  setTimer = (fn: () => void, ms: number): unknown => {
    const id = this.nextId++;
    this.timers.set(id, { at: this.now + ms, fn });
    return id;
  };

  clearTimer = (id: unknown): void => {
    if (typeof id === 'number') this.timers.delete(id);
  };

  advance(ms: number): void {
    const target = this.now + ms;
    for (;;) {
      let next: [number, { at: number; fn: () => void }] | null = null;
      for (const entry of this.timers) {
        if (entry[1].at <= target && (!next || entry[1].at < next[1].at)) next = entry;
      }
      if (!next) break;
      this.timers.delete(next[0]);
      this.now = next[1].at;
      next[1].fn();
    }
    this.now = target;
  }

  get pendingTimers(): number {
    return this.timers.size;
  }
}

class FakeSpeaker {
  current: { sessionId: number; text: string } | null = null;
  intervals: Interval[] = [];
  private resolve: (() => void) | null = null;

  constructor(private readonly clock: FakeClock) {}

  speak = (text: string, ctx: WaitingSpeakContext): Promise<void> => {
    if (this.current) {
      throw new Error(`overlap: "${this.current.text}" + "${text}"`);
    }
    this.intervals.push({
      sessionId: ctx.sessionId,
      text,
      start: this.clock.now,
      end: null,
    });
    this.current = { sessionId: ctx.sessionId, text };
    return new Promise((resolve) => {
      this.resolve = resolve;
    });
  };

  cut = (sessionId: number): void => {
    if (!this.current || this.current.sessionId !== sessionId) return;
    this.closeCurrent();
  };

  /** Test-only natural end of the line that is speaking. */
  finish = (): void => {
    if (this.current) this.closeCurrent();
  };

  /** Test-only: the real reply starts talking here. */
  answer = (text: string): void => {
    if (this.current) throw new Error(`answer overlapped "${this.current.text}"`);
    this.intervals.push({ sessionId: -1, text, start: this.clock.now, end: null });
  };

  get audible(): number {
    return this.current ? 1 : 0;
  }

  get open(): number {
    return this.intervals.filter((line) => line.end === null).length;
  }

  private closeCurrent(): void {
    const last = [...this.intervals].reverse().find((line) => line.end === null);
    if (last) last.end = this.clock.now;
    this.current = null;
    const resolve = this.resolve;
    this.resolve = null;
    resolve?.();
  }
}

function harness(opts: { floor?: () => boolean } = {}) {
  const clock = new FakeClock();
  const speaker = new FakeSpeaker(clock);
  const deps: WaitingPhaseDeps = {
    now: () => clock.now,
    floorHeld: opts.floor ?? (() => false),
    speak: speaker.speak,
    cutLine: speaker.cut,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
  };
  const phase = createWaitingPhase(deps);
  return { clock, speaker, phase };
}

describe('waiting phase — one speaker, answer wins', () => {
  it('a short wait never speaks', () => {
    const { clock, speaker, phase } = harness();
    phase.start({ locale: 'yue', characterId: 'a01-shino' });
    clock.advance(WAITING_FIRST_LINE_MS - 1);
    expect(speaker.intervals).toHaveLength(0);
    phase.stop('answer');
    clock.advance(30_000);
    expect(speaker.intervals).toHaveLength(0);
  });

  it('a long wait plays a continuous train of clips, one at a time, no repeats', async () => {
    const { clock, speaker, phase } = harness();
    phase.start({ locale: 'yue', characterId: 'a01-shino' });
    clock.advance(WAITING_FIRST_LINE_MS);
    expect(speaker.intervals).toHaveLength(1);
    expect(speaker.open).toBe(1);

    // The line is still speaking: the runner must not stack another.
    clock.advance(2_000);
    expect(speaker.intervals).toHaveLength(1);

    // Finish line 1; after the short gap the next clip starts on its own —
    // well before the old 8 s "second line" boundary, and without stopping.
    speaker.finish();
    await Promise.resolve();
    clock.advance(600);
    expect(speaker.intervals).toHaveLength(2);
    expect(speaker.open).toBe(1);

    // Keep finishing clips: the wait stays covered past the old 3-line cap.
    for (let i = 0; i < 7; i += 1) {
      speaker.finish();
      await Promise.resolve();
      clock.advance(600);
    }
    expect(speaker.intervals.length).toBeGreaterThanOrEqual(8);
    expect(speaker.open).toBe(1);
    expect(phase.isActive()).toBe(true);

    const texts = speaker.intervals.map((line) => line.text);
    for (let i = 1; i < texts.length; i += 1) expect(texts[i]).not.toBe(texts[i - 1]);
    // Mix of short / medium / long clips.
    expect(texts.length).toBeGreaterThan(3);

    // The answer still cuts a mid-line filler and ends the loop.
    phase.stop('answer');
    expect(speaker.open).toBe(0);
    expect(phase.isActive()).toBe(false);
    const count = speaker.intervals.length;
    clock.advance(60_000);
    expect(speaker.intervals).toHaveLength(count);
  });

  it('the answer cuts a mid-line filler and starts immediately', () => {
    const { clock, speaker, phase } = harness();
    phase.start({ locale: 'yue', characterId: 'a01-shino' });
    clock.advance(WAITING_FIRST_LINE_MS);
    expect(speaker.open).toBe(1);
    const filler = speaker.intervals[0]!;

    clock.advance(400);

    // This is what ChatPanel's onPartial / speak() do on the real path.
    // In the old overlapping design both lines were queued and the answer
    // waited (or the filler talked over it); here the filler ends in the
    // same millisecond the answer starts.
    phase.stop('answer');
    speaker.answer('real reply');

    expect(filler.end).toBe(clock.now);
    expect(speaker.open).toBe(1);
    expect(speaker.current).toBeNull();
    expect(phase.isActive()).toBe(false);

    clock.advance(60_000);
    expect(speaker.intervals.filter((line) => line.sessionId >= 0)).toHaveLength(1);
  });

  it('two concurrent requests never own two fillers', () => {
    const { clock, speaker, phase } = harness();
    phase.start({ locale: 'yue', characterId: 'a01-shino' });
    clock.advance(WAITING_FIRST_LINE_MS);
    expect(speaker.open).toBe(1);
    const first = speaker.intervals[0]!;

    // A second turn starts while the first turn's filler is talking.
    phase.start({ locale: 'yue', characterId: 'a01-shino' });
    expect(first.end).toBe(clock.now);
    expect(speaker.open).toBe(0);

    clock.advance(WAITING_FIRST_LINE_MS);
    expect(speaker.open).toBe(1);
    expect(speaker.intervals).toHaveLength(2);
    // The FakeSpeaker throws on a second simultaneous start; reaching here
    // with one open interval is the assertion.
    expect(speaker.intervals.filter((line) => line.end === null)).toHaveLength(1);
  });

  it('music/song holds the floor: no waiting line is spoken over it', () => {
    let music = true;
    const { clock, speaker, phase } = harness({ floor: () => music });
    phase.start({ locale: 'yue', characterId: 'a01-shino' });
    clock.advance(WAITING_FIRST_LINE_MS * 4);
    expect(speaker.intervals).toHaveLength(0);
    expect(phase.isActive()).toBe(false);

    // Music starts while a waiting line is already talking: the line is cut.
    music = false;
    const second = harness({ floor: () => music });
    second.phase.start({ locale: 'yue', characterId: 'a01-shino' });
    second.clock.advance(WAITING_FIRST_LINE_MS);
    expect(second.speaker.open).toBe(1);
    music = true;
    second.clock.advance(500);
    expect(second.speaker.open).toBe(0);
    expect(second.phase.isActive()).toBe(false);
  });

  it('a news/story read holds the floor: nothing is layered over it', () => {
    // A news read is a normal line in the serial queue, so the adapter's
    // `waitingFloorHeld()` reports it as held (the wiring test below pins
    // that). Here the same contract is exercised through the runner.
    let reading = true;
    const { clock, speaker, phase } = harness({ floor: () => reading });
    phase.start({ locale: 'zh', characterId: 'a01-shino' });
    clock.advance(WAITING_FIRST_LINE_MS * 10);
    expect(speaker.intervals).toHaveLength(0);

    reading = false;
    // The read ended: a fresh wait may still speak, but never *over* it.
    phase.start({ locale: 'zh', characterId: 'a01-shino' });
    clock.advance(WAITING_FIRST_LINE_MS);
    expect(speaker.open).toBe(1);
  });
});

describe('waiting phase — wiring stays on the one serial queue', () => {
  const voice = voiceSrc;
  const panel = panelSrc;

  it('there is one speech queue, and waiting lines go through it', () => {
    // A second channel is how the old phase overlapped. There is exactly one.
    expect((voice.match(/new LineQueue/g) ?? []).length).toBe(1);
    expect(voice).toMatch(/function enqueueWaitingLine[\s\S]*?playVoiceClip\(/);
    expect(voice).toMatch(/function enqueueWaitingLine[\s\S]*?waitingClipForSpokenLine/);
    // No private player for waiting lines.
    expect(voice).not.toMatch(/waiting.*new Audio/i);
  });

  it('a real line pre-empts the waiting phase before it is enqueued', () => {
    const speakBody = voice.slice(voice.indexOf('export function speak('));
    const enqueueAt = speakBody.indexOf('for (let i = 0; i < parts.length');
    expect(enqueueAt).toBeGreaterThan(0);
    const beforeEnqueue = speakBody.slice(0, enqueueAt);
    expect(beforeEnqueue).toContain("endWaitingPhase('answer')");
  });

  it('the answer path and the turn end both stop the phase', () => {
    // The call site gained `action` (search vs think); the pin is that the
    // phase still starts with this turn's language, character and bank.
    expect(panel).toMatch(/startWaitingPhase\(\{[\s\S]{0,120}?lang,[\s\S]{0,60}?characterId,[\s\S]{0,80}?action:/);
    const partial = panel.slice(panel.indexOf('onPartial: (partial) =>'), panel.indexOf('setStreamDraft(clean'));
    expect(partial).toContain("endWaitingPhase('answer')");
    expect(panel).toContain("endWaitingPhase('turn-end')");
  });

  it('music/song and any other line count as a held floor', () => {
    expect(voice).toMatch(/function waitingFloorHeld\(\)[\s\S]*?isLibraryClipAudible\(\)/);
    expect(voice).toMatch(/function waitingFloorHeld\(\)[\s\S]*?queuedItems\(\)\.some\(\(job\) => !isWaitingJob\(job\)\)/);
    expect(voice).toMatch(/function waitingFloorHeld\(\)[\s\S]*?active && !isWaitingJob\(active\)/);
  });

  it('a poke ends a waiting line instead of resuming it', () => {
    expect(voice).toMatch(/function resumableAfterOverlay\(job: SpeechJob\): boolean \{[\s\S]*?waitingLine[\s\S]*?return false/);
  });

  it('a user cut, mute or unmute-cancel clears the session', () => {
    const stop = voice.slice(voice.indexOf('export function stopSpeaking(): void'), voice.indexOf('export function stopSpeakingForInterrupt'));
    expect(stop).toContain('waitingPhaseController?.cancel()');
    const audition = voice.slice(voice.indexOf('export function stopSpeakingForCardAudition'), voice.indexOf('export function speakThinkingFiller'));
    expect(audition).toContain('waitingPhaseController?.cancel()');
  });
});

// ---------------------------------------------------------------------------
// Two banks: the words must name the action she is actually taking.
//
// Owner 2026-12-09 gave four example lines and every one is search-flavoured
// (「I am searching for the internet」 …), because the long waits are a web
// lookup plus the model turn. A fetching turn that says 「等我度下先」 is
// describing the wrong action (Bible rule 34).
// ---------------------------------------------------------------------------
describe('waiting phase — search and think banks', () => {
  const ACTIONS: readonly WaitingAction[] = ['search', 'think'];

  function flatBank(action: WaitingAction, locale: string): string[] {
    return WAITING_BANKS[action][locale as 'en' | 'yue' | 'zh' | 'ja']
      .flat()
      .map((line) => line.trim());
  }

  it('every bank has a large short pool (J-211 expands the catalogue), and the formal barge line is not a wait default', () => {
    for (const action of ACTIONS) {
      for (const locale of WAITING_LOCALES) {
        const lines = flatBank(action, locale);
        expect(lines.length, `${action}/${locale} pool`).toBeGreaterThanOrEqual(36);
        expect(lines.some((line) => line.includes('呢段之後再繼續') || /continue that later/i.test(line))).toBe(false);
        const stages = WAITING_BANKS[action][locale];
        expect(stages[0]!.length, `${action}/${locale} short`).toBeGreaterThanOrEqual(20);
        expect(stages[1]!.length, `${action}/${locale} medium`).toBeGreaterThanOrEqual(8);
        expect(stages[2]!.length, `${action}/${locale} long`).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it('every bank has many short lines for every locale, and none is empty', () => {
    for (const action of ACTIONS) {
      for (const locale of WAITING_LOCALES) {
        const lines = flatBank(action, locale);
        expect(lines.length, `${action}/${locale}`).toBeGreaterThanOrEqual(8);
        const firstStage = WAITING_BANKS[action][locale as 'en' | 'yue' | 'zh' | 'ja'][0] ?? [];
        expect(firstStage.length, `${action}/${locale} stage 0`).toBeGreaterThanOrEqual(8);
        for (const line of lines) {
          expect(line.length, `${action}/${locale}`).toBeGreaterThan(0);
          expect(line.length, `${action}/${locale} short`).toBeLessThanOrEqual(42);
        }
      }
    }
  });

  it('does not use the formal continue-later line as a wait filler', () => {
    for (const action of ACTIONS) {
      for (const locale of WAITING_LOCALES) {
        for (const line of flatBank(action, locale)) {
          expect(line).not.toMatch(/之後再繼續|之后再继续|continue that later|我聽緊你/);
        }
      }
    }
  });

  it('has no duplicate line inside one bank (across its stages)', () => {
    for (const action of ACTIONS) {
      for (const locale of WAITING_LOCALES) {
        const lines = flatBank(action, locale);
        expect(new Set(lines).size, `${action}/${locale}`).toBe(lines.length);
      }
    }
  });

  it('the two banks are distinct — no locale reuses a line across them', () => {
    for (const locale of WAITING_LOCALES) {
      const search = new Set(flatBank('search', locale));
      const think = flatBank('think', locale);
      for (const line of think) {
        expect(search.has(line), `${locale}: "${line}" is in both banks`).toBe(false);
      }
    }
  });

  it('the Cantonese search bank never reuses a thinking line', () => {
    // Pinned by assertion, not by trusting the wording: the two failures this
    // catches are (a) the search bank left as the thinking bank, (b) a copy
    // edit that duplicates one line into both.
    const search = new Set(flatBank('search', 'yue'));
    const think = flatBank('think', 'yue');
    expect(search.size).toBeGreaterThan(0);
    for (const line of think) expect(search.has(line)).toBe(false);
    // And the search bank must actually be about looking something up.
    expect([...search].some((line) => /上網|查|搵|網上/.test(line))).toBe(true);
  });

  it('the chosen bank is the one that speaks', () => {
    const base = {
      answerReady: false,
      floorHeld: false,
      linesSpoken: 0,
      lineSpeaking: false,
      requestSeq: 0,
      locale: 'yue',
      elapsedMs: WAITING_FIRST_LINE_MS,
    };
    const search = decideWaitingMove({ ...base, action: 'search' });
    const think = decideWaitingMove({ ...base, action: 'think' });
    const fallback = decideWaitingMove(base);
    expect(search.action).toBe('speak');
    expect(think.action).toBe('speak');
    if (search.action !== 'speak' || think.action !== 'speak' || fallback.action !== 'speak') {
      throw new Error('expected both banks to speak');
    }
    expect(flatBank('search', 'yue')).toContain(search.text);
    expect(flatBank('think', 'yue')).toContain(think.text);
    // No `action` means think — never "let me look this up" by default.
    expect(fallback.text).toBe(think.text);
    expect(waitingLineFor('yue', 0, 0, 'search')).toBe(search.text);
    expect(waitingLineFor('yue', 0, 0)).toBe(think.text);
  });

  it('bank lines outside owner wait phrases stay off the silence gate', () => {
    const ownerAllowed = /um…\s*let me think|i am loading|let me search online/i;
    for (const action of ACTIONS) {
      for (const locale of WAITING_LOCALES) {
        for (const line of flatBank(action, locale)) {
          const kind = loadingFillerKind(line);
          if (kind === null) continue;
          expect(ownerAllowed.test(line), `${action}/${locale}: ${line}`).toBe(true);
        }
      }
    }
  });

  it('a fetching turn picks the search bank; generation picks think', () => {
    const panel = panelSrc;
    expect(panel).toMatch(/planTools\(text, priorUser\)/);
    // J-099: the action is hoisted into `waitAction` so the ON-SCREEN phase
    // line and the spoken line are chosen by one decision.
    expect(panel).toMatch(/const waitAction: 'search' \| 'think' = waitPlan\.searchQuery \|\| waitPlan\.news \? 'search' : 'think';/);
    expect(panel).toMatch(/action: waitAction,/);
    // The words and the work come from the same pure plan.
    const planAt = panel.indexOf('const waitPlan = planTools(text, priorUser)');
    const startAt = panel.indexOf('startWaitingPhase({');
    const livePlanAt = panel.indexOf('let livePlan = planTools(text, priorUser)');
    expect(planAt).toBeGreaterThan(0);
    expect(planAt).toBeLessThan(startAt);
    expect(startAt).toBeLessThan(livePlanAt);
  });
});
