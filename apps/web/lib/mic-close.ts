'use client';
/**
 * J-225 — THE CLOSE LEDGER + FINAL-UPLOAD DECISION (rule 16 rewrite).
 *
 * Owner Pixel's live `.540` iPhone trace:
 *   mic#2 · tap→close 6994ms · rule:segment:spoke · ms:3369 · peak:1.000 ·
 *   voiced:15/31 · pcm:worklet · sttWait:1056ms · route:iPhone咪高風
 *
 * The line is additive only if the parts are visible:
 *   tap→close = lead (tap → speech-start) + segment ms (talk + tail) + sttWait.
 * For this report that is 2 569 + 3 369 + 1 056 = 6 994 ms. `sttWait` was
 * measured from the commit, hiding that the close cut had already been in
 * flight for the rest of the tail; `lead` was not printed at all, hiding the
 * model-ready arming wait before speech began.
 *
 * This module owns two pure things so ChatPanel / `mic-always-on` / tests
 * cannot re-derive them differently:
 *   1. `CloseTimeline` + `accountClose()` — one accounting model for the
 *      trace note, including `lead:` / `talk:` / `tail:` split;
 *   2. `planFinalUpload()` — whether the committed segment reuses the close
 *      cut's in-flight `/stt` promise (same segment generation + key) or must
 *      upload fresh (tap-finish before any quiet cut, resumed voice, stale cut).
 */

export interface CloseTimeline {
  /** Tap that opened the trace (null for a hands-free/auto turn). */
  tapAt: number | null;
  /** VAD speech-start (segment open). */
  speechAt: number | null;
  /** Last speculative close-cut request (onSettle). */
  cutAt: number | null;
  /** Segment commit (onSegment). */
  closedAt: number | null;
  /** Final transcript resolved (trace close). */
  resolvedAt: number | null;
}

export function createCloseTimeline(): CloseTimeline {
  return { tapAt: null, speechAt: null, cutAt: null, closedAt: null, resolvedAt: null };
}

export function markCloseTap(timeline: CloseTimeline, at: number): void {
  timeline.tapAt = at;
}

export function markCloseSpeech(timeline: CloseTimeline, at: number): void {
  // J-228: one timeline per utterance. A tapped trace opened once and then
  // carried `tapAt` across every hands-free turn of the session (each later
  // close printed `lead` = minutes since the first tap). Once the previous
  // utterance has committed (closedAt) or resolved (resolvedAt), a new
  // speech-start begins a fresh hands-free turn with no tap.
  if (timeline.closedAt !== null || timeline.resolvedAt !== null) {
    timeline.tapAt = null;
    timeline.cutAt = null;
    timeline.closedAt = null;
    timeline.resolvedAt = null;
  }
  timeline.speechAt = at;
}

export function markCloseCut(timeline: CloseTimeline, at: number): void {
  timeline.cutAt = at;
}

export function markCloseClosed(timeline: CloseTimeline, at: number): void {
  timeline.closedAt = at;
}

export function markCloseResolved(timeline: CloseTimeline, at: number): void {
  timeline.resolvedAt = at;
}

export interface CloseSegmentTiming {
  /** Speech start → last voiced frame (ms), from the always-on segment. */
  talkMs?: number;
  /** Last voiced frame → segment commit (ms), from the always-on segment. */
  tailMs?: number;
}

export interface CloseAccounting {
  /** Tap → VAD speech-start (includes arming / leading silence / onset). */
  leadMs: number | null;
  /** Spoken part of the segment (speech start → last voiced frame). */
  talkMs: number | null;
  /** Trailing silence in the segment (last voiced frame → commit). */
  tailMs: number | null;
  /** Commit → final transcript (the historical `sttWait`). */
  sttWaitMs: number | null;
  /** Close cut request → final transcript (Whisper + network RTT). */
  sttRttMs: number | null;
  /** Last voiced frame → final transcript. This is what he feels as "slow". */
  postSpeechMs: number | null;
  /** Tap → final transcript (what the one-line trace prints). */
  tapToCloseMs: number | null;
}

/**
 * Account for every millisecond of a closed always-on turn.
 * Pure arithmetic over recorded timestamps; missing stamps stay null rather
 * than being invented (a hands-free turn has no tap, a truncated segment has
 * no transcript).
 */
export function accountClose(
  timeline: CloseTimeline,
  segment: CloseSegmentTiming = {},
): CloseAccounting {
  const leadMs = timeline.tapAt !== null && timeline.speechAt !== null
    ? Math.max(0, Math.round(timeline.speechAt - timeline.tapAt))
    : null;
  const sttWaitMs = timeline.closedAt !== null && timeline.resolvedAt !== null
    ? Math.max(0, Math.round(timeline.resolvedAt - timeline.closedAt))
    : null;
  const sttRttMs = timeline.cutAt !== null && timeline.resolvedAt !== null
    ? Math.max(0, Math.round(timeline.resolvedAt - timeline.cutAt))
    : null;
  const talkMs = typeof segment.talkMs === 'number' ? segment.talkMs : null;
  const tailMs = typeof segment.tailMs === 'number' ? segment.tailMs : null;
  const postSpeechMs = timeline.closedAt !== null && timeline.resolvedAt !== null && tailMs !== null
    ? Math.max(0, Math.round(tailMs + (timeline.resolvedAt - timeline.closedAt)))
    : null;
  const tapToCloseMs = timeline.tapAt !== null && timeline.resolvedAt !== null
    ? Math.max(0, Math.round(timeline.resolvedAt - timeline.tapAt))
    : null;
  return { leadMs, talkMs, tailMs, sttWaitMs, sttRttMs, postSpeechMs, tapToCloseMs };
}

/**
 * The diagnostic suffix appended after `sttWait:…ms`. Short keys keep the one
 * phone-readable line under `lib/mic-diag.ts`'s note budget while making the
 * next report self-accounting: tap→close = lead + talk + tail + sttWait.
 */
export function formatCloseTail(
  timeline: CloseTimeline,
  segment: CloseSegmentTiming = {},
): string {
  const a = accountClose(timeline, segment);
  const parts: string[] = [];
  if (a.leadMs !== null) parts.push(`lead:${a.leadMs}ms`);
  if (a.talkMs !== null) parts.push(`talk:${a.talkMs}ms`);
  if (a.tailMs !== null) parts.push(`tail:${a.tailMs}ms`);
  if (a.sttRttMs !== null) parts.push(`sttRtt:${a.sttRttMs}ms`);
  return parts.length > 0 ? ` · ${parts.join(' · ')}` : '';
}

export interface SettleCandidate {
  key: string;
  /** Segment generation captured when the close cut was issued. */
  gen: number;
}

export type FinalUploadPlan =
  | { kind: 'reuse-settle'; key: string }
  | { kind: 'fresh-upload'; reason: 'no-cut' | 'stale-key' | 'stale-gen' };

/**
 * ONE table for the final upload: reuse the close cut only when it belongs to
 * THIS segment and THIS generation. Everything else is a fresh full-segment
 * upload (tap-finish before any quiet pause, voice resumed after a cut, or a
 * cut orphaned by a newer utterance).
 */
export function planFinalUpload(input: {
  segmentSettleKey?: string;
  segmentGen: number;
  candidate: SettleCandidate | null;
}): FinalUploadPlan {
  const { segmentSettleKey, segmentGen, candidate } = input;
  if (!segmentSettleKey || !candidate) return { kind: 'fresh-upload', reason: 'no-cut' };
  if (candidate.key !== segmentSettleKey) return { kind: 'fresh-upload', reason: 'stale-key' };
  if (candidate.gen !== segmentGen) return { kind: 'fresh-upload', reason: 'stale-gen' };
  return { kind: 'reuse-settle', key: candidate.key };
}
