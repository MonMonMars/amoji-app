// Per-character Edge voice. Every roster id gets its own pitch/pace slot and
// the timbre rotates across the language's pool, so `(voice, pitch, pace)` —
// and the EFFECTIVE speaker after any held-back substitution — is unique per
// character. Cantonese still alternates both reachable female neurals (HiuGaai
// + HiuMaan); Japanese has one reachable female (Nanami; the pool refuses
// Aoi/Mayu) and one male (Keita), so its separation comes from the widened
// pitch/pace ladders (J-005: no wrapping for the real roster). When a list
// shrinks below the roster the cast wraps combinations and warns once instead
// of throwing: a voice pool must never make the app unbootable at module load.
// Web Speech uses the same pitch/pace.

import { CHARACTERS } from './prefs';
import type { VoiceLocale } from './voice-catalog';

export interface EdgeCastVoice {
  id: string;
  ssmlLang: string;
  /** SSML pitch fraction, and speechSynthesis pitch offset from ~1. */
  pitch: number;
  /** SSML rate fraction, and speechSynthesis rate offset from ~1. */
  rate: number;
}

interface PoolVoice {
  id: string;
  ssmlLang: string;
}

// Live consumer catalog (speech.platform.bing.com voices/list). Voices that
// are not on that list make the socket fail the whole line.
const POOLS: Record<VoiceLocale, { female: PoolVoice[]; male: PoolVoice[] }> = {
  yue: {
    female: [
      // Dropped 2026-12-01 with the second Cantonese female picker button.
      // Restored 2026-12-05 on owner decision after the 77-character roster
      // outgrew the single-HiuMaan pool (1 voice × 10 pitch × 5 pace = 50) and
      // threw at module load. Re-verified present and servable on the live
      // consumer list (speech.platform.bing.com/voices/list, HTTP 200, 315
      // voices) the day it was restored. HiuGaai sits first so the brighter
      // timbre anchors the alternating cast.
      { id: 'zh-HK-HiuGaaiNeural', ssmlLang: 'zh-HK' },
      { id: 'zh-HK-HiuMaanNeural', ssmlLang: 'zh-HK' },
    ],
    male: [
      { id: 'zh-HK-WanLungNeural', ssmlLang: 'zh-HK' },
    ],
  },
  zh: {
    female: [
      { id: 'zh-CN-XiaoxiaoNeural', ssmlLang: 'zh-CN' },
      { id: 'zh-CN-XiaoyiNeural', ssmlLang: 'zh-CN' },
      { id: 'zh-TW-HsiaoChenNeural', ssmlLang: 'zh-TW' },
      { id: 'zh-TW-HsiaoYuNeural', ssmlLang: 'zh-TW' },
      { id: 'zh-CN-liaoning-XiaobeiNeural', ssmlLang: 'zh-CN-liaoning' },
      { id: 'zh-CN-shaanxi-XiaoniNeural', ssmlLang: 'zh-CN-shaanxi' },
    ],
    male: [
      { id: 'zh-CN-YunjianNeural', ssmlLang: 'zh-CN' },
      { id: 'zh-CN-YunxiNeural', ssmlLang: 'zh-CN' },
      { id: 'zh-CN-YunyangNeural', ssmlLang: 'zh-CN' },
      { id: 'zh-CN-YunxiaNeural', ssmlLang: 'zh-CN' },
      // zh-TW-YunJheNeural is NOT in the free read-aloud pool (502 ×3 on
      // 2026-11-29). Casting a character to him would fail the whole line on
      // the neural tier and drop that character to a different voice.
    ],
  },
  ja: {
    female: [{ id: 'ja-JP-NanamiNeural', ssmlLang: 'ja-JP' }],
    male: [{ id: 'ja-JP-KeitaNeural', ssmlLang: 'ja-JP' }],
  },
  en: {
    female: [
      'en-US-JennyNeural',
      'en-GB-SoniaNeural',
      'en-US-AriaNeural',
      'en-AU-NatashaNeural',
      'en-US-AnaNeural',
      'en-GB-LibbyNeural',
      'en-US-MichelleNeural',
      'en-IN-NeerjaNeural',
      'en-US-EmmaNeural',
      'en-IE-EmilyNeural',
      'en-US-AvaNeural',
      'en-NZ-MollyNeural',
      'en-HK-YanNeural',
      'en-CA-ClaraNeural',
      'en-SG-LunaNeural',
      'en-ZA-LeahNeural',
      'en-PH-RosaNeural',
      'en-GB-MaisieNeural',
      'en-KE-AsiliaNeural',
      'en-NG-EzinneNeural',
      'en-TZ-ImaniNeural',
    ].map(voice),
    male: [
      'en-US-GuyNeural',
      'en-GB-RyanNeural',
      'en-US-ChristopherNeural',
      'en-HK-SamNeural',
      'en-US-EricNeural',
      'en-AU-WilliamMultilingualNeural',
      'en-US-AndrewNeural',
      'en-GB-ThomasNeural',
      'en-US-BrianNeural',
      'en-IE-ConnorNeural',
      'en-US-RogerNeural',
      'en-US-SteffanNeural',
      // en-IN-PrabhatNeural removed 2026-12-13 (J-106). It was listed here but
      // the server refuses it (`502 / upstream closed 1006`, 4 attempts,
      // 2026-12-07 — see voice-catalog.ts, shipping:false), and it was harmless
      // only while the male cast was 7: `assign` walks the pool in sorted-id
      // order, so nobody ever reached index 12. Growing the male cast to 16
      // (badges 88–98) pushed a real character onto it, which would have failed
      // that line on the neural tier. A pool must only hold servable voices.
      'en-CA-LiamNeural',
      'en-NZ-MitchellNeural',
      'en-SG-WayneNeural',
      'en-ZA-LukeNeural',
      'en-PH-JamesNeural',
      'en-KE-ChilembaNeural',
      'en-NG-AbeoNeural',
      'en-TZ-ElimuNeural',
    ].map(voice),
  },
};

function voice(id: string): PoolVoice {
  const parts = id.split('-');
  const ssmlLang = parts[0] === 'zh' && (parts[2] === 'liaoning' || parts[2] === 'shaanxi')
    ? `${parts[0]}-${parts[1]}-${parts[2]}`
    : `${parts[0]}-${parts[1]}`;
  return { id, ssmlLang };
}

// Pitch stays on the character's side of neutral. A positive lift on a male
// neural (WanLung especially) reads as female; a deep drop on a female neural
// reads as male. Pace still separates people who share one voice.
//
// CAPACITY (2026-12-13, J-108; widened 2026-12-30, J-005): the roster holds 119
// females and 56 males, including ONE reachable Japanese female (Nanami) and ONE
// Japanese male (Keita). Every character owns its own pitch/pace slot,
// independent of timbre rotation, so capacity is the ladder square itself:
// 13 x 11 = 143 female slots and 8 x 9 = 72 male slots. That covers 119/56 with
// headroom and no wrapping — and because the slot is unique per character, a
// held-back timbre substitution (HiuGaai → HiuMaan, J-127) cannot make two
// characters share a pitch/pace signature either. Every value stays on the right
// side of neutral: nothing below 0 for a female, nothing above 0 for a male, and
// no male pitch below -0.14 (the deepest value that ever shipped).
const FEMALE_PITCH = [0, 0.04, 0.08, 0.06, 0.1, 0.12, 0.02, 0.14, 0.16, 0.18, 0.2, 0.22, 0.24];
const FEMALE_RATE = [0, 0.04, -0.04, 0.08, -0.06, 0.02, 0.06, -0.02, 0.1, -0.08, -0.1];
const MALE_PITCH = [0, -0.04, -0.08, -0.06, -0.1, -0.12, -0.02, -0.14];
const MALE_RATE = [0, -0.04, 0.04, -0.06, 0.06, -0.02, 0.02, -0.08, 0.08];

interface Combo {
  pitch: number;
  rate: number;
}

function squareCombos(
  pitchN: number,
  rateN: number,
  pitches: readonly number[],
  rates: readonly number[],
): Combo[] {
  const out: Combo[] = [];
  for (let r = 0; r < rateN; r++) {
    for (let p = 0; p < pitchN; p++) out.push({ pitch: pitches[p]!, rate: rates[r]! });
  }
  return out;
}

/**
 * The smallest pitch × pace square that covers `count` characters.
 * Timbre rotation is separate: every character owns one combo index, so no two
 * characters share a pitch/pace signature even when two timbres collapse into
 * one effective speaker. If even the whole table falls short it returns the
 * whole table and the caller wraps. This must never throw: a shrunken voice
 * list has to degrade, not take the app down at module load.
 */
function combosFor(
  count: number,
  pitches: readonly number[],
  rates: readonly number[],
): Combo[] {
  for (let rateN = 1; rateN <= rates.length; rateN++) {
    for (let pitchN = 1; pitchN <= pitches.length; pitchN++) {
      if (pitchN * rateN >= count) {
        return squareCombos(pitchN, rateN, pitches, rates);
      }
    }
  }
  return squareCombos(pitches.length, rates.length, pitches, rates);
}

/** One warning per degraded cast — never one per character. */
function warnShortfall(label: string, count: number, slots: number): void {
  console.warn(
    `edge cast: ${count} ${label} characters but only ${slots} pitch/pace slots — wrapping combinations instead of failing.`,
  );
}

function assign(
  ids: readonly string[],
  pool: readonly PoolVoice[],
  pitches: readonly number[],
  rates: readonly number[],
  label: string,
): Map<string, EdgeCastVoice> {
  const map = new Map<string, EdgeCastVoice>();
  if (ids.length === 0) return map;
  if (pool.length === 0 || pitches.length === 0 || rates.length === 0) {
    warnShortfall(label, ids.length, 0);
    return map;
  }
  const combos = combosFor(ids.length, pitches, rates);
  const slots = combos.length;
  if (ids.length > slots) warnShortfall(label, ids.length, slots);
  ids.forEach((id, i) => {
    const picked = pool[i % pool.length]!;
    // One combo index per character. The timbre rotates for variety but never
    // carries uniqueness, so two characters can never share a slot even if a
    // held-back timbre is substituted (J-127). `% combos.length` is the
    // degradation: wrap cyclically only when the ladder itself is too small.
    const combo = combos[i % combos.length] ?? { pitch: 0, rate: 0 };
    map.set(id, { id: picked.id, ssmlLang: picked.ssmlLang, pitch: combo.pitch, rate: combo.rate });
  });
  return map;
}

/**
 * Pure cast builder behind the female cast table below. Exported so a test can
 * prove a deliberately tiny pool still yields a complete cast instead of
 * throwing.
 */
export function buildEdgeCast(
  ids: readonly string[],
  pool: readonly { id: string; ssmlLang: string }[],
  pitches: readonly number[],
  rates: readonly number[],
  label = 'roster',
): Map<string, EdgeCastVoice> {
  return assign(ids, pool, pitches, rates, label);
}

const FEMALE_IDS = CHARACTERS.filter((c) => c.gender === 'female').map((c) => c.id).sort();
const MALE_IDS = CHARACTERS.filter((c) => c.gender === 'male').map((c) => c.id).sort();

// WanLung is the only male Cantonese neural. Positive pitch lifts him into
// a female range, so male slots stay at or below his natural pitch.
//
// CAPACITY (2026-12-13, J-108; widened 2026-12-30, J-005): the roster now holds
// 56 males and one male Cantonese voice, so 6 pitch x 6 pace = 36 signatures
// could not cover them — two men would have shared a sound. 8 x 9 = 72 keeps
// every male distinct while staying inside the shipped range: no pitch below
// -0.14 (the deepest value that ever shipped) and no pace below +0.02 (the
// J-106 conversational floor).
const YUE_MALE_PITCH = [0, -0.02, -0.04, -0.06, -0.08, -0.1, -0.12, -0.14];
// WanLung is naturally unhurried; negative SSML rate deltas made male 廣東話
// feel sluggish vs female HiuMaan. Keep spread for cast separation.
const YUE_MALE_RATE = [0.06, 0.02, 0.1, 0.04, 0.12, 0.08, 0.14, 0.16, 0.18];

function assignTuned(
  ids: readonly string[],
  pool: readonly PoolVoice[],
  pitches: readonly number[],
  rates: readonly number[],
  label: string,
): Map<string, EdgeCastVoice> {
  const map = new Map<string, EdgeCastVoice>();
  if (ids.length === 0) return map;
  if (pool.length === 0 || pitches.length === 0 || rates.length === 0) {
    warnShortfall(label, ids.length, 0);
    return map;
  }
  const slots = pool.length * pitches.length * rates.length;
  if (ids.length > slots) warnShortfall(label, ids.length, slots);
  ids.forEach((id, i) => {
    const picked = pool[i % pool.length]!;
    map.set(id, {
      id: picked.id,
      ssmlLang: picked.ssmlLang,
      pitch: pitches[i % pitches.length]!,
      rate: rates[Math.floor(i / pitches.length) % rates.length]!,
    });
  });
  return map;
}

const CAST: Record<VoiceLocale, Map<string, EdgeCastVoice>> = {
  yue: merge(assign(FEMALE_IDS, POOLS.yue.female, FEMALE_PITCH, FEMALE_RATE, 'yue female'), assignTuned(MALE_IDS, POOLS.yue.male, YUE_MALE_PITCH, YUE_MALE_RATE, 'yue male')),
  zh: merge(assign(FEMALE_IDS, POOLS.zh.female, FEMALE_PITCH, FEMALE_RATE, 'zh female'), assign(MALE_IDS, POOLS.zh.male, MALE_PITCH, MALE_RATE, 'zh male')),
  ja: merge(assign(FEMALE_IDS, POOLS.ja.female, FEMALE_PITCH, FEMALE_RATE, 'ja female'), assign(MALE_IDS, POOLS.ja.male, MALE_PITCH, MALE_RATE, 'ja male')),
  en: merge(assign(FEMALE_IDS, POOLS.en.female, FEMALE_PITCH, FEMALE_RATE, 'en female'), assign(MALE_IDS, POOLS.en.male, MALE_PITCH, MALE_RATE, 'en male')),
};

function merge(a: Map<string, EdgeCastVoice>, b: Map<string, EdgeCastVoice>): Map<string, EdgeCastVoice> {
  return new Map([...a, ...b]);
}

function asLocale(locale: string): VoiceLocale {
  return locale === 'yue' || locale === 'zh' || locale === 'ja' || locale === 'en' ? locale : 'en';
}

/** Roster character → Edge voice for this app language. Null for legacy ids. */
export function edgeCastVoice(characterId: string, locale: string): EdgeCastVoice | null {
  return CAST[asLocale(locale)].get(characterId) ?? null;
}

export function edgeCastRoster(): readonly { id: string; gender: 'female' | 'male' }[] {
  return CHARACTERS.map((c) => ({ id: c.id, gender: c.gender }));
}
