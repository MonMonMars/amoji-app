// J-211 — stable, voice-synced reply display in the chat history box.
//
// Owner (2026-12-23, iPhone Safari):
//   「the response is super slow, I can see it loading many many times, and
//    reload the reply message many times, and it always show the reload messages
//    and loading message in the chat history box, actually please don't need to
//    show the words that will not voice out, please only show the words that
//    will voice out」
//
// One pure authority for what a reply row may paint while its voice is being
// produced. Before J-211 the tail bubble hid its body only while a live
// subtitle happened to be non-empty; between spoken clauses that string went
// briefly empty, so the whole committed reply flashed on screen and then hid
// again for the next clause — the owner's "reload the reply message many
// times". And the bubble exposed the entire committed reply (including clauses
// not voiced yet) before/while the voice caught up.
//
// The rules here are monotonic and never go backwards:
//   1. While this row is being voiced, only the clauses the voice has actually
//      announced (in order, de-duplicated) are shown. The full body stays
//      hidden — even during the tiny gaps between clauses and before TTS starts
//      — so the bubble never unhides/hides the same text again.
//   2. Once the voice stops (finished, failed, interrupted), the row settles:
//      sealed clauses when they cover the whole reply, otherwise the stored
//      full text (J-111: a cut reply keeps its full stored text).
//   3. Waiting/loading lines never enter this helper (voice.ts mutes their
//      captions; chat-turn-log drops them from history) — the wait box shows
//      only the loading bar.
//
// No DOM, no React, no timers — tests can pin every transition.

import {
  captionRepeatsTail,
  captionsCoverReply,
  dedupeConsecutiveCaptions,
} from './speech-caption';

export interface VoiceSyncedDisplayInput {
  /** Committed reply body stored on the row. */
  content: string;
  /** Clauses sealed to the row once the reply finished speaking. */
  sealedLines?: readonly string[];
  /** Clauses the voice has actually announced so far (live). */
  spokenLines?: readonly string[];
  /** True while this row still owns the reply voice. */
  voicing: boolean;
}

export interface VoiceSyncedDisplay {
  /** Clauses to paint in the history bubble ('' body when progressive/hidden). */
  lines: string[];
  /** Hide the full committed body even when `lines` is empty. */
  hideFullBody: boolean;
  phase: 'hidden' | 'progressive' | 'final';
}

const cleanLines = (lines: readonly string[] | undefined): string[] => {
  if (!lines?.length) return [];
  return dedupeConsecutiveCaptions(
    lines.map((line) => String(line ?? '').trim()).filter(Boolean),
  );
};

/**
 * Decide what one assistant row paints right now.
 *
 * `voicing` is true only for the exact committed row that owns the active
 * reply speech. The decision is stable across caption gaps: with voicing on
 * and no clause announced yet, the row is `hidden` (full body hidden, no
 * words) instead of flashing the entire reply.
 */
export function resolveVoiceSyncedDisplay(input: VoiceSyncedDisplayInput): VoiceSyncedDisplay {
  const content = input.content ?? '';
  const sealed = cleanLines(input.sealedLines);
  const spoken = cleanLines(input.spokenLines);

  if (input.voicing) {
    if (spoken.length > 0) {
      return { lines: spoken, hideFullBody: true, phase: 'progressive' };
    }
    return { lines: [], hideFullBody: true, phase: 'hidden' };
  }

  // Settled row: sealed clauses are preferred only when they cover the whole
  // stored reply; a cut/partial seal falls back to the full text rule (J-111).
  if (sealed.length > 0 && captionsCoverReply(sealed, content)) {
    return { lines: sealed, hideFullBody: false, phase: 'final' };
  }
  return { lines: [], hideFullBody: false, phase: 'final' };
}

/**
 * Append one announced clause to the progressive list, never repeating the
 * previous clause's tail (the movie-subtitle roll can redeliver the same
 * clause on a tier re-sync). Returns the SAME array reference when unchanged
 * so React state does not churn.
 */
export function appendSpokenClause(
  previous: readonly string[],
  line: string,
): readonly string[] {
  const next = String(line ?? '').trim();
  if (!next) return previous;
  if (captionRepeatsTail([...previous], next)) return previous;
  return [...previous, next];
}
