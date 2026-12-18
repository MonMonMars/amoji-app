'use client';
// Content-driven motion director — body + idle + face mood come from the
// CHAT TEXT (keyword / lexicon rules), never from LLM emotion tags.
// ChatPanel must call applyContentMood (lexicon channel), never applyLlmHints.
// Idle silence uses idle-passive-loop (relax → stretch → look). Explicit
// activities use moves.ts. Everyday chat uses chat-auto-idle buckets.
//
// User movement rules applied here:
// - dance / sing / music → detectMove (user) + performance-motion preferred clips
// - weather / news / story talk → calm look/breathe idle (via chat-auto-idle)
// - cheer / clap / goodbye emotion beats from moves.ts (assistant replies OK)
// - HelloWave only on farewell / goodbye
// - open greet stays passive (no wave / no dance)

import { analyzeText } from '@amoji/emotion-core';
import { isCalmTalkContent, resolveChatAutoIdle } from './chat-auto-idle';
import { detectMove, type MoveKind } from './moves';
import { isPassiveIdleClip } from './idle-passive-loop';
import { feltMood, moodToHints } from './memory';
import { loadPrefs } from './prefs';
import { idleClipById } from './idle-clips';
import { detectMusicStyle, STYLE_CLIP_HINTS } from './music-catalog';
import { musicAskListenOnly, resolveMusicAsk } from './music-ask';
import { resolvePerfMotion } from './performance-motion';
import { ownerDanceBodyPrefs, ownerSingBodyPrefs } from './owner-perf-body';

/** Lexicon weight that counts as a “strong” hit before the face floor boost. */
const STRONG_LEX_FLOOR = 0.55;
/** Floor applied to strong lexical hits so the face channel is clearly non-neutral. */
const STRONG_FACE_MIN = 0.72;
/** Soft cap — never slam the orb/face to 1.0 from a single keyword. */
const FACE_CAP = 0.95;
/** Include mild lexicon hits so soft mood still reaches the face. */
const INCLUDE_FLOOR = 0.12;
/** Dominant mood must clear this to bias calm idle (happy rail). */
const IDLE_MOOD_MIN = 0.68;

export interface ContentMotionInput {
  /** Latest user line (preferred for intent). */
  userText?: string;
  /** Assistant reply (also scanned for moves / idle cues). */
  assistantText?: string;
  thinking?: boolean;
  openGreet?: boolean;
  sessionFarewell?: boolean;
  /** Honor idlePickFor + enabled rails for calm paths. */
  characterId?: string | null;
  /**
   * Active background id. Omit to read the live pref; the under-sea idle
   * (owner rail 12) is gated on this and nothing else.
   */
  backgroundId?: string | null;
}

export interface ContentMotionPlan {
  /** One-shot body performance, if any. */
  move?: MoveKind;
  /** Idle / ambient clip for CompanionCanvas. */
  idleClip: string | null;
  /**
   * Face / orb mood from lexicon + felt-mood on chat text (content path).
   * Never taken from LLM [emotion:{…}] tags.
   */
  moodHints?: Record<string, number>;
  /** True when this plan is the calm passive loop (not a performance). */
  passive: boolean;
}

/** Short emotion beats — OK from assistant reply; never sticky shows. */
const EMOTION_MOVES: ReadonlySet<MoveKind> = new Set([
  'cheer',
  'clap',
  'idea',
  'goodbye',
  'blush',
]);

function mergeHints(
  a?: Record<string, number>,
  b?: Record<string, number>,
): Record<string, number> | undefined {
  if (!a && !b) return undefined;
  return { ...(a ?? {}), ...(b ?? {}) };
}

/**
 * Lexicon mood from spoken words (emotion-core). Strong keyword hits get a
 * higher face floor so joy/sadness reads clearly on VRM; still capped so one
 * word cannot slam full angry/joy.
 */
export function moodHintsFromText(text: string): Record<string, number> | undefined {
  const t = text.trim();
  if (!t) return undefined;
  const lex = analyzeText(t) as Record<string, number>;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(lex)) {
    if (typeof v !== 'number' || v <= INCLUDE_FLOOR) continue;
    const boosted = v >= STRONG_LEX_FLOOR ? Math.max(STRONG_FACE_MIN, v) : v;
    out[k] = Math.min(FACE_CAP, boosted);
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * Map strong content mood hints → idle family mood id (happy rail only for joy).
 * Used when felt-mood is absent and the turn is not calm weather/news talk.
 */
export function dominantContentMood(
  hints?: Record<string, number>,
  minStrength = IDLE_MOOD_MIN,
): string | undefined {
  if (!hints) return undefined;
  let best: { key: string; v: number } | null = null;
  for (const [key, v] of Object.entries(hints)) {
    if (typeof v !== 'number' || v < minStrength) continue;
    if (!best || v > best.v) best = { key, v };
  }
  if (!best) return undefined;
  const k = best.key.toLowerCase();
  if (
    k.includes('joy')
    || k.includes('excit')
    || k.includes('pride')
    || k.includes('love')
    || k.includes('relief')
  ) {
    return 'joy';
  }
  return undefined;
}

/**
 * Body move from chat content:
 * - Activity (dance/sing/piano/…) only from the USER (avoids sticky dance
 *   when she merely mentions dancing after weather / fun facts).
 * - Emotion beats (cheer/clap/goodbye/…) also from the ASSISTANT reply.
 */
export function detectContentMove(userText: string, assistantText: string): MoveKind | undefined {
  const userMove = detectMove(userText);
  if (userMove && !EMOTION_MOVES.has(userMove)) return userMove;
  const assistMove = detectMove(assistantText);
  if (assistMove && EMOTION_MOVES.has(assistMove)) return assistMove;
  return userMove;
}

function perfStyleHint(text: string, fallback: string): string {
  const id = detectMusicStyle(text);
  if (!id || id === 'default') return fallback;
  return STYLE_CLIP_HINTS[id]?.[0] ?? fallback;
}

function firstPlayable(ids: readonly string[]): string | null {
  for (const id of ids) {
    if (idleClipById(id)) return id;
  }
  return null;
}

/**
 * Prefer performance-motion plant-feet shortlist for dance / sing / music.
 * Falls back to null so chat-auto-idle can pick its catalog pose.
 */
export function preferredPerfIdleForContent(
  kind: 'song' | 'dance',
  text: string,
  characterId?: string | null,
): string | null {
  const fallback = kind === 'song' ? 'soft ballad' : 'cheerful pop';
  const style = perfStyleHint(text, fallback);
  const profile = resolvePerfMotion(
    {
      id: `content-${kind}`,
      kind,
      style,
    },
    kind === 'dance'
      ? { ownerDanceClips: ownerDanceBodyPrefs(characterId) }
      : { ownerSingClips: ownerSingBodyPrefs(characterId) },
  );
  return firstPlayable(profile.preferredClipIds);
}

/**
 * Resolve the full body plan for a chat turn from text alone.
 * Priority: farewell / thinking / open greet → explicit move → idle bucket.
 */
export function resolveContentMotion(input: ContentMotionInput): ContentMotionPlan {
  const user = (input.userText ?? '').trim();
  const assistant = (input.assistantText ?? '').trim();
  const moodCorpus = `${user} ${assistant}`.trim();

  // Face mood: felt-mood on user, then lexicon — assistant weights win ties so
  // reply mood reads on the face (content path only; never LLM emotion tags).
  const felt = feltMood(user);
  const feltHints = felt ? moodToHints(felt.mood, felt.intensity) : undefined;
  const userLex = moodHintsFromText(user);
  const assistLex = moodHintsFromText(assistant);
  const moodHints = mergeHints(feltHints, mergeHints(userLex, assistLex));

  const characterId = input.characterId;
  // The under-sea role is gated on the ACTIVE background; read the live pref
  // once per turn when the caller did not inject one.
  let backgroundId = input.backgroundId;
  if (backgroundId === undefined) {
    try {
      backgroundId = loadPrefs().background;
    } catch {
      backgroundId = null;
    }
  }

  if (input.sessionFarewell) {
    const idleClip = resolveChatAutoIdle({
      assistantText: assistant || user,
      userText: user,
      sessionFarewell: true,
      characterId,
    });
    return { move: 'goodbye', idleClip, moodHints, passive: false };
  }
  if (input.thinking) {
    const idleClip = resolveChatAutoIdle({ assistantText: '', thinking: true, characterId });
    return { idleClip, moodHints, passive: false };
  }
  if (input.openGreet) {
    const idleClip = resolveChatAutoIdle({
      assistantText: assistant,
      openGreet: true,
      characterId,
    });
    return { idleClip, moodHints, passive: true };
  }

  const ask = resolveMusicAsk(user);
  const listenOnlyMusic = ask.matched && musicAskListenOnly(ask.kind, ask);
  const move = listenOnlyMusic
    ? detectContentMove(user, '')
    : detectContentMove(user, assistant);
  const corpus = (listenOnlyMusic ? user : moodCorpus) || 'idle';

  // Strong joy from content can nudge calm idle toward happy rail — but never
  // during weather/news/story calm talk (keeps those pools stable).
  const calmTalk = isCalmTalkContent(user) || isCalmTalkContent(assistant);
  const idleMood =
    felt?.mood
    ?? (calmTalk || listenOnlyMusic ? undefined : dominantContentMood(moodHints));

  let idleClip = resolveChatAutoIdle({
    assistantText: listenOnlyMusic ? '' : assistant,
    userText: user,
    emotionHints: moodHints,
    characterId,
    mood: idleMood,
    backgroundId,
  });

  if (!listenOnlyMusic && move === 'dance') {
    idleClip = preferredPerfIdleForContent('dance', corpus, characterId) ?? idleClip;
  } else if (!listenOnlyMusic && move === 'sing') {
    idleClip = preferredPerfIdleForContent('song', corpus, characterId) ?? idleClip;
  }

  return {
    move,
    idleClip,
    moodHints,
    passive: !move && !!idleClip && isPassiveIdleClip(idleClip),
  };
}
