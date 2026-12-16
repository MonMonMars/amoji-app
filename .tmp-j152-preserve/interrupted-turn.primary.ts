'use client';
/**
 * THE ONE INTERRUPTED THING (J-150, owner 2026-12-14).
 *
 * 「add a functions while chating, when the LLM the character is talking, if the
 *  user suddenly interrube … I think we should stop and answer for the new
 *  question, but we should keep in storage that allow the user to say continue
 *  the previous stopped talk, or stopped song or music, continue the music in
 *  the stopped point, continue the chat at the stopped point.」
 *
 * Why this file exists
 * --------------------
 * The STOP half of barge-in already shipped: `lib/mic-interruption.ts` is the
 * policy table, `pauseSpeechForOverlay()` holds the unplayed sentences, and
 * `stopSpeakingForInterrupt()` cuts her. What never existed is a *record* of
 * what was cut, so 「繼續」 had nothing to resume. The tempting shape — a
 * `wasInterruptedRef` boolean per caller — is what Bible rule 16 forbids: two
 * refs that disagree is how the barge-in row went wrong in J-079.
 *
 * So there is exactly ONE record, one store, one expiry rule:
 *
 *   kind      'answer' (a spoken reply that was cut) | 'music' (a song/bed)
 *   identity  the remaining text + sentence index, or the clip id + offset
 *   scope     one character + one language, this session only
 *   life      valid for 10 minutes and at most 2 later user turns; consumed
 *             by the first resume; replaced by a newer interruption
 *
 * WHAT RESUME HONESTLY MEANS
 * --------------------------
 * Speech: TTS is re-synthesised per sentence, so a resume is "start at the next
 * sentence that had not been heard", never a splice inside the cut sentence.
 * The sentence that was audible when the cut landed is dropped (it was partly
 * heard; repeating it would say it twice) and the next unspoken one is spoken.
 * That is the clause-boundary rule stated in `lib/speech-sentences.ts`.
 *
 * Music: a real `currentTime` offset on the persistent element, so the song
 * continues at the second it stopped — not a re-fetch from 0.
 *
 * INVALIDATION (the rule, stated once)
 * -----------------------------------
 * A resumed answer must never be a ghost from ten messages ago:
 *
 *   • 10 minutes since the interruption          → drop
 *   • more than `RESUME_MAX_INTERVENING_TURNS` later user turns → drop
 *   • a different character or language          → drop
 *   • a newer interruption                       → the newer one wins (one record)
 *   • after it has been resumed                  → consumed, a second 「繼續」 does nothing
 *
 * A record is NEVER auto-played. It only ever resumes because he asked
 * (「繼續」 / the chip), which is why surviving one follow-up question is safe:
 * nothing is spoken into the room uninvited.
 */

export type InterruptedKind = 'answer' | 'music';

/** What he is asking to continue, from his own words. */
export type ResumeIntent = 'answer' | 'music' | 'any';

export interface InterruptedTurn {
  kind: InterruptedKind;
  /** Wall clock at the cut; the expiry rule reads this. */
  at: number;
  /** The character and language that were speaking — a resume must match. */
  characterId: string;
  lang: string;

  /* ---- kind 'answer' ---- */
  /** The reply that was cut, as it was queued (the bubble's own text). */
  fullText?: string;
  /** What had NOT been heard yet, from the next sentence boundary. */
  remaining?: string;
  /** 1-based index of the sentence that was playing when the cut landed. */
  interruptedAt?: number | null;
  /** Sentence count of that reply. */
  sentences?: number;

  /* ---- kind 'music' ---- */
  /** Catalogue id (`dance-…`, `bed-…`, `stream:…`) — the exact track. */
  clipId?: string;
  /** The track's audible position in seconds when it stopped. */
  offsetSec?: number;
  /** Title for the chip / trace (never invented — from the clip itself). */
  clipTitle?: string;
}

export interface InterruptedStore {
  record: InterruptedTurn;
  /** User turns since the interruption (the interruption's own turn counts 0). */
  intervening: number;
  /**
   * The next user turn is the one that INTERRUPTED her (the transcript that was
   * being decoded when the cut landed). It must not count as an intervening
   * turn, or the owner's own scenario — cut, ask the new question, then
   * 「繼續」 — would spend one of the two before he ever asked to continue.
   */
  ownTurnPending?: boolean;
}

const KEY = 'amoji.interruptedTurn.v1';

/** How long a cut answer / song stays resumable. */
export const RESUME_TTL_MS = 10 * 60 * 1000;

/**
 * Later user turns allowed before the record is dropped. One follow-up question
 * is the owner's own scenario (interrupt → ask something → 「繼續」), so 2.
 */
export const RESUME_MAX_INTERVENING_TURNS = 2;

/* ------------------------------------------------------------------ *
 * Storage: sessionStorage so a refresh does not lose it, memory always
 * ------------------------------------------------------------------ */

let memory: InterruptedStore | null = null;

function canStore(): boolean {
  return typeof sessionStorage !== 'undefined';
}

function readStore(): InterruptedStore | null {
  if (!canStore()) return memory;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return memory;
    const parsed = JSON.parse(raw) as InterruptedStore;
    if (!parsed?.record || typeof parsed.record.at !== 'number') return memory;
    memory = parsed;
    return parsed;
  } catch {
    return memory;
  }
}

function writeStore(next: InterruptedStore | null): void {
  memory = next;
  if (!canStore()) return;
  try {
    if (next) sessionStorage.setItem(KEY, JSON.stringify(next));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* private mode: the in-memory copy still works for this session */
  }
}

/**
 * Remember one interruption. The NEWER record wins — stacking a queue of
 * half-said answers behind a pile of flags is exactly what rule 16 forbids.
 */
export function rememberInterruptedTurn(record: Omit<InterruptedTurn, 'at'> & { at?: number }): InterruptedTurn {
  const full: InterruptedTurn = { ...record, at: record.at ?? Date.now() };
  writeStore({ record: full, intervening: 0, ownTurnPending: true });
  return full;
}

/**
 * The record, if it is still the previous thing. Expired/stale records are
 * dropped here (and only here), so every caller sees the same verdict.
 */
export function peekInterruptedTurn(now = Date.now()): InterruptedTurn | null {
  const store = readStore();
  if (!store) return null;
  const { record, intervening } = store;
  if (now - record.at > RESUME_TTL_MS || intervening > RESUME_MAX_INTERVENING_TURNS) {
    writeStore(null);
    return null;
  }
  return record;
}

/** Same as `peek`, but the record must still belong to this room. */
export function peekInterruptedTurnFor(
  characterId: string,
  lang: string,
  now = Date.now(),
): InterruptedTurn | null {
  const record = peekInterruptedTurn(now);
  if (!record) return null;
  if (record.characterId !== characterId || record.lang !== lang) return null;
  return record;
}

/**
 * Take the record out of storage — the single-use rule. Returns null when it
 * was already consumed or went stale, so a second 「繼續」 cannot replay it.
 */
export function consumeInterruptedTurn(characterId: string, lang: string, now = Date.now()): InterruptedTurn | null {
  const record = peekInterruptedTurnFor(characterId, lang, now);
  if (!record) return null;
  writeStore(null);
  return record;
}

export function clearInterruptedTurn(): void {
  writeStore(null);
}

/**
 * One more user turn has happened. Returns the record if it survives — the
 * caller uses that to decide whether the chip stays on screen.
 */
export function noteTurnSinceInterruption(now = Date.now()): InterruptedTurn | null {
  const store = readStore();
  if (!store) return null;
  // The very first turn is the interruption's own question — free.
  if (store.ownTurnPending) {
    writeStore({ record: store.record, intervening: store.intervening, ownTurnPending: false });
  } else {
    writeStore({ ...store, intervening: store.intervening + 1, ownTurnPending: false });
  }
  return peekInterruptedTurn(now);
}

/** Diagnostics only (tests + the mic trace). */
export function interruptedTurnSnapshot(now = Date.now()): InterruptedStore | null {
  const store = readStore();
  if (!store) return null;
  if (now - store.record.at > RESUME_TTL_MS) return null;
  return {
    record: { ...store.record },
    intervening: store.intervening,
    ownTurnPending: store.ownTurnPending,
  };
}

/* ------------------------------------------------------------------ *
 * INTENT — the owner's words in all four languages
 * ------------------------------------------------------------------ */

/**
 * Normalise before matching: lower-case, strip punctuation/whitespace, and
 * collapse a trailing politeness particle (「繼續啦」 / 「continue please」).
 */
function norm(text: string): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/[\s\u3000]+/g, '')
    .replace(/[.!?,;:!?…、，。；：'"「」『』()（）\-—_~～*]/g, '')
    .trim();
}

/** Forms that mean "continue" for ANY interrupted thing. */
const ANY_FORMS = [
  // Cantonese
  '繼續', '繼續啦', '繼續呀', '繼續落去', '繼續下', '接住落', '接住', '講返落去', '講落去', '唱返落去',
  // Mandarin
  '继续', '继续吧', '接着来', '接着', '继续下去', '接着说下去', '说下去', '讲下去',
  // English
  'continue', 'continueplease', 'carryon', 'goon', 'keepgoing', 'resume', 'pleascontinue',
  // Japanese
  '続けて', 'つづけて', '続き', '続きを', 'このまま続けて', 'そのまま続けて',
];

/** Forms that name the SPOKEN answer. */
const ANSWER_FORMS = [
  '繼續講', '繼續說', '繼續講落去', '繼續講返', '接住講', '講返落去', '講返',
  '继续讲', '继续说', '接着说',
  'continuetalking', 'continuethetalk', 'continuethespeaking', 'keeptalking',
  '続きを話して', '話し続けて', '続きを言って',
];

/** Forms that name the SONG / MUSIC. */
const MUSIC_FORMS = [
  '繼續播', '繼續播放', '繼續唱', '唱返落去', '播返落去', '繼續聽', '播返',
  '继续播', '继续播放', '继续唱', '接着放',
  'continuethesong', 'continuethemusic', 'playsomesmoresongs', 'keepplaying', 'playagainfromhere',
  '続きを歌って', '歌い続けて', '続きを流して', '曲の続き',
];

/** A short polite/filler lead-in is still the same request: 「好呀，繼續講」. */
const LEAD_IN = /^(?:好呀|好啊|好的|好|嗯|唔該|please|ok|okay|yeah|yes|係|係呀)+/i;

const MAX_RESUME_CHARS = 24;

function matches(list: readonly string[], text: string): boolean {
  const body = norm(text).replace(LEAD_IN, '');
  return list.some((form) => form === body);
}

/**
 * What is he asking to continue? `null` = this is an ordinary turn.
 *
 * Order matters for the bare forms (「繼續」 / `continue`): they are `any`,
 * so the stored record decides. A form that names the medium is honoured for
 * that medium only — 「繼續播」 must not replay a spoken answer.
 */
export function resumeIntentFor(utterance: string): ResumeIntent | null {
  const raw = (utterance ?? '').trim();
  if (!raw) return null;
  if (raw.length > MAX_RESUME_CHARS) return null;
  if (matches(MUSIC_FORMS, raw)) return 'music';
  if (matches(ANSWER_FORMS, raw)) return 'answer';
  if (matches(ANY_FORMS, raw)) return 'any';
  return null;
}

/** Does this record satisfy that intent? */
export function recordMatchesIntent(record: InterruptedTurn | null, intent: ResumeIntent | null): boolean {
  if (!record || !intent) return false;
  if (intent === 'any') return true;
  return record.kind === intent;
}

/* ------------------------------------------------------------------ *
 * Chip label (kept here so the model and the words cannot disagree)
 * ------------------------------------------------------------------ */

export function resumeChipLabel(kind: InterruptedKind, lang: string): string {
  if (kind === 'music') {
    if (lang === 'yue') return '繼續播';
    if (lang === 'zh') return '继续播放';
    if (lang === 'ja') return '続きを再生';
    return 'Continue music';
  }
  if (lang === 'yue') return '繼續講';
  if (lang === 'zh') return '继续讲';
  if (lang === 'ja') return '続きを話す';
  return 'Continue';
}

/** Accessible name: says WHAT it continues, never a bare number or glyph. */
export function resumeChipAria(kind: InterruptedKind, lang: string, title?: string): string {
  const named = title?.trim();
  if (kind === 'music') {
    const what = named || (lang === 'yue' ? '首歌' : lang === 'zh' ? '这首歌' : lang === 'ja' ? '曲' : 'the song');
    if (lang === 'yue') return `由停低嘅位置繼續播${what}`;
    if (lang === 'zh') return `从停止的位置继续播放${what}`;
    if (lang === 'ja') return `${what}を止めた位置から続けて再生`;
    return `Continue ${what} from where it stopped`;
  }
  if (lang === 'yue') return '繼續頭先未講完嘅說話';
  if (lang === 'zh') return '继续刚才没说完的话';
  if (lang === 'ja') return 'さっき言い終わらなかった続きを話す';
  return 'Continue the reply that was interrupted';
}
