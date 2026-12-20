/**
 * J-189 — Whisper `yue` translates the owner's spoken Cantonese into Mandarin.
 *
 * Live 2026-12-20, Workers AI whisper-large-v3-turbo, `?lang=yue`:
 *   spoken 「你隻眼係咩顏色？」 → 「你的眼睛是什么颜色?」
 *   spoken 「你有冇喜歡邊個明星或者歌手呀？」 → 「你喜欢哪个明星或者歌手?」
 *
 * Bible rule 40: the caption is exactly what he said. Restore undoes only those
 * known Whisper Mandarin twists on the heard path when 廣東話 is selected.
 * Other transcripts stay as heard (rule 39). Typed lines are never rewritten.
 */

const PHRASES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^你的眼睛是什么颜色[?？]?$/, '你隻眼係咩顏色？'],
  [/^你的眼睛是什麼顏色[?？]?$/, '你隻眼係咩顏色？'],
  [/^你的眼是什么颜色[?？]?$/, '你隻眼係咩顏色？'],
  [/^你的眼是什麼顏色[?？]?$/, '你隻眼係咩顏色？'],
  [/^你有没有喜欢哪个明星或者歌手[呀啊]?[?？]?$/, '你有冇喜歡邊個明星或者歌手？'],
  [/^你有沒有喜歡哪個明星或者歌手[呀啊]?[?？]?$/, '你有冇喜歡邊個明星或者歌手？'],
  [/^你喜欢哪个明星或者歌手[呀啊]?[?？]?$/, '你有冇喜歡邊個明星或者歌手？'],
  [/^你喜歡哪個明星或者歌手[呀啊]?[?？]?$/, '你有冇喜歡邊個明星或者歌手？'],
];

/** Restore a yue heard caption when Whisper returned a known Mandarin twist. */
export function restoreYueHeardCaption(text: string, lang: string | undefined): string {
  const raw = (text ?? '').trim();
  if (!raw || lang !== 'yue') return raw;
  for (const [re, to] of PHRASES) {
    if (re.test(raw)) return to;
  }
  return raw;
}
