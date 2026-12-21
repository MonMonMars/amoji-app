/**
 * J-200 — one plain refusal line per selected language.
 *
 * Owner Pixel (2026-12-21 21:12 HKT):
 *   「If you don’t want to tell the size or height of the character, you can
 *   simply said I don’t want to answer. No need to twist the question and
 *   answer.」
 *
 * When a character refuses a profile question (sexual body-part measurements,
 * a kept secret, or any field the character declines), the reply is this
 * short line and nothing else — no twisted question, no "software companion /
 * no body" excuse, no topic change.
 */

export type ProfileLang = 'en' | 'yue' | 'zh' | 'ja';

export const PROFILE_REFUSAL: Readonly<Record<ProfileLang, string>> = {
  yue: '我唔想答呢個問題。',
  zh: '我不想回答這個問題。',
  ja: 'この質問には答えたくありません。',
  en: 'I don’t want to answer that.',
};

export function profileLang(lang?: string): ProfileLang {
  return lang === 'zh' || lang === 'ja' || lang === 'en' ? lang : 'yue';
}

export function profileRefusalLine(lang?: string): string {
  return PROFILE_REFUSAL[profileLang(lang)];
}

/** Alias used by reply guards: the one plain refusal line for this language. */
export function plainProfileRefusal(lang?: string): string {
  return profileRefusalLine(lang);
}
