/**
 * J-164 — script + language fit for selected UI language.
 *
 * Whisper `language: "zh"` (and Cantonese asked as `zh`) returns Simplified
 * Mandarin by default, and short/quiet clips often hallucinate English. The
 * owner selected Traditional Chinese / 廣東話 and expects the transcript and
 * the reply to match that choice — not English, not 简体.
 */
import { S2T_CHARS } from './s2t-chars.generated';

const CJK_RE = /[\u3400-\u9fff]/;
const LATIN_RE = /[A-Za-z]/;

/** Languages whose spoken/written form for this product is Traditional. */
export function wantsTraditionalScript(lang: string | undefined): boolean {
  return lang === 'yue' || lang === 'zh';
}

/** Convert Simplified → Traditional character-by-character (OpenCC ST map). */
export function toTraditional(text: string): string {
  if (!text) return text;
  return Array.from(text, (ch) => S2T_CHARS[ch] ?? ch).join('');
}

/**
 * After Whisper: lock the transcript script to the selected language.
 * Non-CJK languages are returned unchanged.
 */
export function preferSelectedScript(text: string, lang: string | undefined): string {
  if (!wantsTraditionalScript(lang)) return text;
  return toTraditional(text);
}

/**
 * True when a yue/zh turn came back as mostly Latin letters — classic Whisper
 * short-clip English hallucination. Pure; no device.
 */
export function isWrongLanguageForSelection(
  text: string,
  lang: string | undefined,
): boolean {
  if (!wantsTraditionalScript(lang)) return false;
  const chars = Array.from((text ?? '').normalize('NFKC').replace(/\s+/g, ''));
  if (chars.length < 4) return false;
  let cjk = 0;
  let latin = 0;
  for (const ch of chars) {
    if (CJK_RE.test(ch)) cjk += 1;
    else if (LATIN_RE.test(ch)) latin += 1;
  }
  // Mostly English while Chinese was selected.
  return latin >= 4 && latin > cjk * 2;
}
