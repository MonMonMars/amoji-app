'use client';
import { cleanForSpeech, stripVoicedGlyphs } from './speak-text';
import { splitChunks, pauseAfterClause } from './gtts';
import { speechDurationMs } from './speech';

export const SPEECH_CAPTION_EVENT = 'amoji:speech-caption';

let rollTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * J-099: a waiting/filler line ("let me think") is SPEAKING, not content. The
 * owner asked for a loading bar plus one short phase line instead of words
 * that paint into the subtitle and then vanish:
 *
 *  > "The caption show many many words as loading. And these words then
 *  >  disappear. Please don't display these loading words. You can replace it
 *  >  by a loading bar or loading icon."
 *
 * `voice.ts` mutes captions for the whole life of a job tagged `waitingLine`.
 * Muting here (one owner) also covers the tier-level `rollCaptionsForLine`,
 * which does not know which job it is speaking for. `clearSpeechCaption()`
 * always works, so an unmute can never be blocked by the mute itself.
 */
let captionMuted = false;

export function muteSpeechCaption(muted: boolean): void {
  captionMuted = muted;
}

export function speechCaptionMuted(): boolean {
  return captionMuted;
}

export function clearSpeechCaption(): void {
  if (rollTimer) {
    clearTimeout(rollTimer);
    rollTimer = null;
  }
  try {
    window.dispatchEvent(new CustomEvent(SPEECH_CAPTION_EVENT, { detail: { line: '' } }));
  } catch { /* SSR */ }
}

/** One clause now on screen (driven by the active TTS chunk). */
export function dispatchSpeechCaption(line: string): void {
  if (captionMuted) return;
  if (rollTimer) {
    clearTimeout(rollTimer);
    rollTimer = null;
  }
  const t = line.trim();
  if (!t) return;
  try {
    window.dispatchEvent(new CustomEvent(SPEECH_CAPTION_EVENT, { detail: { line: t } }));
  } catch { /* SSR */ }
}

/** Neural / single-blob tiers: advance captions on a clause clock. */
export function rollCaptionsForLine(text: string): void {
  if (captionMuted) return;
  if (rollTimer) {
    clearTimeout(rollTimer);
    rollTimer = null;
  }
  const spoken = cleanForSpeech(text);
  // Keep raw chunks (with `\n` / `\n\n` markers) so pauseAfterClause sees
  // paragraph breaks; captions show the stripped spoken form.
  const rawParts = splitChunks(spoken).filter((c) => stripVoicedGlyphs(c).trim());
  if (!rawParts.length) return;
  let i = 0;
  const tick = () => {
    const raw = rawParts[i]!;
    const shown = stripVoicedGlyphs(raw).trim();
    dispatchSpeechCaption(shown);
    i += 1;
    if (i < rawParts.length) {
      const gap = pauseAfterClause(raw) + speechDurationMs(shown);
      rollTimer = setTimeout(tick, Math.max(240, gap));
    }
  };
  tick();
}

/** Last N spoken clauses for a streaming draft (subtitle preview before audio). */
export function rollingCaptionFromText(text: string, maxClauses = 1): string {
  const spoken = cleanForSpeech(text);
  if (!spoken.trim()) return '';
  const parts = splitChunks(spoken)
    .map((c) => stripVoicedGlyphs(c).trim())
    .filter(Boolean);
  return parts.slice(-maxClauses).join(' ');
}

/**
 * Clause body without whitespace or trailing closers — the SAME spoken clause
 * can be dispatched twice with different glyphs (a chunk carries its trailing
 * `\n`, a roll trims it; a resumed tail starts mid-clause). Two dispatches that
 * differ only in spacing/punctuation must count as one clause, otherwise the
 * ladder promotes the old front and paints the same words twice — the owner's
 * "repeat the talk" seen in the text layer.
 */
function captionClauseBody(line: string): string {
  return line.replace(/\s+/gu, '').replace(/[。.！!？?]+$/u, '');
}

function captionClausesMatch(a: string, b: string): boolean {
  const ta = a.trim();
  const tb = b.trim();
  if (!ta || !tb) return false;
  if (ta === tb) return true;
  return captionClauseBody(ta) === captionClauseBody(tb);
}

/**
 * First spoken clause of a line. This is the subtitle she is on the instant a
 * line starts, before any TTS chunk has arrived — voice.ts dispatches it when
 * the job begins, so the room never shows an empty history while the first
 * MP3 is still downloading (owner 2026-12-11: "no chat history showing while
 * talking … the speech should sync with the chat history").
 */
export function openingCaptionClause(text: string): string {
  const spoken = cleanForSpeech(text);
  if (!spoken.trim()) return '';
  for (const raw of splitChunks(spoken)) {
    const shown = stripVoicedGlyphs(raw).trim();
    if (shown) return shown;
  }
  return '';
}

/** Drop consecutive identical clauses (TTS lead→remainder can re-dispatch). */
export function dedupeConsecutiveCaptions(lines: string[]): string[] {
  const out: string[] = [];
  for (const raw of lines) {
    const s = raw.trim();
    if (!s) continue;
    if (out.length && captionClausesMatch(out[out.length - 1]!, s)) continue;
    out.push(s);
  }
  return out;
}

/**
 * Caption ladder: the live front line stays alone at the bottom. When a new
 * clause arrives, the previous front line moves up into settled history so
 * captions never stack on top of each other in one row.
 *
 * Empty `next` clears the *live* front/ladder for the caller. Use
 * `commitCaptionLines` first so spoken clauses become the durable history
 * body — never wipe captions and then dump the full phrase again.
 */
export function stepCaptionLadder(
  ladder: string[],
  current: string,
  next: string,
  maxSettled = 6,
): { ladder: string[]; current: string } {
  const n = next.trim();
  const c = current.trim();
  if (!n) return { ladder: [], current: '' };
  // Same clause re-dispatched (a second caption source, a resume, a chunk that
  // grew a trailing glyph): refresh the front text, never promote a copy.
  if (c && !captionClausesMatch(c, n)) {
    // Skip promoting a line that is already the settled tail (re-dispatch).
    const promoted = (ladder.length && captionClausesMatch(ladder[ladder.length - 1]!, c))
      ? ladder
      : [...ladder, c];
    return { ladder: promoted.slice(-Math.max(1, maxSettled)), current: n };
  }
  return { ladder, current: n || c };
}

/**
 * Freeze live captions into durable clause lines for the assistant turn.
 * Prefer these lines in history instead of replaying the full reply blob
 * after the user already read each clause as a caption.
 */
export function commitCaptionLines(ladder: string[], current: string): string[] {
  const c = current.trim();
  const base = dedupeConsecutiveCaptions(ladder);
  if (!c) return base;
  if (base.length && captionClausesMatch(base[base.length - 1]!, c)) return base;
  return dedupeConsecutiveCaptions([...base, c]);
}

/**
 * True when `next` is the clause already at the end of `lines` (the same clause
 * re-dispatched by a second caption source). The room keeps one ordered list of
 * every clause she has said; a re-dispatch must not add a second copy.
 */
export function captionRepeatsTail(lines: string[], next: string): boolean {
  const n = next.trim();
  if (!n || !lines.length) return false;
  return captionClausesMatch(lines[lines.length - 1]!, n);
}

/**
 * True when sealed caption lines are the WHOLE assistant reply (spacing,
 * punctuation and glyph rewriting ignored). Used to hide the full-phrase
 * history replay after realtime captions.
 *
 * Deliberately exact about the words: the old "nearly covers" tolerance
 * (a prefix, a superset, or merely >= 24 chars) let a reply that was cut
 * mid-read, or a caption list that began with a wait line, REPLACE the stored
 * message with a fragment — the owner's "no chat history … after talking".
 * When the captions are not the whole reply, the message keeps its full text.
 */
export function captionsCoverReply(lines: string[], content: string): boolean {
  if (!lines.length) return false;
  const norm = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, '');
  const joined = norm(lines.join(''));
  const full = norm(content);
  if (!joined || !full) return false;
  return joined === full;
}
