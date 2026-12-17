/**
 * News read pacing — owner 2026-12-16:
 *   "For the news reading. It continues to read without any pause , which is
 *    weird. And it should summarize the news before read it out."
 *
 * Bible rule 2 / 14: "You should summarize first and read." The spoken tell is
 * two phases (summary gist, then body beats) separated by paragraph markers.
 * `speak()` splits those into per-sentence jobs; the queue inserts silence
 * between them so Edge / gTTS / synth all breathe — in-SSML `<break>` is not
 * available (Edge two-element limit).
 */

/** Paragraph beat after the summary gist, before the body read. */
export const NEWS_AFTER_SUMMARY_PAUSE_MS = 700;
/** Breath between body beats of a news tell. */
export const NEWS_BETWEEN_BEATS_PAUSE_MS = 480;
/** Slightly slower than chat talk — matches story's "listen" feel without
 *  matching the fairy-tale bias. */
export const NEWS_SPEECH_RATE_BIAS = -0.08;

/** True when the spoken line carries summary→read paragraph beats. */
export function hasNewsSpeechPacing(text: string): boolean {
  return /\n\n/.test(String(text || ''));
}

/**
 * Silence to insert AFTER this sentence job before the next one of the same
 * reply. Zero on the last sentence (no trailing dead air before the next
 * reply) and when the reply is a single sentence.
 */
export function newsInterSentencePauseMs(sentenceIndex: number, sentenceCount: number): number {
  if (sentenceCount < 2) return 0;
  if (sentenceIndex < 0 || sentenceIndex >= sentenceCount - 1) return 0;
  // First → second is the summary / body seam.
  if (sentenceIndex === 0) return NEWS_AFTER_SUMMARY_PAUSE_MS;
  return NEWS_BETWEEN_BEATS_PAUSE_MS;
}
