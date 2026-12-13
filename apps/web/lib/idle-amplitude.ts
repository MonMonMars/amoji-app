// Idle VRMA motion damp — even "good" catalog stands thrash when full
// amplitude + A→B blend + head additives stack. Pull body tracks toward the
// clip's first keyframe; crush head/neck motion so sky-look never returns.
// v6+r217: visible calm breath — enough VRMA motion to read alive, not thrash.

import * as THREE from 'three';
import { IDLE_VISIBLE_MIN_PLAYBACK } from './idle-v2-visible';

/** Keep this fraction of body quaternion motion (rest → key). Visible sway/breath. */
export const IDLE_BODY_AMPLITUDE = 0.38;

/** Head / neck keep a sliver — kills sky-look but allows subtle life. */
export const IDLE_HEAD_AMPLITUDE = 0.1;

/** Calm playback — slow enough to read as idle, fast enough to loop visibly. */
export const IDLE_PLAYBACK_TIME_SCALE = 0.78;

/**
 * Rocketbox breathe idles are authored at ~1/10 the amplitude of the catalog
 * stands (chest 0.2–1.0°, head ~1°). The shared 0.38 body / 0.1 head damp
 * leaves them visually frozen, so these keep their authored motion. Rocketbox
 * neutrals do NOT belong here — they gesture (arms up to 38°) and are damped.
 */
export const IDLE_UNDAMPED_CLIP_IDS: ReadonlySet<string> = new Set([
  'lib_C170', // RocketboxBreatheF01
  'lib_C171', // RocketboxBreatheM01
  'lib_C174', // RocketboxBreatheF02
  'lib_C175', // RocketboxBreatheM02
  'lib_C176', // RocketboxBreatheF03
  'lib_C177', // RocketboxBreatheM03
]);

/**
 * Idle damp entry point. Skips the crush for clips authored too quietly for
 * it; everything else keeps the calibrated 0.38 / 0.1.
 */
export function dampenIdleClip(clip: THREE.AnimationClip, clipId: string): void {
  if (IDLE_UNDAMPED_CLIP_IDS.has(clipId)) return;
  dampenIdleClipAmplitude(clip);
}

const HEADISH_RE = /(head|neck|eye)/i;

const _q0 = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _out = new THREE.Quaternion();

function trackBoneName(trackName: string): string {
  const path = trackName.endsWith('.quaternion')
    ? trackName.slice(0, -'.quaternion'.length)
    : trackName.endsWith('.position')
      ? trackName.slice(0, -'.position'.length)
      : trackName;
  if (path.includes('[') && path.endsWith(']')) {
    return path.slice(path.lastIndexOf('[') + 1, -1);
  }
  return path.slice(path.lastIndexOf('.') + 1);
}

function isHeadishTrack(trackName: string): boolean {
  return HEADISH_RE.test(trackBoneName(trackName));
}

/**
 * In-place: slerp every quaternion key toward the clip's first key.
 * Hips stay untouched (rebaseClipHips / plant already own them).
 */
export function dampenIdleClipAmplitude(
  clip: THREE.AnimationClip,
  bodyAmp = IDLE_BODY_AMPLITUDE,
  headAmp = IDLE_HEAD_AMPLITUDE,
): void {
  const body = Math.min(1, Math.max(0, bodyAmp));
  const head = Math.min(1, Math.max(0, headAmp));
  for (const track of clip.tracks) {
    if (!track.name.endsWith('.quaternion')) continue;
    const bone = trackBoneName(track.name);
    if (/^hips$/i.test(bone)) continue;
    const v = track.values;
    if (v.length < 8) continue;
    _q0.set(v[0]!, v[1]!, v[2]!, v[3]!).normalize();
    const amp = isHeadishTrack(track.name) ? head : body;
    if (amp >= 0.999) continue;
    for (let i = 4; i + 3 < v.length; i += 4) {
      _q.set(v[i]!, v[i + 1]!, v[i + 2]!, v[i + 3]!).normalize();
      if (_q0.dot(_q) < 0) {
        _q.x = -_q.x;
        _q.y = -_q.y;
        _q.z = -_q.z;
        _q.w = -_q.w;
      }
      _out.copy(_q0).slerp(_q, amp);
      v[i] = _out.x;
      v[i + 1] = _out.y;
      v[i + 2] = _out.z;
      v[i + 3] = _out.w;
    }
  }
}

/**
 * J-112: hold an idle clip's head/neck (and eye) quaternion keys at the clip's
 * FIRST frame, so the clip contributes NO head angle over time. The resting
 * head is then owned by the breath driver (`lib/idle-head-breath.ts`) through
 * the additive head channel — a clip swap, an A→B crossfade or the 28 s joint
 * refresh can only change the constant base, never introduce a step.
 *
 * Why this is safe: the caller applies it only to the breathing-head idle
 * (`isBreathingHeadIdleClip`), and the track still exists (constant), so the
 * bone stays inside `clipAnimatedBones` and the mixer still owns that bone.
 */
export function pinIdleHeadTracks(clip: THREE.AnimationClip): void {
  for (const track of clip.tracks) {
    if (!track.name.endsWith('.quaternion')) continue;
    if (!isHeadishTrack(track.name)) continue;
    const v = track.values;
    if (v.length < 8) continue;
    const qx = v[0]!, qy = v[1]!, qz = v[2]!, qw = v[3]!;
    for (let i = 4; i + 3 < v.length; i += 4) {
      v[i] = qx;
      v[i + 1] = qy;
      v[i + 2] = qz;
      v[i + 3] = qw;
    }
  }
}

/** Scale personality idle timeScale down for calm static stands. */
export function idlePlaybackTimeScale(personalityScale: number): number {
  const p = Number.isFinite(personalityScale) ? personalityScale : 1;
  return Math.max(IDLE_VISIBLE_MIN_PLAYBACK, Math.min(1.1, p * IDLE_PLAYBACK_TIME_SCALE));
}

/**
 * Kill upward head pitch from engine gaze while a calm idle clip drives the
 * body (look-at sky). Downward glances stay tiny.
 */
export function calmIdleHeadPitch(rawPitch: number): number {
  if (!Number.isFinite(rawPitch)) return 0;
  // Negative pitch = look up on our mapped axis — clamp hard.
  if (rawPitch < 0) return rawPitch * 0.04;
  return Math.min(rawPitch, 0.03) * 0.2;
}
