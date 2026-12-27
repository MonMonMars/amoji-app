// Rail-local copy for the numbered music rail (owner 2026-12-08).
//
// WHY THIS IS NOT IN lib/prefs.ts: that file is owned by the stale-prefs
// agent this round and was explicitly out of scope for this fix. These are
// four sentences that belong to ONE component, so they live next to it rather
// than in the shared StrKey table. Traditional Chinese (HK) for yue/zh.
//
// Rule from the owner's report: "Never ship a button that makes no sound and
// no explanation." Every string here exists to say WHY a tap is silent — a
// dance move by design, a dead provider, or a bed that failed to start.

import { fitUiScript } from './cjk-script';

export type MusicRailLang = 'en' | 'yue' | 'zh' | 'ja';

type Line = Record<MusicRailLang, string>;

const DANCE_NOTE: Line = {
  en: 'Dance move only — this button has no music of its own',
  yue: '淨係跳舞——呢個掣本身冇音樂',
  zh: '只是跳舞——这个按钮本身没有音乐',
  ja: 'ダンスのみ — このボタン自体の音楽はありません',
};

const FALLBACK_NOTE: Line = {
  en: 'Mixkit blocks the original preview (403). Playing the bundled bed "{bed}" instead.',
  yue: 'Mixkit 封鎖咗原本嗰段 preview（403），改播內置嘅「{bed}」。',
  zh: 'Mixkit 封锁了原本那段 preview（403），改播内置的「{bed}」。',
  ja: 'Mixkit が元のプレビューを遮断（403）。内蔵の「{bed}」を再生します。',
};

const FAILED_NOTE: Line = {
  en: 'That one cannot play right now — nothing was started. Try another number.',
  yue: '呢個而家播唔到——冇開始播任何嘢，揀第二個號碼試下。',
  zh: '这个现在播不了——没有开始播放任何东西，换一个号码试试。',
  ja: 'これは今再生できません — 何も開始していません。別の番号を試してください。',
};

const DANCE_ARIA: Line = {
  en: 'Dance only, no music',
  yue: '淨係跳舞，冇音樂',
  zh: '只是跳舞，没有音乐',
  ja: 'ダンスのみ、音楽なし',
};

const FALLBACK_ARIA: Line = {
  en: 'Mixkit preview blocked, plays bundled {bed}',
  yue: 'Mixkit 封鎖咗，改播內置「{bed}」',
  zh: 'Mixkit 封锁了，改播内置「{bed}」',
  ja: 'Mixkit 遮断のため内蔵「{bed}」を再生',
};

const DISMISS_ARIA: Line = {
  en: 'Dismiss notice',
  yue: '關閉提示',
  zh: '关闭提示',
  ja: '通知を閉じる',
};

function pick(line: Line, lang: MusicRailLang): string {
  return fitUiScript(line[lang] ?? line.en, lang);
}

function fill(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

/** "Dance only — this one has no music". */
export function railDanceNote(lang: MusicRailLang): string {
  return pick(DANCE_NOTE, lang);
}

/** Visible reason for a substituted listen row. */
export function railFallbackNote(lang: MusicRailLang, bed: string): string {
  return fill(pick(FALLBACK_NOTE, lang), { bed });
}

/** Visible reason when a bed could not be started at all. */
export function railFailedNote(lang: MusicRailLang): string {
  return pick(FAILED_NOTE, lang);
}

/** Short a11y suffix for a dance chip. */
export function railDanceAria(lang: MusicRailLang): string {
  return pick(DANCE_ARIA, lang);
}

/** Short a11y suffix for a listen chip that plays a bundled stand-in. */
export function railFallbackAria(lang: MusicRailLang, bed: string): string {
  return fill(pick(FALLBACK_ARIA, lang), { bed });
}

/** Accessible label for the music-rail notice close button (J-227). */
export function railNoticeDismissAria(lang: MusicRailLang): string {
  return pick(DISMISS_ARIA, lang);
}
