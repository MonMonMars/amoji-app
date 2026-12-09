'use client';
/**
 * WHEN HIS VOICE MAY INTERRUPT HERS — one policy table, selected by content.
 *
 * WHY THIS FILE EXISTS (owner, 2026-12-09)
 * ----------------------------------------
 * 「The character stop talking when [the user] talk. And the character either
 *  resume and continue the same conversation or answer the user new questions.
 *  … For the singing or music playing. The music and song should never stop and
 *  keep going whatever the user talk, it stop only when user say the word stop.
 *  For the news and story telling, the conversation keep going and end the story
 *  and news first. And answer the new question later. Unless the user say stop.」
 *
 * So barge-in is NOT one behaviour. It is a decision table over
 *
 *      (what she is playing) × (whether he said a stop word) × (what he said)
 *
 * and it is pure here for the same reason `mic-state.ts` and `idle-cadence.ts`
 * are pure: a phone cannot be put in a unit test, and this table decides whether
 * the owner's music stops mid-song.
 *
 * THE TABLE
 * ---------
 *   conversation + speech        → interrupt (then resume or switch, below)
 *   conversation + stop word     → stop, do not resume
 *   music / song / bed + speech  → ignore; the music keeps playing
 *   music / song / bed + stop    → stop the audio
 *   news / story + speech        → ignore for now; QUEUE his utterance
 *   news / story + stop word     → stop, abandon the rest, answer
 *
 * WHAT "RESUME" MEANS (stated honestly)
 * -------------------------------------
 * TTS plays in segments, so a resume is "continue at the next unplayed
 * segment", never a splice mid-word. The caller records the segment index at
 * the interruption; if the cut segment was partially spoken, replaying it from
 * its start is the honest fallback.
 */

/**
 * What she is playing RIGHT NOW. The caller derives it from live playback —
 * never from configuration that merely exists (`playingClassOf` below is the
 * one selector, so a second hand-written chain cannot disagree with the table).
 */
export type PlayingClass =
  /** A normal chat reply — the only class that may be interrupted freely. */
  | 'conversation'
  /** Song / singing / music / background bed. */
  | 'music'
  /** A news read. */
  | 'news'
  /** A story session. */
  | 'story';

export type InterruptAction =
  /** Stop her now, then resume the same conversation (his line was a backchannel). */
  | 'interrupt-resume'
  /** Stop her now and abandon the rest: he asked something new. */
  | 'interrupt-switch'
  /** Stop her now and do not resume (an explicit stop word). */
  | 'stop'
  /** Let her keep going. For news/story his line is QUEUED. */
  | 'queue'
  /** Let her keep going, and keep the music playing — he did not say stop. */
  | 'ignore';

export interface InterruptDecision {
  action: InterruptAction;
  /** A short, stable reason for the trace/diagnostics. */
  reason: string;
  /** Does the audio she is playing have to stop at this moment? */
  stopsAudio: boolean;
  /** Is she allowed to continue from where she was cut? */
  mayResume: boolean;
  /** Should his utterance be kept for later? */
  queues: boolean;
}

/* ------------------------------------------------------------------ *
 * Stop words — ONE collection, near the language tables
 * ------------------------------------------------------------------ */

/**
 * The whole-utterance stop forms, per language. Matched case-insensitively
 * after normalisation (see `isStopWord`). Deliberately short: a stop is only a
 * stop when it is essentially the entire utterance.
 */
export const STOP_WORDS: Readonly<Record<'en' | 'yue' | 'zh', readonly string[]>> = {
  en: [
    'stop', 'stop it', 'stop please', 'please stop', 'stop now', 'stop talking',
    'stop the music', 'stop the song', 'stop the story', 'stop the news',
    'shut up', 'be quiet', 'enough', 'cut it out',
  ],
  yue: [
    '停', '停低', '停止', '唔好講', '唔好再講', '收聲', '收聲啦', '停啦', '停一停',
    '唔好唱', '唔好播', '停首歌', '停咗佢', '夠喇', '得喇', '靜啲',
  ],
  zh: ['停', '停下', '停止', '别说了', '不要说了', '闭嘴', '安静', '停一下', '别唱了', '停歌'],
};

/** Every stop form, any language — the flat list used by the predicate. */
const ALL_STOP_FORMS: readonly string[] = [...STOP_WORDS.en, ...STOP_WORDS.yue, ...STOP_WORDS.zh];

/** How long an utterance may be and still be a whole-utterance stop. */
export const STOP_WORD_MAX_CHARS = 24;

/** Normalise: lower-case, strip punctuation/space, collapse repeats of 「啦」 etc. */
function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\u3000]+/g, '')
    .replace(/[.!?,;:!?…、，。；：'"「」『』()（）\-—_~～*]+/g, '')
    .replace(/([啊呀啦呀囉喎嘅嘞]){2,}/g, '$1');
}

/**
 * True only for an essentially whole-utterance stop. A stop word buried in a
 * longer sentence NEVER stops the music — 「唔停」 and 「stop 唔好呀」 are
 * near-misses by design, and a full sentence containing 「停」 is not a stop.
 */
export function isStopWord(utterance: string, lang?: 'en' | 'yue' | 'zh'): boolean {
  const raw = (utterance ?? '').trim();
  if (!raw) return false;
  if (raw.length > STOP_WORD_MAX_CHARS) return false;
  const text = normalise(raw);
  if (!text) return false;
  const forms = lang ? STOP_WORDS[lang] : ALL_STOP_FORMS;
  for (const form of forms) {
    const key = normalise(form);
    if (!key) continue;
    if (text === key) return true;
    // A trailing politeness particle is still the whole utterance: 「停啦」.
    if (text === `${key}啦` || text === `${key}呀` || text === `${key}啊`) return true;
  }
  return false;
}

/* ------------------------------------------------------------------ *
 * Backchannel vs new question
 * ------------------------------------------------------------------ */

/** Short acknowledgements that mean "I heard you, go on". */
export const BACKCHANNELS: readonly string[] = [
  '嗯', '嗯嗯', '係', '係呀', '是啊', '對', '對呀', '哦', '喔', '啊', '呀', '好', '好呀',
  'ok', 'okay', 'k', 'mm', 'mmm', 'mhm', 'yeah', 'yep', 'yes', 'right', 'sure', 'huh', 'oh', 'ah',
  '哈哈', '嘻嘻', '笑', '嗯哼',
];

/** Question markers — a question is NEVER a backchannel, however short. */
const QUESTION_MARKERS = /[?？]|what|why|how|when|where|who|which|can you|could you|do you|did you|is it|are you|點|咩|乜|邊|幾時|幾多|係咪|好唔好|得唔得|why|咩事/i;

/** Longest utterance that can still be a backchannel (after normalisation). */
export const BACKCHANNEL_MAX_CHARS = 10;

/**
 * Is his line an acknowledgement / echo of her last words, i.e. "continue"?
 * A question, a new topic, or anything longer is NOT — it is a switch.
 */
export function isBackchannel(utterance: string, lastCompanionLine?: string | null): boolean {
  const raw = (utterance ?? '').trim();
  if (!raw) return false;
  const text = normalise(raw);
  if (!text) return false;
  // A question is always a new intent, even when it is two characters long.
  if (QUESTION_MARKERS.test(raw)) return false;
  if (BACKCHANNELS.some((form) => normalise(form) === text)) return true;
  // Short and a repetition of what she just said = he is echoing, not asking.
  if (text.length <= BACKCHANNEL_MAX_CHARS && lastCompanionLine) {
    const said = normalise(lastCompanionLine);
    if (said && (said.includes(text) || text.includes(said.slice(0, Math.min(6, said.length))))) {
      return true;
    }
  }
  return false;
}

/* ------------------------------------------------------------------ *
 * The table
 * ------------------------------------------------------------------ */

export interface InterruptInput {
  /** What she is playing. Derived by the caller from real room state. */
  playing: PlayingClass;
  /** His transcribed utterance. Empty before the transcript arrives. */
  utterance: string;
  /** Her last spoken line, for the echo/backchannel test. */
  lastCompanionLine?: string | null;
  /** Language for the stop-word table (all three are checked when omitted). */
  lang?: 'en' | 'yue' | 'zh';
}

/**
 * The one decision. `stopWord` short-circuits everything: he asked her to stop,
 * so she stops — the only way a song or a story may be cut by voice.
 */
export function decideInterruption(input: InterruptInput): InterruptDecision {
  const stop = isStopWord(input.utterance, input.lang);
  const base = { queues: false, mayResume: false, stopsAudio: false };

  if (input.playing === 'music') {
    return stop
      ? { ...base, action: 'stop', reason: 'music-stop-word', stopsAudio: true }
      : { ...base, action: 'ignore', reason: 'music-never-interrupted' };
  }

  if (input.playing === 'news' || input.playing === 'story') {
    return stop
      ? { ...base, action: 'stop', reason: `${input.playing}-stop-word`, stopsAudio: true }
      : { ...base, action: 'queue', reason: `${input.playing}-runs-to-end`, queues: true };
  }

  // conversation
  if (stop) return { ...base, action: 'stop', reason: 'conversation-stop-word', stopsAudio: true };
  if (isBackchannel(input.utterance, input.lastCompanionLine)) {
    return { ...base, action: 'interrupt-resume', reason: 'conversation-backchannel', stopsAudio: true, mayResume: true };
  }
  return { ...base, action: 'interrupt-switch', reason: 'conversation-new-request', stopsAudio: true };
}

/* ------------------------------------------------------------------ *
 * One pending answer, latest wins
 * ------------------------------------------------------------------ */

export interface PendingAnswer {
  text: string;
  at: number;
  /** Which class was playing when it was queued (diagnostics only). */
  playing: PlayingClass;
}

/**
 * Keep ONE pending answer. If he speaks again while a news read or story is
 * still running, the newest question replaces the older one — stacking a pile
 * of answers he has already moved past is worse than answering the last.
 */
export function coalesceQueued(
  previous: PendingAnswer | null,
  next: PendingAnswer,
): PendingAnswer {
  if (!previous) return next;
  if (previous.text.trim() === next.text.trim()) return previous;
  return next;
}

/* ------------------------------------------------------------------ *
 * Where the content class comes from
 * ------------------------------------------------------------------ */

/**
 * WHICH ROW IS SHE IN — from what is being SPOKEN, not from what is loaded.
 *
 * The bug this replaces (J-079, recorded as a limit of J-078): the selector
 * asked `loadStorySession()`, which reports that a story is LOADED. Once a
 * story had been opened, every later ordinary chat reply in that session was
 * also classified `story`, so his backchannel/new question was QUEUED behind a
 * reply instead of resuming or switching it — exactly what owner rule 29
 * forbids:
 *
 *   「The character either resume and continue the same conversation or answer
 *    the user new questions. It based on what the user talking during character
 *    talking.」
 *
 * Rule 31 only lets queueing happen while news or a story is actually being
 * told. So the row is chosen from the live TTS state the room already owns:
 *
 *   music         ← a song / bed / clip is audible (`musicPlaying`, `isLibraryClipAudible`)
 *   story         ← a story session is loaded AND her TTS currently owns the speaker
 *   news          ← the long live-facts read she owns is still in the queue
 *   conversation  ← everything else (the default, and the safe one)
 *
 * `newsReadLive` must come from the live speech queue (`speechStillQueued` on
 * the read's own text), never from a wall-clock window: a window estimated
 * from characters can close while the read is still playing (his question then
 * cuts the read) and stay open after it ended (his line is mis-queued).
 *
 * Loading a story while she is SILENT is therefore `conversation` — that is
 * the whole point. While she is genuinely speaking in story mode it stays
 * `story`; the audible line's provenance is not exposed by the speech engine,
 * so "loaded story + her speech owns the speaker" is the honest test available.
 */
export interface PlayingFacts {
  /** A song, a bed or a library clip is producing sound right now. */
  musicAudible: boolean;
  /** A story session is loaded — a fact about intent, not about sound. */
  storyLoaded: boolean;
  /**
   * Her TTS still owns the speaker: audible at this instant (`isSpeaking()`)
   * or holding the queue for its next sentence (`speechPending()`). This is the
   * SAME predicate the always-on engine uses to decide she is speaking, so the
   * table and the barge-in gate cannot disagree about who has the floor.
   */
  speechOwned: boolean;
  /**
   * The long live-facts read she last spoke is STILL IN THE SPEECH QUEUE.
   * Proven by `speechStillQueued(readLine)`, not by an estimate.
   */
  newsReadLive: boolean;
}

export function playingClassOf(facts: PlayingFacts): PlayingClass {
  if (facts.musicAudible) return 'music';
  // A loaded-but-silent story is conversation: he may be answered now.
  if (facts.storyLoaded && facts.speechOwned) return 'story';
  if (facts.newsReadLive && facts.speechOwned) return 'news';
  return 'conversation';
}

/* ------------------------------------------------------------------ *
 * News shape (the read window helper stays, the classifier does not use it)
 * ------------------------------------------------------------------ */

/**
 * Is this spoken line a NEWS READ rather than a chat reply? The room marks live
 * tells with its own regex; a read is the long form of one. A one-line weather
 * remark stays `conversation` so he can still answer it.
 */
export const NEWS_READ_MIN_CHARS = 90;

export function isNewsReadLine(text: string, liveFacts: boolean): boolean {
  return liveFacts && text.trim().length >= NEWS_READ_MIN_CHARS;
}

/**
 * Rough spoken length of a read. It is an ESTIMATE and is NO LONGER used to
 * classify `news`: a window computed from characters closes early on a slow
 * read (cutting it) and stays open after a fast one (mis-queueing his line).
 * Kept because it is still the honest way to bound a read when only the text
 * is known (diagnostics, tests).
 */
export function estimateReadMs(text: string): number {
  const chars = text.trim().length;
  // ~4.5 Cantonese/English characters per second on the chat voice.
  return Math.min(180_000, Math.max(4_000, Math.round((chars / 4.5) * 1000)));
}
