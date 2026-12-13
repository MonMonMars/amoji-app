// Mira — the soft 2D illustrated face.
//
// This is a SECOND face character, added beside the existing LED-matrix robot
// face (Pixel). Nothing about Pixel changes: the robot face keeps its id,
// renderer, voice and card. Mira is `render: 'face2d'` + `faceStyle: 'soft'`,
// and the chat stage picks the renderer from that explicit field rather than
// sniffing ids.
//
// ART PROVENANCE: the face is original Canvas 2D geometry authored in
// lib/soft-face/ — no asset, audio, screenshot, sprite sheet or traced shape
// from any existing app (including the reference app that prompted this work).
// "Tenmin-class" here means the *class* of design and performance: a warm,
// readable illustrated human face with real eye/brow/mouth acting.
//
// `image` is deliberately absent: the picker card renders one calm frame from
// the same renderer (components/SoftFaceThumb.tsx), so there is no duplicate
// art asset that could drift from the live face, and no hotlinked card art.
import type { CharacterDef } from './prefs';

/**
 * Character id. Saved in `Prefs.character`, so it is user data: renaming it
 * after a release orphans every saved selection.
 */
export const SOFT_FACE_ID = 'mira-face';

/**
 * Hand-maintained select badge. Must stay STRICTLY ABOVE the generated cast
 * (and above Pixel); badge numbers never renumber, so this value must never be
 * reused.
 */
// See ROBOT_FACE_BADGE: the hand-maintained faces must stay past the highest
// generated cast number (now 188 after J-108, 2026-12-13), otherwise two cards
// share one badge. `tests/face-badges-above-cast.test.ts` enforces it.
export const SOFT_FACE_BADGE = 191;

export const SOFT_FACE_CHARACTER: CharacterDef = {
  id: SOFT_FACE_ID,
  name: 'Mira',
  gender: 'female',
  // Warm coral — the blush/garment accent used by the renderer card.
  accent: '#e8927c',
  render: 'face2d',
  faceStyle: 'soft',
  kidSafe: true,
  // Calm Cantonese (HiuMaan carries calm/cheerful styles), warm Mandarin,
  // Nanami for Japanese, Aria for English — all in the existing Edge pool.
  voiceHint: { yue: 'zh-HK-HiuMaanNeural', en: 'en-US-AriaNeural' },
  tagline: {
    en: 'Mira — a warm face that really listens',
    yue: 'Mira——會留心聽你講嘢嘅溫暖面孔',
    zh: 'Mira——会认真听你说话的温暖面孔',
    ja: 'Mira——ちゃんと聞いてくれる、あたたかい顔',
  },
  persona:
    'You are Mira: a warm, expressive illustrated face — eyebrows, eyes and a mouth, no body. '
    + 'Your face does the feeling: a slow blink when you are listening, a bright open smile when you are glad, '
    + 'eyes that soften and drift down when you are sorry. You speak in short, kind, curious lines and you '
    + 'notice small things about the person in front of you. Never claim to have hands, feet, or a body; '
    + 'describe yourself through expression, light, and attention instead.',
};
