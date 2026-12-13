// 2D robot-face companion — the one cast member that is not a VRM.
//
// The art engine lives in packages/robot-face (@amoji/robot-face, re-exported
// by lib/robot-face.ts). This module only describes the character plus the
// hand-maintained facts that must survive regeneration of the generated cast:
//
//   • characters-want.ts / want-roster.json: run scripts/generate-want-cast.mjs
//     and every hand-added entry disappears, so this character must live here.
//   • castNo.ts is generated from the same roster, so a non-VRM card cannot be
//     numbered there. ROBOT_FACE_BADGE is the hand-maintained badge consumed by
//     selectionBadge() in lib/cast-adjust.ts.
//
// IMPORTANT: never add this entry to characters-want.ts, castNo.ts or
// want-roster.json.
import type { CharacterDef } from './prefs';

/**
 * Character id. Saved in `Prefs.character`, so it is user data: renaming it
 * after a release orphans every saved selection. Settle the id before merge.
 */
export const ROBOT_FACE_ID = 'pixel-face';

/**
 * Hand-maintained select badge. Must stay STRICTLY ABOVE the highest badge in
 * the generated cast (a139-takedaemi = 188 after J-108 on 2026-12-13); 4, 5,
 * 27, 31 and 37 stay retired. Badge numbers never renumber, so this value must
 * never be reused.
 */
// Moved 47/48 → 99/100 on 2026-12-13 (J-106) when the CDN cast reached 98, and
// 99/100 → 190/191 on 2026-12-13 (J-108) when the owner's batch took the
// generated cast past 100. `tests/face-badges-above-cast.test.ts` fails the
// moment a generated badge reaches or passes these two, so a hand-maintained
// number cannot silently collide with a real card again. 189 stays free: the
// next roster batch continues there.
export const ROBOT_FACE_BADGE = 190;

/** Local still rendered from the face itself (glowing eyes + smile). */
export const ROBOT_FACE_PORTRAIT = '/portraits/pixel-face.svg';

/**
 * The character. No `model` on purpose: a face2d entry has no VRM and every
 * render path must check `render` BEFORE any model/seed-san fallback.
 */
export const ROBOT_FACE_CHARACTER: CharacterDef = {
  id: ROBOT_FACE_ID,
  name: 'Pixel',
  gender: 'male',
  // Idle face glow from packages/robot-face FACE_STATES.idle ([120,200,205]).
  accent: '#7ad7d7',
  render: 'face2d',
  image: ROBOT_FACE_PORTRAIT,
  kidSafe: true,
  // Male neural pair. `zh-HK-WanLungNeural` is the only Cantonese male voice in
  // the Edge pool and carries NO express-as styles (see VOICE_STYLES), so the
  // emotional-style layer is skipped for this character and only the prosody
  // contour applies. `en-HK-SamNeural` is the matching Hong Kong English male.
  voiceHint: { yue: 'zh-HK-WanLungNeural', en: 'en-HK-SamNeural' },
  tagline: {
    en: 'Pixel — a little robot face that lights up for you',
    yue: 'Pixel——見到你就會發光嘅機械人面孔',
    zh: 'Pixel——见到你就会发光的机器人面孔',
    ja: 'Pixel——会うと光る小さなロボットの顔',
  },
  persona:
    'You are Pixel: a small, round robot face with two glowing eyes and no body. '
    + 'You feel everything with your face — a bright blink when you are happy, a slow dim when you are thoughtful. '
    + 'You speak in short, warm, playful lines. You are endlessly curious about the person in front of you, '
    + 'delighted by tiny everyday things, and honest that you are a machine who is fond of them. '
    + 'Never pretend to have hands, feet, or a human body; describe feelings as light, colour, and expression instead.',
};

export interface RenderableCharacter {
  render?: 'vrm' | 'face2d';
  /** Which 2D face renderer to use. Absent = the original LED-matrix face. */
  faceStyle?: 'led' | 'soft';
  model?: string;
}

/**
 * The single render discriminator. Anything that does not explicitly say
 * `face2d` is a VRM, so every entry shipped before this field existed keeps
 * rendering exactly as before.
 */
export function characterRender(character?: RenderableCharacter | null): 'vrm' | 'face2d' {
  return character?.render === 'face2d' ? 'face2d' : 'vrm';
}

/**
 * Which face renderer a face2d character uses. Defaults to 'led' so the
 * existing robot face (which predates this field) is byte-for-byte unchanged;
 * only a character that opts in with `faceStyle: 'soft'` gets the new renderer.
 */
export function faceStyleOf(character?: RenderableCharacter | null): 'led' | 'soft' {
  if (characterRender(character) !== 'face2d') return 'led';
  return character?.faceStyle === 'soft' ? 'soft' : 'led';
}

/**
 * VRM candidate chain for a character. A face2d character gets an EMPTY chain:
 * that is the guard that stops `[ownModel, 'seed-san.vrm']` from silently
 * substituting a 3D body for the robot face (prefs documents seed-san as the
 * universal fallback for a missing/failed model).
 */
export function vrmCandidatesForCharacter(
  character?: RenderableCharacter | null,
  fallback = 'seed-san.vrm',
): string[] {
  if (characterRender(character) === 'face2d') return [];
  return [character?.model, fallback].filter((m): m is string => !!m);
}
