/**
 * ONE CAPTION COMMIT MODEL (J-182).
 *
 * The live slot and the history row paint the STT string as heard. This
 * helper only trims surrounding space — it never rewrites, translates, or
 * drops a leading character. If the first word is missing, the capture onset
 * is the seam to fix (`MIC_PCM_PREROLL_MS`), not the caption.
 */
export function commitHeardCaption(text: string): string {
  return (text ?? '').trim();
}
