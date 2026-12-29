/**
 * Single gate for listen / sing / dance performance flow (r214).
 * Replaces scattered ChatPanel refs + documents phase for SING_DANCE_PIPELINE.
 */

import type { PerformanceClip } from './performance-clips';
import {
  armPerfDance,
  refreshPendingPerfDance,
  shouldStartDanceOnAudioPlaying,
  type PendingPerfDance,
  type PerfBodyMotion,
} from './dance-audio-gate';

export type PerformancePhase = 'idle' | 'intro' | 'listen' | 'sing' | 'dance' | 'ending';

export interface PerformanceSessionSnapshot {
  phase: PerformancePhase;
  listenOnly: boolean;
  clip: PerformanceClip | null;
  pendingBody: PendingPerfDance | null;
}

let phase: PerformancePhase = 'idle';
let listenOnly = false;
let clip: PerformanceClip | null = null;
let pendingBody: PendingPerfDance | null = null;

function snapshot(): PerformanceSessionSnapshot {
  return { phase, listenOnly, clip, pendingBody };
}

/** @internal tests */
export function getPerformanceSession(): PerformanceSessionSnapshot {
  return snapshot();
}

export function performanceSessionPhase(): PerformancePhase {
  return phase;
}

export function isListenOnlyPerformance(): boolean {
  return listenOnly && (phase === 'listen' || phase === 'intro');
}

/** True while swapping beds — do not clearMove on library `stopped`. */
export function shouldDeferClearOnBedStop(): boolean {
  return pendingBody !== null;
}

export function activePerformanceClip(): PerformanceClip | null {
  return clip;
}

/** Arm intro + bed; body stays calm until library `playing` (unless listen-only). */
export function beginPerformanceSession(
  kind: 'song' | 'dance',
  resolvedClip: PerformanceClip,
  holdMs: number,
  listenOnlyBed = false,
  motion: PerfBodyMotion = kind === 'song' ? 'sing' : 'dance',
): void {
  const bodyMotion: PerfBodyMotion = listenOnlyBed ? 'listen' : motion;
  phase = listenOnlyBed
    ? 'listen'
    : bodyMotion === 'sing'
      ? 'sing'
      : bodyMotion === 'listen'
        ? 'listen'
        : 'dance';
  listenOnly = listenOnlyBed;
  clip = resolvedClip;
  pendingBody = listenOnlyBed
    ? null
    // `listen` travels through the dance gate (the bed is a dance-kind clip)
    // and carries its own motion so ChatPanel picks the owner dance pool
    // (J-230; lib_C41 only at the end of fallback).
    : armPerfDance(
        bodyMotion === 'sing' ? 'sing' : 'dance',
        holdMs,
        resolvedClip.id,
        bodyMotion,
      );
}

/** After `startLibraryPerformance` resolves the audible bed. */
export function syncPerformanceBed(playing: PerformanceClip, holdMs: number): void {
  clip = playing;
  if (listenOnly || !pendingBody) return;
  const refreshed = refreshPendingPerfDance(pendingBody, playing.id, holdMs);
  if (refreshed) pendingBody = refreshed;
}

export function clearPerformanceBodyArm(): void {
  pendingBody = null;
}

/** Consume pending body when library bed reports playing; null if not ready. */
export function takePendingBodyForPlaying(playingId: string): PendingPerfDance | null {
  if (!shouldStartDanceOnAudioPlaying(pendingBody, playingId)) return null;
  const arm = pendingBody;
  pendingBody = null;
  phase = arm.motion === 'sing' ? 'sing' : arm.motion === 'listen' ? 'listen' : 'dance';
  return arm;
}

/** Resolve clip for motion profile — session clip wins when ids match. */
export function performanceClipForPlaying(playingId: string): PerformanceClip | null {
  if (clip?.id === playingId) return clip;
  return clip;
}

export function markPerformanceIntro(): void {
  if (phase !== 'idle') phase = listenOnly ? 'listen' : phase;
}

export function endPerformanceSession(): void {
  phase = 'ending';
  pendingBody = null;
  clip = null;
  listenOnly = false;
  phase = 'idle';
}