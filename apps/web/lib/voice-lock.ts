/**
 * J-213 — one character = one voice, start to end.
 *
 * Owner report (Pixel/Mon, 2026-12-23, iPhone Safari):
 * "I don'tkno why , sometimes the voice will change to another TTS voice,
 *  please make sure the same character only use one voice from start to end.
 *  no suddenlly change to other character voice."
 *
 * Before this module a character's speaker was re-decided on every seam:
 *
 *   1. Waiting phase: `waiting-clips.ts` plays pre-recorded MP3s baked with
 *      ONE Edge voice per (locale, gender) — e.g. `zh-HK-HiuMaanNeural` for
 *      every Cantonese woman. A character whose chat voice is HiuGaai (or a
 *      gTTS / OS voice) heard HiuMaan during the stall, then her own voice
 *      (or the generic Google woman) for the reply — an audible swap.
 *   2. `stickyTtsHop` was keyed only on {voicePin, lang} (not characterId),
 *      was cleared on every `stopSpeakingForInterrupt()` (every user turn),
 *      and was set on the first audible tier. A transient Edge/gTTS failure
 *      on turn N could lock or flip a different tier, and the next user turn
 *      re-raced the whole chain.
 *   3. Mid-line fall-through: after gTTS started, a partial failure could
 *      hop to Edge/synth; after Edge started, a failure could hop to gTTS/OS.
 *   4. Singing resolved the per-character Edge CAST voice while chat used
 *      the pinned button / gTTS speaker.
 *
 * The model here is deliberately small and pure-first:
 *
 *   - `resolveVoiceLockIdentity(...)` deterministically names the ONE voice
 *     identity for (character, language, choice): the speaker id on each
 *     tier, the canonical tier, the gTTS `tl`, and the delivery gender.
 *   - A runtime pin (`pinnedVoiceTier` / `pinVoiceTier`) records the first
 *     tier that actually made sound for that identity. It is keyed by
 *     character + language + choice and is NOT cleared by a user interrupt,
 *     poke, resume, retry or next turn. Every later line/delivery for that
 *     identity is restricted to that tier (`hopsForVoiceLock`), so a
 *     transient failure fails closed (or retries the SAME speaker's
 *     remainder) instead of borrowing another character's / generic voice.
 *   - A pre-recorded waiting clip may play ONLY when the character's locked
 *     speaker is the same Edge speaker the clip was baked with. Otherwise
 *     the wait line stays silent (visual wait label / streaming still work)
 *     rather than voicing another woman for two seconds.
 *
 * Distinct characters keep their own identities: the lock key includes
 * `characterId`, and the existing per-button distinctness rules in
 * voice-capability / edge-cast are untouched.
 */

import type { Lang } from './prefs';
import { characterVoiceGender } from './voice-gender';
import {
  deliveryGenderForChoice,
  edgeVoiceIdForChoice,
  isVoiceLocale,
  pitchTierForChoice,
  tlForChoice,
} from './voice-capability';
import { edgeVoiceIdForTier, type VoiceLocale } from './voice-catalog';
import { chatMaleEdgeVoiceId } from './male-voice-route';
import { buttonCannotUseGtts, gttsSpeakerKey } from './tts-button-registry';
import { effectiveVoiceChoiceId } from './voice-picks';
import type { FreeVoiceHop } from './tts-chain';

export type VoiceLockTier = 'openai' | 'canto-nano' | 'edge' | 'gtts' | 'synth';

export interface VoiceLockIdentity {
  /** Stable runtime-pin key: character + language + captured choice. */
  key: string;
  characterId: string;
  lang: Lang;
  /** Captured voice choice id (may be null when the line had no pin). */
  choiceId: string | null;
  deliveryGender: 'female' | 'male';
  /** gTTS speaker selector (only one speaker per `tl`). */
  gttsTl: string;
  /** Neural speaker id this identity names on the Edge tier. */
  edgeVoiceId: string;
  /** Tier this identity should start on when nothing is pinned yet. */
  canonicalTier: 'edge' | 'gtts';
  /** Stable human-readable speaker fingerprint for logs/tests. */
  speakerKey: string;
}

/**
 * The Edge voice each pre-recorded waiting clip was baked with.
 * Kept in lock-step with `scripts/generate-waiting-clips.mjs`.
 */
export const WAITING_CLIP_VOICES: Record<
  VoiceLocale,
  Record<'female' | 'male', string>
> = {
  yue: { female: 'zh-HK-HiuMaanNeural', male: 'zh-HK-WanLungNeural' },
  zh: { female: 'zh-CN-XiaoxiaoNeural', male: 'zh-CN-YunjianNeural' },
  ja: { female: 'ja-JP-NanamiNeural', male: 'ja-JP-KeitaNeural' },
  en: { female: 'en-US-JennyNeural', male: 'en-US-GuyNeural' },
};

const LOCALES: readonly VoiceLocale[] = ['yue', 'zh', 'ja', 'en'];

export function waitingClipSpeaker(locale: string, gender: 'female' | 'male'): string {
  const loc: VoiceLocale = LOCALES.includes(locale as VoiceLocale)
    ? (locale as VoiceLocale)
    : 'en';
  return WAITING_CLIP_VOICES[loc][gender];
}

/**
 * Resolve the canonical voice identity for a character in a language.
 * Pure with respect to the passed `choiceId`; only `choiceId === undefined`
 * reads the live picker (the standalone-line fallback, same as performSpeak).
 */
export function resolveVoiceLockIdentity(
  characterId: string,
  lang: Lang,
  choiceId?: string | null,
): VoiceLockIdentity {
  const resolvedChoice = choiceId === undefined
    ? effectiveVoiceChoiceId(lang, characterId)
    : choiceId;
  const voiceLocale = isVoiceLocale(lang);
  const companionGender = characterVoiceGender(characterId);
  const deliveryGender = voiceLocale
    ? deliveryGenderForChoice(lang, resolvedChoice, companionGender)
    : companionGender;
  const pitchTier = pitchTierForChoice(resolvedChoice);
  const edgeLocale: VoiceLocale = voiceLocale ? lang : 'en';
  const edgeVoiceId = edgeVoiceIdForChoice(resolvedChoice, deliveryGender)
    ?? chatMaleEdgeVoiceId(edgeLocale, resolvedChoice, deliveryGender, pitchTier)
    ?? edgeVoiceIdForTier(edgeLocale, deliveryGender, pitchTier);
  const gttsTl = voiceLocale ? tlForChoice(lang, resolvedChoice) : 'en-US';
  const neuralOnly = voiceLocale
    && deliveryGender !== 'male'
    && buttonCannotUseGtts(lang, resolvedChoice);
  const canonicalTier: 'edge' | 'gtts' = deliveryGender === 'male' || neuralOnly
    ? 'edge'
    : 'gtts';
  const normalizedChoice = resolvedChoice ?? null;
  const speakerKey = canonicalTier === 'edge'
    ? `edge:${edgeVoiceId}`
    : `gtts:${gttsSpeakerKey(gttsTl)}`;
  return {
    key: `${characterId}|${lang}|${normalizedChoice ?? 'none'}`,
    characterId,
    lang,
    choiceId: normalizedChoice,
    deliveryGender,
    gttsTl,
    edgeVoiceId,
    canonicalTier,
    speakerKey,
  };
}

/** Speaker fingerprint for the tier a line is actually allowed to use. */
export function speakerKeyForTier(identity: VoiceLockIdentity, tier: VoiceLockTier): string {
  switch (tier) {
    case 'edge':
      return `edge:${identity.edgeVoiceId}`;
    case 'gtts':
      return `gtts:${gttsSpeakerKey(identity.gttsTl)}`;
    case 'openai':
      return `openai:${identity.deliveryGender}`;
    case 'canto-nano':
      return 'canto-nano:female';
    case 'synth':
      return `synth:${identity.characterId}:${identity.deliveryGender}`;
  }
}

// ---- runtime pin -----------------------------------------------------------
// First tier that actually makes sound wins. Not cleared on user interrupt,
// poke hold, line resume, retry or next turn — the character's voice is a
// property of the character session, not of one speech job.

const tierLocks = new Map<string, VoiceLockTier>();

/** Current locked tier for this identity, or null before the first sound. */
export function pinnedVoiceTier(identity: VoiceLockIdentity): VoiceLockTier | null {
  return tierLocks.get(identity.key) ?? null;
}

/** Record the tier that actually spoke for this identity (first sound wins). */
export function pinVoiceTier(identity: VoiceLockIdentity, tier: VoiceLockTier): VoiceLockTier {
  const existing = tierLocks.get(identity.key);
  if (existing) return existing;
  tierLocks.set(identity.key, tier);
  return tier;
}

/** Vitest only — the session pin must not leak between cases. */
export function resetVoiceLockForTests(): void {
  tierLocks.clear();
}

/**
 * Restrict the free-tier hop list to the identity's locked tier.
 *
 * - No pin yet: base chain unchanged (the first audible hop will pin).
 * - Pinned `synth`: only the device speaker (same OS voice for the session).
 * - Pinned `gtts`: only the MP3 speaker; if that tier is not allowed in this
 *   chain (e.g. male / neural-only), no hop runs and the line fails closed.
 * - Pinned `edge`: only Edge, and only while Edge is in the base chain.
 * - Pinned `openai`: handled by the OpenAI branch; no free hop runs.
 */
export function hopsForVoiceLock(
  baseHops: readonly FreeVoiceHop[],
  lockedTier: VoiceLockTier | null | undefined,
): FreeVoiceHop[] {
  if (!lockedTier) return [...baseHops];
  if (lockedTier === 'openai') return [];
  if (lockedTier === 'synth') return ['synth'];
  return baseHops.includes(lockedTier) ? [lockedTier] : [];
}

/**
 * May a pre-recorded waiting clip play for this character?
 *
 * The clip is a fixed Edge speaker per (locale, gender). It is safe ONLY when
 * the character's identity resolves to that exact Edge speaker on the Edge
 * tier — either the already-pinned tier, or (before first sound) a canonical
 * Edge identity. A gTTS/OS/other-Edge identity stays silent during loading
 * rather than voicing another woman.
 */
export function waitingClipMatchesVoice(
  identity: VoiceLockIdentity,
  lockedTier: VoiceLockTier | null | undefined = undefined,
): boolean {
  const tier = lockedTier === undefined ? pinnedVoiceTier(identity) : lockedTier;
  if (tier) {
    if (tier !== 'edge') return false;
  } else if (identity.canonicalTier !== 'edge') {
    return false;
  }
  const baked = waitingClipSpeaker(identity.lang, identity.deliveryGender);
  return identity.edgeVoiceId === baked;
}

/**
 * May a recorded emotion-express burst lead this reply?
 *
 * J-214 bursts are baked per (locale, delivery gender) with the same Edge
 * speaker as waiting clips, but they are part of the reply itself rather than
 * a silent bridge. Keep them voice-locked:
 *   - once this identity has pinned a non-Edge tier (gTTS / OS / OpenAI /
 *     canto-nano), never drop an Edge-baked burst into her reply;
 *   - a different Edge speaker (e.g. HiuGaai picked for a HiuMaan character)
 *     cannot use the baked HiuMaan burst;
 *   - before the first sound, allow the identity whose named Edge speaker IS
 *     the baked one (so the default female companion still gets her smile /
 *     laugh / think burst once, while a mismatched voice never does).
 */
export function emotionClipMatchesVoice(
  identity: VoiceLockIdentity,
  lockedTier: VoiceLockTier | null | undefined = undefined,
): boolean {
  const tier = lockedTier === undefined ? pinnedVoiceTier(identity) : lockedTier;
  if (tier && tier !== 'edge') return false;
  const baked = waitingClipSpeaker(identity.lang, identity.deliveryGender);
  return identity.edgeVoiceId === baked;
}

/** Optional helper for logs: which speaker this identity promises. */
export function voiceLockSpeakerFor(
  identity: VoiceLockIdentity,
  lockedTier: VoiceLockTier | null | undefined = undefined,
): string {
  const tier = lockedTier === undefined ? pinnedVoiceTier(identity) : lockedTier;
  return speakerKeyForTier(identity, tier ?? identity.canonicalTier);
}
