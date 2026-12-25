/**
 * STT GUARD — local evidence decides whether a transcript is a turn.
 *
 * WHY THIS FILE EXISTS (owner, 2026-12-09)
 * ----------------------------------------
 * 「I say testing testing 1234. Here are the result. Seems it mis recognized
 *  mandarin in Cantonese mode.」
 *
 * He spoke once. The room answered seven lines, five of them Whisper silence
 * artifacts from YouTube subtitle training data:
 *
 *   请不吝点赞 订阅 转发 打赏支持明镜与点点栏目
 *   中文字幕 李宗盛
 *   字幕志愿者 杨茜茜
 *   字幕志愿者 李宗盛
 *   中文字幕志愿者 李宗盛
 *
 * These are the canonical hallucinations of a Whisper model handed audio with
 * no speech in it. Two comments in this repo already recorded the mechanism —
 * `lib/mic-route.ts:13` and `lib/mic-session.ts:740` — but nothing in the
 * runtime rejected them. The room treated every returned string as HIS
 * utterance and answered it. A fabricated conversation is worse than a mic
 * failure: the owner was talking to a ghost.
 *
 * THE FOUR GATES, IN ORDER
 * ------------------------
 *   1. `no-voiced-frame` — the segment had NO frame that cleared the local VAD
 *      bar. Local evidence outranks the remote recogniser: whatever Whisper
 *      claims, a segment with no local speech cannot become a turn. This is the
 *      primary gate.
 *   2. `hallucination` — the whole utterance is one of the maintained
 *      canonical artifacts (trailing punctuation and exact repetition
 *      allowed), or an elongated single-letter noise artifact such as
 *      `uuuuuuuuuuu` (J-206; reported as `noise:`). Equality, NEVER a
 *      substring: a genuine sentence containing 「訂閱」 must survive.
 *   3. `degenerate-repetition` — the same transcript in a row, or one token
 *      repeated N times (`订阅 订阅 订阅 订阅`). A ghost loop is coalesced by
 *      dropping it; silence is the correct product behaviour.
 *   4. `too-short` — near-empty or single-character noise. A single CJK
 *      character is left alone because 「嗯」「好」「停」 are real turns.
 *
 * PURE MODULE: no DOM, no timers, no I/O at import time. The caller owns the
 * recent-transcript window and the trace. Tests live in
 * `tests/stt-guard.test.ts`.
 */
/* ------------------------------------------------------------------ *
 * Tunables
 * ------------------------------------------------------------------ */

/**
 * How many IDENTICAL transcripts in a row are tolerated before the line is
 * treated as a loop. 2 means the first is accepted and the second identical
 * one — same normalised text, nothing in between — is dropped. Two natural
 * repeats of the same word are already unusual; a recogniser returning the
 * same invented line every few seconds is not conversation.
 */
export const STT_REPEAT_LIMIT = 2;

/** How many accepted transcripts the repetition window remembers. */
export const STT_RECENT_LIMIT = 8;

/**
 * J-197 — a real short question that Whisper returns several times in one
 * transcript (`你身高是多少` × 3) is COLLAPSED to its first copy, not dropped.
 * Only exact consecutive copies of the same multi-character CJK phrase, 2–4
 * copies, with optional punctuation/spacing between them. Single-character
 * runs (`哈哈哈哈`), single-token loops (`ok ok ok`), spaced Latin loops
 * (`lalala`) and 5+ copies stay degenerate and are rejected.
 */
export const STT_COLLAPSE_MIN_COPIES = 2;
export const STT_COLLAPSE_MAX_COPIES = 4;

/** Strip one code point if it is whitespace/punctuation/symbol. */
function isStrippedChar(ch: string): boolean {
  return ch.replace(STRIP, '') === '';
}

const CJK_CHAR = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

/**
 * Collapse an exact consecutive repetition of ONE CJK phrase (2–4 copies) to
 * the first copy, preserving the original characters (no traditional →
 * simplified map, no rewrite). Returns `null` when the text is not such a
 * repetition; callers then leave the existing degenerate-repetition gate to
 * decide.
 *
 * Examples:
 *   `你身高是多少你身高是多少你身高是多少` → `你身高是多少`
 *   `你身高是多少？ 你身高是多少？`           → `你身高是多少`
 *   `哈哈哈哈` / `lalala` / `ok ok ok`        → `null` (still rejected)
 */
export function collapseRepeatedPhrase(text: string): string | null {
  const raw = (text ?? '').trim();
  if (!raw) return null;
  const kept: Array<{ ch: string; start: number; key: string }> = [];
  let offset = 0;
  for (const ch of raw) {
    const start = offset;
    offset += ch.length;
    if (isStrippedChar(ch)) continue;
    const key = ch.normalize('NFKC').toLowerCase();
    // Keep the index arithmetic exact; a character that expands under NFKC is
    // not part of a Cantonese/Chinese phrase repetition.
    if (key.length !== 1) return null;
    kept.push({ ch, start, key });
  }
  const len = kept.length;
  if (len < STT_COLLAPSE_MIN_COPIES * 2) return null;
  const compact = kept.map((k) => k.key).join('');
  // Longest repeated unit first (fewest copies), bounded by the 2–4 copies rule.
  for (let size = Math.floor(len / STT_COLLAPSE_MIN_COPIES); size >= 2; size -= 1) {
    if (len % size !== 0) continue;
    const copies = len / size;
    if (copies < STT_COLLAPSE_MIN_COPIES || copies > STT_COLLAPSE_MAX_COPIES) continue;
    const unit = compact.slice(0, size);
    if (compact !== unit.repeat(copies)) continue;
    // A phrase, not a single repeated character or a Latin/noise loop.
    const firstKey = unit[0]!;
    if (Array.from(unit).every((c) => c === firstKey)) continue;
    if (!CJK_CHAR.test(unit)) continue;
    // Slice up to the start of the second copy so trailing punctuation of the
    // first copy (「你身高是多少？」) stays, and leading characters stay whole.
    const nextCopyStart = kept[size]?.start ?? raw.length;
    // Keep the first copy's sentence punctuation (？!。), drop only a list
    // separator comma/semicolon/spacing between copies.
    const first = raw
      .slice(0, nextCopyStart)
      .trim()
      .replace(/[\s\u3000,，、;；:：]+$/, '');
    return first || null;
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * Normalisation
 * ------------------------------------------------------------------ */

/**
 * A small traditional → simplified map for the characters that occur in the
 * canonical set. The owner types Cantonese (traditional) while Whisper often
 * answers in simplified Mandarin script; both must match the same entry.
 */
const TRADITIONAL: Readonly<Record<string, string>> = {
  請: '请',
  贊: '赞',
  讚: '赞',
  訂: '订',
  閱: '阅',
  轉: '转',
  發: '发',
  賞: '赏',
  鏡: '镜',
  與: '与',
  點: '点',
  欄: '栏',
  願: '愿',
  誌: '志',
  視: '视',
  謝: '谢',
  觀: '观',
  頻: '频',
  楊: '杨',
  說: '说',
  這: '这',
  個: '个',
};

/** Whitespace + punctuation + symbols. Kept as ranges so the module needs no
 *  Unicode-property regex support from the build target. */
const STRIP = /[\s\u3000.,!?;:'"“”‘’`~～\-—_…·、，。！？；：（）()\[\]{}<>《》「」『』【】]/g;

/**
 * The matching form of a transcript: case-folded, punctuation-free, compact,
 * with the small traditional→simplified map applied. `请不吝点赞 订阅` and
 * `請不吝點贊，訂閱。` both become the same key.
 */
export function normaliseSttText(text: string): string {
  const compact = (text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(STRIP, '');
  return Array.from(compact, (ch) => TRADITIONAL[ch] ?? ch).join('');
}

/* ------------------------------------------------------------------ *
 * The maintained hallucination set
 * ------------------------------------------------------------------ */

/**
 * ONE collection, not scattered inline checks. Entries are already normalised
 * (`normaliseSttText`), so punctuation/space variants match and traditional
 * forms match after the map above.
 *
 * The rule is WHOLE-UTTERANCE equality. `我想睇下訂閱人數` contains 「訂閱」 and
 * is genuine speech; it is longer than every entry and survives.
 */
export const CANONICAL_HALLUCINATIONS: readonly string[] = Object.freeze([
  // The YouTube-broadcast credit the owner saw, and its fragments.
  '请不吝点赞订阅转发打赏支持明镜与点点栏目',
  '请不吝点赞订阅转发打赏',
  '请不吝点赞',
  '订阅转发打赏',
  '订阅点赞转发打赏',
  '明镜与点点栏目',
  '订阅',
  '点赞',
  '转发',
  '打赏',
  '明镜',
  '点点',
  '点点栏目',

  // Subtitle / credit lines.
  '字幕',
  '中文字幕',
  '字幕志愿者',
  '中文字幕志愿者',
  '字幕志愿者李宗盛',
  '字幕志愿者杨茜茜',
  '中文字幕李宗盛',
  '中文字幕志愿者李宗盛',
  '中文字幕志愿者杨茜茜',
  '李宗盛',
  '杨茜茜',

  // Common English silence artifacts.
  'thankyou',
  'thankyouverymuch',
  'thanks',
  'thanksforwatching',
  'thanksforwatchingplease',
  'thanksforwatchingpleasesubscribe',
  'thanksforwatchingandpleasesubscribe',
  'pleasesubscribetomychannel',
  'subscribe',
  'pleasesubscribe',
  'likeandsubscribe',
  'pleasesubscribetomychannel',
  'blankaudio',
  'blanksaudio',

  // The same "thanks for watching" family in Chinese.
  '感谢观看',
  '感谢收看',
  '谢谢观看',
  '多谢观看',
]);

const CANONICAL_SET: ReadonlySet<string> = new Set(CANONICAL_HALLUCINATIONS);

/** A bracketed tag is non-speech, whatever the language: `[BLANK_AUDIO]`,
 *  `(music)`, `（掌聲）`, `<silence>`, `*laughs*`. */
const NON_SPEECH_TAG = /^\s*[\[(（【<*][^\]）】>*]{0,48}[\]）】>*]\s*$/;

/** An utterance that is only ellipsis / separators. */
const ELLIPSIS_ONLY = /^[.\u2026·…\s\u3000]+$/;

/** Is `compact` exactly `unit` repeated two or more times? */
function isExactRepeat(compact: string, unit: string): boolean {
  if (unit.length < 2 || compact.length <= unit.length) return false;
  if (compact.length % unit.length !== 0) return false;
  return compact === unit.repeat(compact.length / unit.length);
}

/**
 * Is the WHOLE utterance a canonical silence artifact? Trailing/leading
 * punctuation is already stripped by normalisation; exact repetition of a
 * canonical phrase (`订阅 订阅 订阅`) also counts.
 */
export function isCanonicalHallucination(text: string): boolean {
  const raw = text ?? '';
  if (NON_SPEECH_TAG.test(raw) || ELLIPSIS_ONLY.test(raw)) return true;
  const compact = normaliseSttText(raw);
  if (!compact) return false;
  if (CANONICAL_SET.has(compact)) return true;
  for (const phrase of CANONICAL_HALLUCINATIONS) {
    if (isExactRepeat(compact, phrase)) return true;
  }
  return false;
}

/**
 * J-206 — a single Latin letter repeated 3+ times (`uuuuuuuuuuu`, `aaaa`,
 * `zzzz`), after NFKC / lowercase / punctuation+whitespace stripping. On very
 * short low-voiced clips Whisper emits this as a non-speech elongation
 * artifact, not as something the user said; it must still be rejected, but
 * reported as `hallucination` (`noise:`) instead of `degenerate-repetition`
 * (which implies the user repeated a token).
 *
 * Conservative on purpose: ONE identical Latin letter only. `nooo` (two
 * letters), real words (`lalala`), token loops (`ok ok ok`) and CJK runs
 * (`哈哈哈哈`) do not match and keep their existing gates. Pure predicate —
 * it never accepts or collapses anything.
 */
const ELONGATED_LETTER_NOISE = /^([a-z])\1{2,}$/u;

export function isElongatedLetterNoise(text: string): boolean {
  const compact = normaliseSttText(text);
  return compact.length >= 3 && ELONGATED_LETTER_NOISE.test(compact);
}

/* ------------------------------------------------------------------ *
 * Degenerate repetition
 * ------------------------------------------------------------------ */

/**
 * Is this utterance one token repeated N times? Covers both a spaced
 * `订阅 订阅 订阅 订阅` / `ok ok ok` and a compact `哈哈哈哈` / `订阅订阅订阅`.
 */
export function isDegenerateRepetition(text: string): boolean {
  const raw = (text ?? '').trim();
  if (!raw) return false;

  // Token level: every word is the same word, at least three of them.
  const tokens = raw.split(/[\s\u3000]+/).filter(Boolean);
  if (tokens.length >= 3) {
    const first = normaliseSttText(tokens[0]!);
    if (first && tokens.every((token) => normaliseSttText(token) === first)) return true;
  }

  // Character level: one character, or one repeating unit, three or more times.
  const compact = normaliseSttText(raw);
  if (compact.length < 3) return false;
  const chars = Array.from(compact);
  if (chars.every((ch) => ch === chars[0])) return true;
  for (let size = 1; size <= Math.floor(compact.length / 3); size += 1) {
    if (compact.length % size !== 0) continue;
    const unit = compact.slice(0, size);
    if (unit && compact === unit.repeat(compact.length / size)) return true;
  }
  return false;
}

/**
 * Has the same normalised transcript appeared immediately before? With
 * `STT_REPEAT_LIMIT = 2`, the second identical line in a row is a loop.
 * Rejected lines are never remembered, so this stays true for the third and
 * every later copy of the ghost.
 */
export function isRepeatedTranscript(normalised: string, recent: readonly string[]): boolean {
  if (!normalised) return false;
  let trailing = 0;
  for (let i = recent.length - 1; i >= 0; i -= 1) {
    if (normaliseSttText(recent[i] ?? '') !== normalised) break;
    trailing += 1;
  }
  return trailing >= STT_REPEAT_LIMIT - 1;
}

/* ------------------------------------------------------------------ *
 * Too short to be a turn
 * ------------------------------------------------------------------ */

/** Letters, digits and CJK/kana/hangul: the characters that carry a word. */
const MEANINGFUL = /[0-9a-z\u00c0-\u024f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/i;

/**
 * Near-empty or single-character noise. Deliberately NOT a minimum word
 * count: a backchannel is a legitimate turn (Bible rule 29), so one CJK
 * character survives. A lone ASCII letter/digit does not — it is a mis-click
 * or a recogniser tick, not a word.
 */
export function isTooShortToBeATurn(text: string): boolean {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return true;
  const meaningful = Array.from(trimmed).filter((ch) => MEANINGFUL.test(ch));
  if (meaningful.length === 0) return true;
  if (meaningful.length === 1 && /^[0-9a-z]$/i.test(meaningful[0]!)) return true;
  return false;
}

/**
 * iPhone `/stt` partials are a ~500 ms WAV of speech-so-far. Whisper on that
 * short clip can return a spaceless Latin mash (`messitsxzaxs`) while the UI
 * is yue/zh/ja. That string is model text from `/stt`, not the WAV bytes
 * painted as captions: `transcribeAudio` only reads JSON `text`.
 *
 * Real English with spaces stays accepted (Bible 39 / J-170). A single
 * English-looking word such as `Fantastic` also stays. Mash is: selected
 * CJK language, no CJK/kana, no spaces, ≥8 Latin letters, and not word-shaped
 * (no vowel, `xz`/`zx`/`qx`, or 4+ consonants in a row).
 */
export function isLatinMashTranscript(text: string, lang?: string | null): boolean {
  if (lang !== 'yue' && lang !== 'zh' && lang !== 'ja') return false;
  const trimmed = (text ?? '').normalize('NFKC').trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(trimmed)) return false;
  if (!/^[A-Za-z]+$/.test(trimmed)) return false;
  if (trimmed.length < 8) return false;
  const lower = trimmed.toLowerCase();
  if (!/[aeiouy]/.test(lower)) return true;
  if (/xz|zx|qx|qq|vq|jq/.test(lower)) return true;
  if (/[bcdfghjklmnpqrstvwxz]{4,}/.test(lower)) return true;
  return false;
}

/* ------------------------------------------------------------------ *
 * The one assessment
 * ------------------------------------------------------------------ */

/** What the local segment measured while it was open. */
export interface SttEvidence {
  /** Frames at/above the local VAD speech bar. `0` means no local speech. */
  voicedFrames?: number | null;
  /** Frames measured while the segment was open (for the trace). */
  totalFrames?: number | null;
}

export interface SttAssessmentInput {
  /** The text the recogniser returned. */
  text: string;
  /** Local evidence for the segment that produced it, when the path has it. */
  evidence?: SttEvidence | null;
  /** Accepted transcripts, oldest → newest. The caller owns this window. */
  recent?: readonly string[];
  /**
   * UI language for this turn (`yue` / `zh` / …). When Chinese is selected,
   * a mostly-English Whisper hallucination is rejected (J-164).
   */
  lang?: string | null;
}

export type SttRejectionReason =
  /** The local segment contained no voiced frame at all. */
  | 'no-voiced-frame'
  /** A maintained canonical Whisper silence artifact. */
  | 'hallucination'
  /** Identical-in-a-row or one token repeated N times. */
  | 'degenerate-repetition'
  /** Empty / punctuation only / a lone ASCII character. */
  | 'too-short'
  /** Selected Chinese, but Whisper returned mostly English (J-164). */
  | 'wrong-language'
  /** Latin mash with no spaces (`messitsxzaxs`) while yue/zh/ja is selected. */
  | 'latin-mash';

export type SttAssessment =
  | { accept: true; text: string; normalised: string }
  | {
      accept: false;
      reason: SttRejectionReason;
      normalised: string;
      /** Short, greppable note for `mic-diag` (`voiced:0/12`, `repeat:2`). */
      detail: string;
    };

function reject(reason: SttRejectionReason, normalised: string, detail: string): SttAssessment {
  return { accept: false, reason, normalised, detail };
}

/**
 * THE DECISION. Pure: same input, same verdict, no device and no clock.
 *
 * Order matters. Local evidence is checked FIRST so a plausible-looking
 * sentence cannot override "this segment had no speech in it". A canonical
 * artifact is checked before the repetition rules so the trace names the
 * honest reason. Silence is returned as a rejection, never as a chat turn.
 */
export function assessTranscript(input: SttAssessmentInput): SttAssessment {
  const rawText = (input.text ?? '').trim();
  const collapsed = collapseRepeatedPhrase(rawText);
  let text = rawText;
  let normalised = normaliseSttText(rawText);

  const voiced = input.evidence?.voicedFrames;
  if (typeof voiced === 'number' && Number.isFinite(voiced) && voiced <= 0) {
    const total = input.evidence?.totalFrames;
    return reject(
      'no-voiced-frame',
      normalised,
      `voiced:0/${typeof total === 'number' && Number.isFinite(total) ? total : '?'}`,
    );
  }

  if (isCanonicalHallucination(rawText)) {
    return reject('hallucination', normalised, `text:${normalised.slice(0, 24)}`);
  }

  // J-206: same tier as a canonical artifact — an elongated single-letter
  // Whisper noise artifact is a hallucination, never `degenerate-repetition`.
  if (isElongatedLetterNoise(rawText)) {
    return reject('hallucination', normalised, `noise:${normalised.slice(0, 24)}`);
  }

  // J-197: Whisper sometimes returns the same real short phrase 2–4 times
  // concatenated. Collapse it to one copy (preserving the original characters)
  // BEFORE the repetition gates; genuine loops are not collapsible and stay
  // rejected below.
  if (collapsed !== null && collapsed !== rawText) {
    text = collapsed;
    normalised = normaliseSttText(collapsed);
  }

  // J-170 / Bible 39: do NOT reject English/mixed when UI is zh/yue — that
  // dropped his real words. Hallucination / silence / degenerate stay above.

  if (isRepeatedTranscript(normalised, input.recent ?? [])) {
    return reject('degenerate-repetition', normalised, `repeat:${STT_REPEAT_LIMIT}`);
  }

  if (collapsed === null && isDegenerateRepetition(rawText)) {
    return reject('degenerate-repetition', normalised, `unit:${normalised.slice(0, 24)}`);
  }

  if (isTooShortToBeATurn(text)) {
    return reject('too-short', normalised, `chars:${text.length}`);
  }

  if (isLatinMashTranscript(text, input.lang)) {
    return reject('latin-mash', normalised, `mash:${normalised.slice(0, 24)}`);
  }

  return { accept: true, text, normalised };
}

/**
 * J-210 — DISPLAY-ONLY assessment for a provisional caption cut.
 *
 * A rolling partial is a 700–1200 ms slice of an utterance still in progress,
 * and the final `/stt` transcript remains the only authority. Reusing the
 * whole-turn gate here made tiny fragments vanish: a single English 「I」/「a」
 * was `too-short`, and saying the same words twice in a row hit the repeat
 * window. This gate keeps the guards that protect the screen from garbage
 * (canonical Whisper silence credits, degenerate loops, Latin mash) and drops
 * the two turn-only rules (`too-short` for one letter, repeat history).
 */
export function assessPartialTranscript(input: {
  text: string;
  lang?: string | null;
}): SttAssessment {
  const rawText = (input.text ?? '').trim();
  const collapsed = collapseRepeatedPhrase(rawText);
  let text = rawText;
  let normalised = normaliseSttText(rawText);

  if (isCanonicalHallucination(rawText)) {
    return reject('hallucination', normalised, `text:${normalised.slice(0, 24)}`);
  }

  if (collapsed !== null && collapsed !== rawText) {
    text = collapsed;
    normalised = normaliseSttText(collapsed);
  }

  if (collapsed === null && isDegenerateRepetition(rawText)) {
    return reject('degenerate-repetition', normalised, `unit:${normalised.slice(0, 24)}`);
  }

  // Anything with no word-bearing character at all is still empty noise; a
  // single CJK character or a single Latin letter IS a real short fragment.
  const meaningful = Array.from(text).filter((ch) => MEANINGFUL.test(ch));
  if (meaningful.length === 0) {
    return reject('too-short', normalised, `chars:${text.length}`);
  }

  if (isLatinMashTranscript(text, input.lang)) {
    return reject('latin-mash', normalised, `mash:${normalised.slice(0, 24)}`);
  }

  return { accept: true, text, normalised };
}

/**
 * Remember one ACCEPTED transcript for the repetition window. Rejections must
 * not call this: remembering a ghost would make the next honest line look
 * like a repeat of it.
 */
export function rememberTranscript(recent: readonly string[], text: string): string[] {
  const next = [...recent, text];
  return next.length > STT_RECENT_LIMIT ? next.slice(next.length - STT_RECENT_LIMIT) : next;
}
