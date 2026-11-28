// EmotionFrame.face → @amoji/robot-face hint weights (2D face only).
//
// The emotion engine (lib/companion.ts → @amoji/emotion-core) is the single
// source of feeling for both renderers. The VRM applies these channels through
// lib/emotion-presentation.ts; the 2D face needs them as state names instead,
// because the SDK blends whole expression looks. This module is the only
// translation step — no second emotion analyser is created for the robot.

import type { FaceParams } from '@amoji/emotion-core';

export type FaceHints = Record<string, number>;

/**
 * Map facial evidence to the SDK's expression state names. Only states with a
 * meaningful signal survive (>= 0.12); the SDK takes the top three and blends.
 */
export function faceHintsFromEmotion(
  face: Partial<FaceParams> | Record<string, number | undefined> | null | undefined,
): FaceHints {
  if (!face) return {};
  const n = (k: string): number => {
    const v = (face as Record<string, number | undefined>)[k];
    return typeof v === 'number' && Number.isFinite(v) ? v : 0;
  };
  const hints: FaceHints = {
    joy: n('mouthSmile') * 0.85 + n('cheekRaise') * 0.35,
    excitement: n('mouthSmile') * 0.5 + n('eyeWide') * 0.4 + n('cheekRaise') * 0.2,
    sadness: n('mouthFrown') * 0.85 + n('browInnerUp') * 0.5,
    anger: n('browDown') * 0.85 + n('lipPress') * 0.35,
    surprise: n('eyeWide') * 0.85 + n('browOuterUp') * 0.35,
    fear: n('eyeWide') * 0.5 + n('mouthStretch') * 0.4 + n('browInnerUp') * 0.3,
    disgust: n('noseWrinkle') * 0.9,
    embarrassment: n('cheekRaise') * 0.55 + n('mouthPucker') * 0.3,
    love: n('cheekRaise') * 0.4 + n('mouthSmile') * 0.4,
    contentment: n('lidClosure') * 0.55 + n('mouthSmile') * 0.2,
  };
  const out: FaceHints = {};
  for (const [k, v] of Object.entries(hints)) if (v >= 0.12) out[k] = Math.min(1, v);
  return out;
}
