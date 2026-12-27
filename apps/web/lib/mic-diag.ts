'use client';
/**
 * THE MIC TRACE — one phone-readable line that says HOW a turn ended.
 *
 * WHY THIS FILE EXISTS (owner, 2026-12-09)
 * ----------------------------------------
 * Nine reports in, every one of them said "the mic turns off" without saying
 * WHICH rule turned it off, so each round of work guessed. The chat room has
 * several ways to end a turn — a tap, the silence endpointer, the 4 s silent
 * route, the 25 s ceiling, the mute grace, a track `ended`, a page lifecycle
 * event, a failed capture — and only the failures left a detail string.
 *
 * So every ending now writes one line, kept in a tiny in-memory ring, and the
 * latest one is rendered in the room and published on `window`:
 *
 *   mic#3 · tap→close 1180ms · rule:lifecycle-hidden · hidden:1240ms · route:iPhone咪高風
 *
 * It is deliberately ONE line (not a wall of logs): a phone user can long-press
 * it, or the next agent can read it from a screenshot. The events behind it are
 * still kept for a console dump.
 *
 * PURE MODULE: no DOM, no globals at construction. `publishMicTrace` is the
 * only place a browser global is touched, and it is optional.
 */

/** One moment in a turn, relative to the tap. */
export interface MicTraceEvent {
  /** Milliseconds after the tap that started this turn. */
  at: number;
  /** A stable, greppable name: `tap`, `opening`, `live`, `silence-armed`, … */
  tag: string;
  /** Anything the tag needs, already short: `rec:recording`, `rms:0.031`. */
  note?: string;
}

export interface MicTraceSnapshot {
  /** Monotonic turn id, so two reports can be told apart. */
  turn: number;
  /** tap → close, or null while the turn is open. */
  ms: number | null;
  /** The rule that closed the turn, or '' while it is open. */
  rule: string;
  /** The note supplied to the closing rule. */
  note: string;
  /** The input route, when the browser exposed it. */
  route: string;
  events: MicTraceEvent[];
}

const MAX_EVENTS = 24;
const MAX_LINES = 8;
// J-225: the close note carries lead/talk/tail/sttWait/sttRtt so the next
// phone report is additive; 80 chars truncated sttWait off. Kept under the
// one-line budget (<200 chars total in the trace tests).
const MAX_NOTE = 150;

function short(value: string | undefined): string {
  const text = (value ?? '').trim();
  return text.length > MAX_NOTE ? `${text.slice(0, MAX_NOTE - 1)}…` : text;
}

/**
 * A trace is opened by a tap and closed exactly once by the rule that ends the
 * turn. `close()` after `close()` keeps the FIRST rule: the earliest observed
 * ending is the cause, a later teardown is a consequence.
 */
export interface MicTrace {
  /** Begin a turn. `now` is a `performance.now()`-style timestamp. */
  start(turn: number, now: number, route?: string): void;
  /** Fill in the input route once the device reports it (after the tap). */
  route(label: string | undefined): void;
  /** Record a moment. A trace that never started records nothing. */
  mark(now: number, tag: string, note?: string): void;
  /** Close with the rule that ended the turn. Returns the line, or ''. */
  close(now: number, rule: string, note?: string): string;
  /** Is a turn open right now? */
  isOpen(): boolean;
  /** Everything observed, newest close included. */
  snapshot(): MicTraceSnapshot;
  /** The one line, or '' before any turn ran. */
  line(): string;
}

function formatLine(snapshot: MicTraceSnapshot): string {
  if (snapshot.turn === 0) return '';
  const parts = [`mic#${snapshot.turn}`];
  parts.push(snapshot.ms === null ? 'tap→open' : `tap→close ${snapshot.ms}ms`);
  parts.push(`rule:${snapshot.rule || 'open'}`);
  if (snapshot.note) parts.push(short(snapshot.note));
  if (snapshot.route) parts.push(`route:${short(snapshot.route)}`);
  return parts.join(' · ');
}

export function createMicTrace(): MicTrace {
  let turn = 0;
  let startedAt: number | null = null;
  let closedMs: number | null = null;
  let rule = '';
  let note = '';
  let route = '';
  let events: MicTraceEvent[] = [];

  const snapshot = (): MicTraceSnapshot => ({ turn, ms: closedMs, rule, note, route, events: [...events] });

  return {
    start(nextTurn, now, nextRoute) {
      turn = nextTurn;
      startedAt = now;
      closedMs = null;
      rule = '';
      note = '';
      route = short(nextRoute);
      events = [{ at: 0, tag: 'tap' }];
    },
    route(label) {
      if (label) route = short(label);
    },
    mark(now, tag, extra) {
      if (startedAt === null) return;
      if (events.length >= MAX_EVENTS) events.shift();
      const event: MicTraceEvent = { at: Math.max(0, Math.round(now - startedAt)), tag };
      const text = short(extra);
      if (text) event.note = text;
      events.push(event);
    },
    close(now, nextRule, extra) {
      if (startedAt === null) return '';
      if (closedMs === null) {
        closedMs = Math.max(0, Math.round(now - startedAt));
        rule = nextRule;
        note = short(extra);
      }
      return formatLine(snapshot());
    },
    isOpen() {
      return startedAt !== null && closedMs === null;
    },
    snapshot,
    line() {
      return formatLine(snapshot());
    },
  };
}

/* ------------------------------------------------------------------ *
 * The browser sink — the line a phone can show you
 * ------------------------------------------------------------------ */

export interface MicTraceSink {
  /** The latest one-line summary. */
  line: string;
  /** The last few closes, newest last — so two taps can be compared. */
  lines: string[];
  /** Every event of the current/last turn, for a console dump. */
  events: MicTraceEvent[];
  turn: number;
}

/** Keep a short history so "it happened twice" is visible, not inferred. */
export function createMicTraceHistory() {
  const lines: string[] = [];
  return {
    record(line: string): string[] {
      if (!line) return [...lines];
      if (lines[lines.length - 1] !== line) lines.push(line);
      while (lines.length > MAX_LINES) lines.shift();
      return [...lines];
    },
    lines(): string[] {
      return [...lines];
    },
  };
}

/**
 * Publish the trace for the next phone report. Best-effort: a hostile WebView
 * or a test environment simply does not get the key.
 */
export function publishMicTrace(sink: MicTraceSink): void {
  try {
    const g = globalThis as unknown as { __amojiMicDiag?: MicTraceSink };
    g.__amojiMicDiag = sink;
  } catch {
    /* diagnostics must never break the room */
  }
}
