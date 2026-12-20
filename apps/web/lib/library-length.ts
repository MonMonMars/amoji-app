// Shared short / medium / long picker for companion libraries.
// Owner 2026-12-20: 「long, midium, and short should apply on everything on library.」
// User wording chooses the length; otherwise we default to medium.

export type LibraryLength = 'short' | 'medium' | 'long';

export const LIBRARY_LENGTHS: readonly LibraryLength[] = ['short', 'medium', 'long'];

const SHORT_RE =
  /\b(?:short|tiny|quick|brief|one[- ]liner|little)\b|短短|短篇|短故|短故仔|短故事|短童話|短童话|短笑話|短笑话|短詩|短诗|短歌|短曲|短傾|短倾|短聊天|短學習|短学习|短講解|短讲解|短食譜|短食谱|短出遊|短出游|短行程|短い|みじか|ショート/i;

const LONG_RE =
  /\b(?:long|longer|lengthy|full[- ]length|extended)\b|長篇|长篇|長故|长故|長故事|长故事|長童話|长童话|長笑話|长笑话|長詩|长诗|長歌|長曲|長傾|长倾|長聊天|长聊天|長學習|长学习|長講解|长讲解|長食譜|长食谱|長出遊|长出游|長行程|长行程|長い|ながい|ロング/i;

const MEDIUM_RE =
  /\b(?:medium|mid(?:ium)?|middle)\b|中篇|中等|中等長度|中等长度|中くらい|ミディアム/i;

/** Length named in the user's words, or null when they did not ask. */
export function detectLibraryLength(text: string | undefined | null): LibraryLength | null {
  const t = (text ?? '').trim();
  if (!t) return null;
  if (SHORT_RE.test(t)) return 'short';
  if (LONG_RE.test(t)) return 'long';
  if (MEDIUM_RE.test(t)) return 'medium';
  return null;
}

/**
 * Length to serve. Named asks win. Unspecified asks default to medium,
 * unless a rotation index is given — then medium → short → long so repeat
 * chip taps still change size without ignoring a named request.
 */
export function resolveLibraryLength(
  text: string | undefined | null,
  rotationIndex = 0,
  opts?: { rotateWhenUnspecified?: boolean },
): LibraryLength {
  const named = detectLibraryLength(text);
  if (named) return named;
  if (opts?.rotateWhenUnspecified) {
    const cycle: LibraryLength[] = ['medium', 'short', 'long'];
    return cycle[Math.abs(Math.trunc(rotationIndex)) % cycle.length]!;
  }
  return 'medium';
}

export function libraryLengthLicenseNote(): string {
  return 'original or public-domain companion library; length chosen from the user request';
}
