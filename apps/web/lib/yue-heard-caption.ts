/**
 * J-189 / J-191 — Whisper `yue` translates the owner's spoken Cantonese into
 * Mandarin.
 *
 * Live 2026-12-20, Workers AI whisper-large-v3-turbo, `?lang=yue`:
 *   spoken 「你隻眼係咩顏色？」 → 「你的眼睛是什么颜色?」
 *   spoken 「你有冇喜歡邊個明星或者歌手呀？」 → 「你喜欢哪个明星或者歌手?」
 *
 * Bible rule 40: the caption is exactly what he said. Restore undoes only those
 * known Whisper Mandarin twists on the heard path when 廣東話 is selected.
 * Other transcripts stay as heard (rule 39). Typed lines are never rewritten.
 *
 * J-191 widens the two owner asks to the paraphrases Whisper also emits
 * (甚麼/什么, 眼/眼珠, optional final 的/呀/啊 and punctuation) instead of
 * matching only one exact full sentence.
 */

const END = '[\\s，,。.!！?？~～]*$';

const EYE_RESTORE = new RegExp(
  '^(?:你|妳)的?眼(?:睛|珠)?(?:是|係)?(?:什麼|什么|甚麼|甚麽|咩|乜)(?:顏|颜)?色'
  + '(?:的|嘅)?(?:呀|啊|呢|嗎|吗)?' + END,
);

const FAVORITE_RESTORE = new RegExp(
  '^(?:你|妳)(?:有冇|有沒有|有没有|有無|有无|有)?(?:喜歡|喜欢|鍾意|中意)'
  + '(?:哪個|哪个|邊個|边个)?(?:明星|歌手|藝人|艺人|偶像)'
  + '(?:(?:或者|或|同|和)(?:明星|歌手|藝人|艺人|偶像))?'
  + '(?:呀|啊|呢|嗎|吗)?' + END,
);

const PHRASES: ReadonlyArray<readonly [RegExp, string]> = [
  [EYE_RESTORE, '你隻眼係咩顏色？'],
  [FAVORITE_RESTORE, '你有冇喜歡邊個明星或者歌手？'],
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
