// Quiet-period body motion cadence — separate from speech on purpose.
//
// OWNER DECISION 2026-11-30: "more idle move, less idle talk." Speech gets
// 3–5 minutes between lines (idle-cadence.ts); the BODY must not slow down
// with it. This module only answers "may the body change pose now?", so a
// long quiet stretch still visibly shifts stance instead of freezing her in
// one loop.
//
// The canvas already re-blends the same clip every IDLE_JOINT_REFRESH_MS
// (lib/idle-refresh.ts), which keeps breathing/joints alive. On top of that,
// this cadence occasionally hands the canvas a DIFFERENT calm stand from the
// owner's enabled rail — same author family only, because an A→B crossfade
// across families reads as a frankenstein mid-pose (lib/idle-clip-family.ts).
// When no safe alternative exists the canvas keeps its current loop: motion
// is never *reduced*, only ever varied.

import { idleClipById } from './idle-clips';
import { idleCrossfadeCompatible } from './idle-clip-family';
import { isBannedAutoIdleClip, isPixelCalmIdleClip, isRetiredIdleClip } from './idle-retired';

/** Quiet before the first body shift — owner J-209: 10 s without interaction. */
export const IDLE_MOTION_FIRST_MS = 10_000;

/** Shortest dwell on one stand (10 s) before another NPC pose beat. */
export const IDLE_MOTION_MIN_MS = 10_000;

/** Longest dwell (20 s) — full jitter, so shifts never look metronomic. */
export const IDLE_MOTION_MAX_MS = 20_000;

export type IdleMotionRng = () => number;

export interface IdleMotionState {
  /** When the current dwell started. */
  anchorAt: number;
  /** Delay drawn for this dwell — fixed until it fires. */
  pendingDelayMs: number;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

/** Full-jitter dwell in [IDLE_MOTION_MIN_MS, IDLE_MOTION_MAX_MS]. */
export function pickIdleMotionDelay(rng: IdleMotionRng): number {
  const span = IDLE_MOTION_MAX_MS - IDLE_MOTION_MIN_MS;
  return IDLE_MOTION_MIN_MS + clamp01(rng()) * span;
}

export function createIdleMotionCadence(
  now: number,
  _rng: IdleMotionRng = Math.random,
): IdleMotionState {
  // First beat: after the 10 s quiet gate (owner J-209: "if no interaction
  // for 10 seconds, it will change idle poses"). Later beats draw 10–20 s.
  return { anchorAt: now, pendingDelayMs: IDLE_MOTION_FIRST_MS };
}

export function nextIdleMotionAt(state: IdleMotionState): number {
  return state.anchorAt + state.pendingDelayMs;
}

export function idleMotionDue(state: IdleMotionState, now: number): boolean {
  return now >= nextIdleMotionAt(state);
}

/** A shift happened (or was skipped): start the next dwell. */
export function noteIdleMotionBeat(
  state: IdleMotionState,
  now: number,
  rng: IdleMotionRng = Math.random,
): IdleMotionState {
  return { anchorAt: now, pendingDelayMs: pickIdleMotionDelay(rng) };
}

/** A user interaction — hold the body still for the first-beat window. */
export function resetIdleMotion(
  now: number,
  _rng: IdleMotionRng = Math.random,
): IdleMotionState {
  // Any interaction restarts the quiet gate; the next pose beat may land once
  // 10 s of quiet have passed, never earlier.
  return { anchorAt: now, pendingDelayMs: IDLE_MOTION_FIRST_MS };
}

/**
 * Pick a different calm stand for the quiet rotation, or null when nothing
 * safe exists. Same author family as `currentClipId` only, never a banned /
 * retired / farewell / performance clip, and never the clip already playing.
 */
export function nextQuietMotionClip(
  availableIds: readonly string[],
  currentClipId: string | null | undefined,
  step: number,
): string | null {
  const current = currentClipId ?? null;
  const seen = new Set<string>();
  const candidates: string[] = [];
  for (const id of availableIds) {
    if (!id || id === current || seen.has(id)) continue;
    if (isRetiredIdleClip(id) || isBannedAutoIdleClip(id)) continue;
    if (!isPixelCalmIdleClip(id)) continue;
    if (current && !idleCrossfadeCompatible(current, id)) continue;
    const clip = idleClipById(id);
    if (!clip || clip.playable === false) continue;
    seen.add(id);
    candidates.push(id);
  }
  if (!candidates.length) return null;
  candidates.sort();
  const n = Number.isFinite(step) ? Math.floor(step) : 0;
  return candidates[Math.abs(n) % candidates.length]!;
}

/** Inputs that must hold the quiet body cadence still. */
export interface BodyMotionGuard {
  speaking?: boolean;
  busy?: boolean;
  hidden?: boolean;
  modalOpen?: boolean;
  /** A music / song bed is audible. */
  musicPlaying?: boolean;
  /** A performance body (dance / sing / martial show) is on stage. */
  performance?: boolean;
}

/**
 * Two writers must never drive the skeleton. While a music/song bed or a
 * performance body is live, the canvas mixer owns hips/legs/arms — the
 * quiet-stand cadence has to yield instead of handing `onAutoIdle` a new idle
 * clip underneath it (owner 2026-12-01: "body and legs shaking" after the
 * music / song button; the swap also pinned a hand-less Rokoko body as the
 * idle, which is where the slow wrist spin came from).
 */
export function bodyMotionSuppressed(env: BodyMotionGuard): boolean {
  return !!(
    env.speaking
    || env.busy
    || env.hidden
    || env.modalOpen
    || env.musicPlaying
    || env.performance
  );
}
