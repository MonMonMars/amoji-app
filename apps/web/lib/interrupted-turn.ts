/**
 * THE THING HE CUT — one record, one place to tune the rewind.
 *
 * Owner (2026-12-14, verbatim):
 *   「add a functions while chating … if the user suddenly interrube … we should
 *    stop and answer for the new question, but we should keep in storage that
 *    allow the user to say continue the previous stopped talk, or stopped song
 *    or music, continue the music in the stopped point, continue the chat at
 *    the stopped point.」
 *
 * Owner (2026-12-14, second half, verbatim):
 *   「we can resume a little bit earlier of the stopped point」
 *
 * So a resume is never "from exactly where the audio died": that drops him into
 * the middle of a thought. Every resume backs up first —
 *
 *   · a SPOKEN ANSWER backs up one sentence/clause boundary, and when the cut
 *     landed mid-clause it replays that clause from its own start, so he always
 *     hears the lead-in instead of a fragment that begins mid-thought;
 *   · a SONG rewinds a couple of seconds, enough to re-establish the musical
 *     phrase without sounding like a restart.
 *
 * WHY ONE MODULE (Bible rule 16): the resume half was drifting into
 * `wasInterruptedRef` booleans in the component. The interrupted thing is one
 * record with one lifecycle — recorded at the cut, superseded by a new
 * question, consumed once by a resume, expired by age — and it lives here.
 *
 * WHAT IS DELIBERATELY NOT HERE: nothing in this file speaks, plays or reads a
 * component. `recordInterruptedAnswer()` / `recordInterruptedSong()` describe
 * what happened; `ChatPanel` performs it (`speak()` the remainder,
 * `resumeLibraryBedAt()` the bed). That is what makes the rewind testable
 * without a phone or a DOM.
 */
import type { Lang } from './prefs';
import { splitSpeechSentences } from './speech-sentences';

/* ------------------------------------------------------------------ *
 * THE NUMBERS — tunable on one line each, by his words
 * ------------------------------------------------------------------ */

/**
 * How many clause boundaries a resumed answer backs up.
 *
 * Owner's words (verbatim, 2026-12-14): 「we can resume a little bit earlier of
 * the stopped point」
 *
 * ONE, not two: a clause is the unit he hears and the unit the speech queue
 * already resumes on (`splitSpeechSentences`), so one boundary is exactly "the
 * clause before the one that was cut" — enough lead-in to re-establish the
 * thought, short enough that it does not replay a paragraph he just heard.
 * A cut that landed mid-clause replays that clause from its start instead (see
 * {@link rewindAnswerIndex}), which is always "one clause early" already.
 */
export const RESUME_REWIND_CLAUSES = 1;

/**
 * How many seconds a resumed song rewinds.
 *
 * Owner's words (verbatim, 2026-12-14): 「we can resume a little bit earlier of
 * the stopped point」
 *
 * TWO AND A HALF: long enough to re-enter the phrase before the bar he was on
 * (a verse/phrase in the shipped beds is ~4–8 s, so 2.5 s lands inside the
 * previous phrase rather than one whole phrase back), short enough that the
 * track never feels like it restarted, and well under a third of every clip in
 * the library (`PERFORMANCE_CLIPS` shortest demo is 8 s). It is also audible as
 * "slightly before" rather than as a jump, which is what he asked for.
 */
export const RESUME_REWIND_SECONDS = 2.5;

/**
 * How long an interrupted thing stays resumable. Ten minutes is one sitting:
 * long enough to interrupt, ask two other things and come back; short enough
 * that 「繼續」 tomorrow cannot resurrect yesterday's answer. (Also stored in
 * `sessionStorage`, so a closed tab ends it regardless.)
 */
export const INTERRUPTED_TURN_TTL_MS = 10 * 60_000;

const STORAGE_KEY = 'amoji.interruptedTurn.v1';

/* ------------------------------------------------------------------ *
 * The record
 * ------------------------------------------------------------------ */

/**
 * How many unrelated turns the record survives (see {@link noteUnrelatedTurn}).
 *
 * ONE, because that is exactly the flow he described: interrupt her → ask the
 * new question → 「繼續」 brings the old answer back. A second unrelated turn
 * means the conversation really has moved on, and resurrecting a reply from
 * three exchanges ago would be worse than losing it.
 */
export const INTERRUPTED_TURN_SURVIVES_TURNS = 1;

export interface InterruptedAnswerTurn {
  kind: 'answer';
  /** Wall clock when the cut landed. */
  at: number;
  /** Unrelated user turns since the cut (dropped past the survival budget). */
  unrelatedSince?: number;
  /** The whole reply that was being spoken (never a fragment of it). */
  text: string;
  /** Sentence count of `text` at the cut. */
  sentenceCount: number;
  /** 0-based index of the sentence that was playing (or next up). */
  cutIndex: number;
  /** True when that sentence's audio had already started (cut mid-clause). */
  cutMidClause: boolean;
  /** 0-based index the resume actually speaks from (rewound + clamped). */
  resumeIndex: number;
  characterId: string;
  lang: Lang;
}

export interface InterruptedSongTurn {
  kind: 'song';
  at: number;
  /** Unrelated user turns since the cut (dropped past the survival budget). */
  unrelatedSince?: number;
  clipId: string;
  /** 'song' or 'dance' bed — needed to re-resolve the same clip. */
  clipKind: 'song' | 'dance';
  style?: string;
  title?: string;
  listenFocus?: boolean;
  /** Playback position when the cut landed, in seconds. */
  offsetSec: number;
  /** Position the resume starts at (rewound + clamped), in seconds. */
  resumeSec: number;
  characterId: string;
  lang: Lang;
}

export type InterruptedTurn = InterruptedAnswerTurn | InterruptedSongTurn;

/* ------------------------------------------------------------------ *
 * The rewind arithmetic (pure, and the reason this file exists)
 * ------------------------------------------------------------------ */

/**
 * Where a resumed answer starts, 0-based.
 *
 *   cut mid-clause  → the START of that clause (he heard half of it; replaying
 *                     it whole is the lead-in, and it is never a fragment);
 *   cut at a clause start → back one clause ({@link RESUME_REWIND_CLAUSES}).
 *
 * Never before 0. A one-sentence reply therefore always resumes at its start —
 * which is correct: replaying the whole answer is the only honest lead-in.
 */
export function rewindAnswerIndex(
  cutIndex: number,
  sentenceCount: number,
  cutMidClause: boolean,
  rewind = RESUME_REWIND_CLAUSES,
): number {
  if (!Number.isFinite(cutIndex) || sentenceCount <= 0) return 0;
  const last = Math.max(0, sentenceCount - 1);
  const cut = Math.min(last, Math.max(0, Math.floor(cutIndex)));
  const back = cutMidClause ? 0 : Math.max(0, Math.floor(rewind));
  return Math.max(0, cut - back);
}

/**
 * Where a resumed song starts, in seconds.
 *
 * Never negative. The only way this lands on 0 is a track interrupted inside
 * its first {@link RESUME_REWIND_SECONDS} — where the top of the track IS the
 * start of the phrase, so playing from 0 is the correct lead-in rather than a
 * "restart"; a track cut at 12.0 s resumes at 9.5 s, never at 0.
 */
export function songResumeSec(offsetSec: number, rewind = RESUME_REWIND_SECONDS): number {
  if (!Number.isFinite(offsetSec) || offsetSec <= 0) return 0;
  const back = Number.isFinite(rewind) ? Math.max(0, rewind) : 0;
  return Math.max(0, offsetSec - back);
}

/* ------------------------------------------------------------------ *
 * Intent — his words, four languages
 * ------------------------------------------------------------------ */

/**
 * THE FOUR-LANGUAGE INTENT TABLES, split by TARGET.
 *
 * One table would blur a real difference: 「繼續」/"continue" resume *whatever*
 * was cut, while 「繼續講」/"continue the answer" and 「繼續播」/"resume the
 * music" NAME the target. An explicit target that the stored record cannot
 * satisfy is not consumed (`takeInterruptedTurn`), so he never loses his song
 * because he said the word for "answer".
 */
const BARE_RESUME_FORMS: readonly string[] = [
  // en
  'continue', 'continue please', 'carry on', 'go on', 'go ahead', 'keep going', 'resume',
  // yue
  '繼續', '繼續啦', '繼續喇',
  // zh
  '继续', '继续啦', '继续吧',
  // ja
  '続けて', '続きを', '続き', 'そのまま',
];

const ANSWER_RESUME_FORMS: readonly string[] = [
  // en
  'keep talking', 'continue talking', 'continue the answer', 'finish your answer',
  'finish what you were saying', 'where were you', 'what were you saying',
  // yue — 「講返落去」「接住講」 are the owner's own phrasings
  '繼續講', '繼續說', '講返落去', '接住講', '講落去', '講返頭先', '繼續頭先',
  // zh
  '继续讲', '继续说', '接着说', '接下去', '讲下去', '继续刚才的',
  // ja
  '続きを話して', '話の続き', '続きを聞かせて',
];

const SONG_RESUME_FORMS: readonly string[] = [
  // en
  'continue the music', 'continue the song', 'resume the music', 'resume the song',
  'play the song again', 'keep playing the music',
  // yue
  '繼續播', '繼續唱', '播返首歌', '唱返落去', '播返落去',
  // zh
  '继续播', '继续唱', '继续听', '接着放',
  // ja
  '続きを歌って', '歌の続き', '音楽の続き', '曲の続き',
];

/** Politeness / filler tails that do not change the intent. */
const POLITE_TAIL = /(啦|呀|啊|吧|吖|呢|please|pls|thanks|thankyou|唔該|唔该)$/u;

/**
 * Normalise for matching: lower-case, no spaces, no punctuation, no repeated
 * Cantonese sentence-final particles. Mirrors `normalise` in
 * `lib/mic-interruption.ts` on purpose — the two tables must agree about what
 * "the same short utterance" is, and a divergent copy is how a stop word and a
 * resume word start fighting.
 */
function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\u3000]+/g, '')
    .replace(/[.!?,;:!?…、，。；：'"「」『』()（）\-—_~～*]+/g, '')
    .replace(/([啊呀啦囉喎嘅嘞]){2,}/g, '$1')
    .replace(POLITE_TAIL, '');
}

/** Longest utterance that can still be a plain "continue" (after normalising). */
export const RESUME_MAX_CHARS = 18;

/**
 * What kind of resume he asked for, or null.
 *
 * A question that merely CONTAINS one of these words is not a resume: the
 * normalised utterance must EQUAL a form, and cannot be longer than
 * {@link RESUME_MAX_CHARS}. "can you continue explaining photosynthesis to me"
 * stays an ordinary question.
 */
export function resumeTargetOf(utterance: string): 'answer' | 'song' | 'any' | null {
  const raw = (utterance ?? '').trim();
  if (!raw) return null;
  const text = normalise(raw);
  if (!text || text.length > RESUME_MAX_CHARS) return null;

  const hit = (forms: readonly string[]): boolean =>
    forms.some((form) => {
      const key = normalise(form);
      return !!key && key === text;
    });

  if (hit(SONG_RESUME_FORMS)) return 'song';
  if (hit(ANSWER_RESUME_FORMS)) return 'answer';
  if (hit(BARE_RESUME_FORMS)) return 'any';
  return null;
}

/**
 * Label a UI would use for "continue" in his language.
 *
 * J-152 (owner 2026-12-15): there is NO continue chip/button — resume is
 * voice-only via {@link resumeTargetOf}. Kept as a pure helper for tests /
 * diagnostics that need the same four-language wording the speech forms use.
 */
export function resumeChipLabel(lang: Lang): string {
  if (lang === 'yue') return '繼續';
  if (lang === 'zh') return '继续';
  if (lang === 'ja') return '続ける';
  return 'Continue';
}

/* ------------------------------------------------------------------ *
 * Storage — in memory + sessionStorage, one record, consumed once
 * ------------------------------------------------------------------ */

let current: InterruptedTurn | null = null;

function alive(turn: InterruptedTurn | null, now = Date.now()): turn is InterruptedTurn {
  return !!turn && Number.isFinite(turn.at) && now - turn.at < INTERRUPTED_TURN_TTL_MS;
}

function readStored(): InterruptedTurn | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as InterruptedTurn;
    if (!parsed || (parsed.kind !== 'answer' && parsed.kind !== 'song')) return null;
    return parsed;
  } catch {
    return null;
  }
}

function write(turn: InterruptedTurn | null): void {
  current = turn;
  if (typeof window === 'undefined') return;
  try {
    if (turn) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(turn));
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode / quota — the in-memory copy is still the truth this tab */
  }
  // Test/diagnostics hook, same shape as `amoji:speech-resume`.
  try {
    window.dispatchEvent(new CustomEvent('amoji:interrupted-turn', { detail: { kind: turn?.kind ?? null } }));
  } catch {
    /* non-DOM test stubs */
  }
}

/** Record the answer he cut. Returns the stored turn (null when nothing was cut). */
export function recordInterruptedAnswer(input: {
  text: string;
  sentenceCount?: number;
  cutIndex: number;
  cutMidClause: boolean;
  characterId: string;
  lang: Lang;
  at?: number;
  /** A loading/waiting stall is not content — never offer it back. */
  filler?: boolean;
}): InterruptedAnswerTurn | null {
  const text = (input.text ?? '').trim();
  if (!text || input.filler) return null;
  const sentences = splitSpeechSentences(text);
  const sentenceCount = Math.max(1, input.sentenceCount ?? sentences.length);
  const turn: InterruptedAnswerTurn = {
    kind: 'answer',
    at: input.at ?? Date.now(),
    text,
    sentenceCount,
    cutIndex: Math.max(0, Math.min(sentenceCount - 1, Math.floor(input.cutIndex) || 0)),
    cutMidClause: !!input.cutMidClause,
    resumeIndex: 0,
    characterId: input.characterId,
    lang: input.lang,
  };
  turn.resumeIndex = rewindAnswerIndex(turn.cutIndex, sentenceCount, turn.cutMidClause);
  write(turn);
  return turn;
}

/** Record the song/bed he stopped. Returns the stored turn (null when idle). */
export function recordInterruptedSong(input: {
  clipId: string;
  offsetSec: number;
  clipKind?: 'song' | 'dance';
  style?: string;
  title?: string;
  listenFocus?: boolean;
  characterId: string;
  lang: Lang;
  at?: number;
}): InterruptedSongTurn | null {
  const clipId = (input.clipId ?? '').trim();
  if (!clipId) return null;
  const turn: InterruptedSongTurn = {
    kind: 'song',
    at: input.at ?? Date.now(),
    clipId,
    clipKind: input.clipKind === 'dance' ? 'dance' : 'song',
    style: input.style,
    title: input.title,
    listenFocus: input.listenFocus,
    offsetSec: Math.max(0, Number.isFinite(input.offsetSec) ? input.offsetSec : 0),
    resumeSec: 0,
    characterId: input.characterId,
    lang: input.lang,
  };
  turn.resumeSec = songResumeSec(turn.offsetSec);
  write(turn);
  return turn;
}

/**
 * The record still inside its TTL and survival budget (read — does not consume).
 */
export function loadInterruptedTurn(now = Date.now()): InterruptedTurn | null {
  const turn = current ?? readStored();
  const spent = !!turn && (turn.unrelatedSince ?? 0) > INTERRUPTED_TURN_SURVIVES_TURNS;
  if (!alive(turn, now) || spent) {
    if (current || readStored()) write(null);
    return null;
  }
  current = turn;
  return { ...turn };
}

/** True when a resume has something to act on for this character. */
export function hasInterruptedTurn(characterId?: string, now = Date.now()): boolean {
  const turn = loadInterruptedTurn(now);
  if (!turn) return false;
  return !characterId || turn.characterId === characterId;
}

/**
 * Consume the record — ONE resume only. A second 「繼續」 finds nothing, which is
 * the whole point: a resumable answer is not a replay button.
 *
 * The record is also dropped, not resumed, when the room changed underneath it:
 * a different character must never continue another character's answer in the
 * wrong voice (`takeInterruptedTurn` returns null and clears).
 */
export function takeInterruptedTurn(opts?: {
  characterId?: string;
  target?: 'answer' | 'song' | 'any';
  now?: number;
}): InterruptedTurn | null {
  const turn = loadInterruptedTurn(opts?.now);
  const target = opts?.target ?? 'any';
  if (!turn) return null;
  // The wrong room is worse than no resume: drop it rather than speak it here.
  if (opts?.characterId && turn.characterId !== opts.characterId) {
    write(null);
    return null;
  }
  // An explicit target that this record cannot satisfy is NOT consumed — he
  // asked for his song back; a stored answer must not be spent on it.
  if (target === 'song' && turn.kind !== 'song') return null;
  if (target === 'answer' && turn.kind !== 'answer') return null;
  write(null);
  return { ...turn };
}

/**
 * A new, unrelated turn was sent. The FIRST one after a cut is the question he
 * interrupted her for — the record must survive exactly that (「繼續」 comes
 * after it). The one after that supersedes it for good.
 */
export function noteUnrelatedTurn(now = Date.now()): void {
  const turn = loadInterruptedTurn(now);
  if (!turn) return;
  const next: InterruptedTurn = { ...turn, unrelatedSince: (turn.unrelatedSince ?? 0) + 1 };
  if (next.unrelatedSince! > INTERRUPTED_TURN_SURVIVES_TURNS) {
    write(null);
    return;
  }
  write(next);
}

/** A new, unrelated turn supersedes the interrupted thing (latest wins). */
export function supersedeInterruptedTurn(): void {
  if (current || readStored()) write(null);
}

/** Drop it outright (stop that must not resume, leaving the room, mute). */
export function clearInterruptedTurn(): void {
  if (current || readStored()) write(null);
}

/** Test helper — the module has no other mutable state. */
export function resetInterruptedTurnForTests(): void {
  current = null;
}

/* ------------------------------------------------------------------ *
 * What the resume actually says / shows
 * ------------------------------------------------------------------ */

/**
 * The text a resumed answer speaks: the reply from the rewound sentence to its
 * end, sliced from the ORIGINAL string so its own punctuation and spacing
 * survive (joining split sentences with spaces would insert gaps between CJK
 * sentences that her TTS then reads as pauses).
 */
export function answerRemainder(turn: Pick<InterruptedAnswerTurn, 'text' | 'resumeIndex'>): string {
  const text = (turn.text ?? '').trim();
  if (!text) return '';
  const sentences = splitSpeechSentences(text);
  if (!sentences.length) return text;
  const index = Math.max(0, Math.min(sentences.length - 1, turn.resumeIndex));
  // Locate sentences in order so a repeated sentence cannot resolve backwards.
  let cursor = 0;
  let start = 0;
  for (let i = 0; i <= index; i += 1) {
    const found = text.indexOf(sentences[i]!, cursor);
    start = found < 0 ? cursor : found;
    cursor = start + (sentences[i]!.length || 0);
  }
  return text.slice(start).trim();
}

/**
 * The remainder for a CUT that was just recorded — same rewind arithmetic, used
 * by the immediate backchannel resume (she was cut, he said 「嗯」, she goes on).
 */
export function remainderForCut(cut: {
  text: string;
  sentenceCount?: number;
  cutIndex: number;
  cutMidClause: boolean;
}): string {
  const sentences = splitSpeechSentences((cut.text ?? '').trim());
  const count = Math.max(1, cut.sentenceCount ?? sentences.length);
  const resumeIndex = rewindAnswerIndex(cut.cutIndex, count, cut.cutMidClause);
  return answerRemainder({ text: cut.text, resumeIndex });
}

/**
 * The trailing fragment of the interrupted line, for a resumed chat bubble to
 * re-show as context: "…the sentence he last heard". Empty when the resume
 * starts at sentence 0 — there is no earlier text to recall. (Not a tap target:
 * continue is spoken, J-152.)
 */
export function resumeContextFragment(turn: InterruptedTurn): string {
  if (turn.kind !== 'answer') return '';
  const sentences = splitSpeechSentences((turn.text ?? '').trim());
  const before = turn.resumeIndex - 1;
  if (before < 0 || before >= sentences.length) return '';
  const line = sentences[before]!.trim();
  // Keep the bubble cue one line: the tail of a long sentence is enough.
  return line.length > 48 ? `…${line.slice(-48)}` : line;
}
