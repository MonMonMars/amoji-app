// The device-voice PROSODY FLOOR for the two Cantonese female buttons.
//
// Owner, verbatim (2026-12-08):
//   "two cantonese female voice button , but they sound the same to me. but I
//    heard that two voice are very different while you are testing inside
//    cursor broswer. but two voice sound the same in safari and chrome"
//
// The relay and the two Edge speakers are genuinely distinct (`zh-HK-
// HiuMaanNeural` 27 216 B vs `zh-HK-HiuGaaiNeural` 32 544 B, different sha256).
// So the collapse is on the LAST hop. When the neural relay cannot be reached,
// both buttons resolve their device voice through `planSynthFallbackForChoice`
// (lib/voice-synth-plan.ts). On a device with exactly ONE installed Cantonese
// voice — iOS lists only Sin-ji; Android/report Chrome expose the system voice —
// that plan hands the SAME voice to both buttons, and `pickVoice()`
// (lib/voice.ts) used to derive pitch/rate from gender + character colour only,
// never from the button. Same voice + same pitch + same rate = one rendering
// under two labels.
//
// This module is the device-independent guarantee, and it is deliberately pure
// and tiny: each Cantonese female button owns a fixed base pitch/rate even when
// the underlying speaker is shared. HiuGaai is brighter/higher; HiuMaan is
// calmer/lower. The neural relay still wins when it is reachable (it is the
// real speaker); this floor only decides how the *fallback* sounds, so the two
// buttons can never collapse into each other. It never silences a button.

import { edgeVoiceIdForChoice } from './voice-capability';

export interface SpeakerProsody {
  pitch: number;
  rate: number;
}

/**
 * Edge short name → the base pitch/rate this speaker uses on the DEVICE voice.
 *
 * The two tuples are pairwise distinct on both axes, so even a renderer that
 * clamps pitch or ignores rate keeps at least one axis apart. Values are base
 * numbers, not deltas: `pickVoice()` puts the character colour on top, so two
 * characters stay themselves while the two buttons stay distinct from each
 * other.
 */
export const CANTO_FEMALE_SYNTH_PROSODY: Readonly<Record<string, SpeakerProsody>> = {
  // HiuMaan — calmer register. Lower and a touch slower.
  'zh-HK-HiuMaanNeural': { pitch: 0.98, rate: 0.94 },
  // HiuGaai — brighter register. Higher and a touch quicker.
  'zh-HK-HiuGaaiNeural': { pitch: 1.18, rate: 1.1 },
};

/** True when this Edge id is one of the two Cantonese female speakers. */
export function isCantoFemaleEdgeVoice(edgeVoiceId: string | null | undefined): boolean {
  return !!edgeVoiceId && Object.prototype.hasOwnProperty.call(CANTO_FEMALE_SYNTH_PROSODY, edgeVoiceId);
}

/**
 * The prosody floor for an Edge speaker, or null when no floor is defined
 * (every other voice keeps the historical gender/character-derived values).
 */
export function synthProsodyForEdgeVoice(
  edgeVoiceId: string | null | undefined,
): SpeakerProsody | null {
  return isCantoFemaleEdgeVoice(edgeVoiceId)
    ? CANTO_FEMALE_SYNTH_PROSODY[edgeVoiceId!]!
    : null;
}

/**
 * The prosody floor for a picker button id (`gtts:yue:f:mid`, `edge:…`), or
 * null. The button's Edge id is the identity, so this asks the registry rather
 * than keeping a second table of button ids that could drift.
 */
export function synthProsodyForChoice(
  locale: string,
  choiceId: string | null | undefined,
): SpeakerProsody | null {
  if (!choiceId) return null;
  if (locale !== 'yue') return null;
  return synthProsodyForEdgeVoice(edgeVoiceIdForChoice(choiceId));
}
