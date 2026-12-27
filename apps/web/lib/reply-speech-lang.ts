// J-226 — the spoken language of a reply follows the reply's own script.
//
// Owner report (Pixel, 2026-12-27, Cantonese chat room as 岡本 麻由):
// typed 「はじめましてよろしくお願いします。」; the model answered in Japanese
// (「はじめまして よろしくお願いします！」) and the bubble showed it, but there was
// NO voice at all.
//
// Root cause: `speak()`/`performSpeak()` derived the TTS language and the
// J-213 voice identity from the ROOM language (`yue`). The character's
// Cantonese identity (Edge zh-HK-HiuMaanNeural / gTTS tl=yue) cannot speak
// kana: the Edge relay answers 502 for a kana-only clause, and once that
// Cantonese identity had pinned the Edge tier on an earlier turn, J-213's
// fail-closed rule (`if (pinnedVoiceTier(voiceIdentity)) settle()`) turned the
// failed Japanese line into silence. gTTS tl=yue reading kana is wrong too.
//
// Kana is unambiguous. A line containing Japanese kana is spoken with the
// Japanese TTS chain and with that character's own Japanese identity
// (`resolveVoiceLockIdentity(characterId, 'ja', effectiveVoiceChoiceId('ja',
// characterId))`) — one voice per character per language, stable across turns,
// independent of the room-language tier pin. Every other line keeps the room
// language exactly as before (Cantonese/Chinese/English share Han/Latin script,
// so the room selection stays in charge there).

import type { Lang } from './prefs';

/**
 * Hiragana / katakana (incl. halfwidth katakana), excluding the katakana
 * middle dot (・) and long-vowel mark (ー), which also appear in non-Japanese
 * text and must not flip a Cantonese/English line into Japanese.
 */
const JAPANESE_KANA_RE =
  /[\u3041-\u3096\u309D-\u309F\u30A1-\u30FA\u30FD-\u30FF\u31F0-\u31FF\uFF66-\uFF9D]/u;

/** True when `text` contains at least one Japanese kana character. */
export function hasJapaneseKana(text: string): boolean {
  return JAPANESE_KANA_RE.test(String(text ?? ''));
}

/**
 * Language a spoken line must be synthesized in.
 *
 * - Room `ja`: Japanese (unchanged).
 * - Any text with kana in any room: Japanese — kana cannot be spoken by the
 *   Cantonese/Mandarin/English voices and must never fall through to silence.
 * - Everything else: the room language, exactly as before.
 */
export function replySpeechLang(text: string, roomLang: Lang): Lang {
  if (roomLang === 'ja') return 'ja';
  if (hasJapaneseKana(text)) return 'ja';
  return roomLang;
}
