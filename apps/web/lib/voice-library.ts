// The voice library the owner already owns — and the decision about which of
// it the picker is allowed to offer.
//
// Owner, 2026-12-13 (verbatim), when asked whether more distinct voices would
// help now that the Cantonese female side narrows to one active voice:
//
//   「yes, I would Like more choices, please try to use the voices in our
//     library first, we found alot in our library」
//
// LIBRARY FIRST (J-128). `voice-catalog.ts` is that library. It holds 111
// entries: 57 shipping Edge neural ids, 20 installed-OS name hints, and 34
// rows that cannot play at all (no weights in this repo, or an id the free
// read-aloud pool refuses). Before J-128 the picker offered 17 of the 57 Edge
// ids and capped the row at three per gender, so 40 real, relay-proven Edge
// speakers sat in the catalogue with no button. This module names those 40 —
// nothing else. No new engine, no new dependency, no invented id.
//
// WHY THESE 40 AND NO OTHERS. Every entry here has a committed render in
// `tests/fixtures/voice-audio-fingerprints.json` (2026-12-07, through the real
// relay) and is pairwise-distinct from every other render at the audit's
// duplicate threshold (0.12). That is the same evidence rule 3 is enforced
// with, so an appended button can never be "another name for the same woman".
// The 10 shipping:false Edge rows are NOT here: the pool refused them
// (502 / `1007 Unsupported voice`) or they are the *Multilingual twin of an
// id already offered, and a button the endpoint refuses falls back to the
// locale default — the exact "many buttons, one sound" bug.
//
// NUMBERING — append only, never renumber. `n` is the per-language number the
// owner reads (`#12`). Everything that shipped before J-128 keeps its number:
// the Google grid (#1..#3), the Mandarin relay female Xiaoyi (#3), and the
// relay males (#4..#6 in Mandarin and English, #3 Cantonese, #2 Japanese).
// These entries continue from there per language:
//
//   zh  #7 HsiaoYu  #8 Xiaobei  #9 Xiaoni  #10 Yunxia
//   en  #7..#25 the nineteen extra women, #26..#42 the seventeen extra men
//   yue — none: the free pool serves exactly HiuMaan, HiuGaai, WanLung
//   ja  — none: the pool serves exactly Nanami, Keita (Aoi/Mayu/Daichi/Naoki
//           all answer 502, catalogued shipping:false)
//
// The Cantonese and Japanese rows therefore stay short. That is the honest
// ceiling, not an omission: a third Cantonese Edge woman does not exist in the
// free pool, and the only other Cantonese speakers on a device are the OS tier
// (`Sin-ji`, `粤語`, Windows `Tracy`) which Settings already offers as
// tap-to-pin rows. Adding model weights or accepting a paid/extra Edge voice
// is the only way to go past that — both were declined by the owner.

import type { StrKey } from './prefs';
import type { VoiceGender, VoiceLocale } from './voice-catalog';

export interface LibraryVoice {
  locale: VoiceLocale;
  gender: VoiceGender;
  /** Real Edge neural short name, already `shipping: true` in voice-catalog. */
  edgeVoiceId: string;
  /** Frozen per-language number. Never reused, never renumbered. */
  n: number;
  /** Localized region label — the same keys the rest of the picker uses. */
  labelKey: StrKey;
  /** The speaker's own name. A proper noun, so it is not translated. */
  name: string;
  /**
   * True when the speaker is real and distinct but a poor fit for an adult
   * companion (the catalog's own "child-like / cartoon" notes). Offered so the
   * owner can judge on the phone; flagged here so nobody calls it a defect.
   */
  weak?: boolean;
  /** The catalogue's own note — what distinguishes this speaker. */
  note: string;
}

/**
 * The 40 library voices J-128 exposes, in numbering order. Append-only: add a
 * row with the next free `n`, never move an existing one.
 */
export const VOICE_LIBRARY: readonly LibraryVoice[] = [
  // ── Mandarin (zh) — every shipping Edge female/male the picker did not show.
  { locale: 'zh', gender: 'female', edgeVoiceId: 'zh-TW-HsiaoYuNeural', n: 7, labelKey: 'voiceRegionTaiwan', name: 'HsiaoYu', note: 'Taiwan Mandarin female peer.' },
  { locale: 'zh', gender: 'female', edgeVoiceId: 'zh-CN-liaoning-XiaobeiNeural', n: 8, labelKey: 'voiceRegionLiaoning', name: 'Xiaobei', note: 'Liaoning female. Distinct from Xiaoxiao.' },
  { locale: 'zh', gender: 'female', edgeVoiceId: 'zh-CN-shaanxi-XiaoniNeural', n: 9, labelKey: 'voiceRegionShaanxi', name: 'Xiaoni', note: 'Shaanxi female. Distinct from Xiaoyi.' },
  { locale: 'zh', gender: 'male', edgeVoiceId: 'zh-CN-YunxiaNeural', n: 10, labelKey: 'voiceRegionMandarin', name: 'Yunxia', weak: true, note: 'Mandarin male, cartoon/cute. Listed for the bake-off.' },

  // ── English (en) — the nineteen extra women, then the seventeen extra men.
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-US-AriaNeural', n: 7, labelKey: 'voiceRegionUs', name: 'Aria', note: 'English female. Research default peer; Jenny stays the unwired fallback.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-US-AvaNeural', n: 8, labelKey: 'voiceRegionUs', name: 'Ava', note: 'English female peer.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-US-EmmaNeural', n: 9, labelKey: 'voiceRegionUs', name: 'Emma', note: 'English female peer.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-US-MichelleNeural', n: 10, labelKey: 'voiceRegionUs', name: 'Michelle', note: 'English female.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-US-AnaNeural', n: 11, labelKey: 'voiceRegionUs', name: 'Ana', weak: true, note: 'English female, cartoon/cute and often child-like. Listed for the bake-off.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-GB-LibbyNeural', n: 12, labelKey: 'voiceRegionUk', name: 'Libby', note: 'British female peer.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-IN-NeerjaNeural', n: 13, labelKey: 'voiceRegionIn', name: 'Neerja', note: 'Indian English female.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-IN-NeerjaExpressiveNeural', n: 14, labelKey: 'voiceRegionIn', name: 'Neerja (expressive)', note: 'Indian English female, expressive register. Distinct from Neerja.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-IE-EmilyNeural', n: 15, labelKey: 'voiceRegionIe', name: 'Emily', note: 'Irish female.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-NZ-MollyNeural', n: 16, labelKey: 'voiceRegionNz', name: 'Molly', note: 'New Zealand female.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-HK-YanNeural', n: 17, labelKey: 'voiceRegionHkEn', name: 'Yan', note: 'Hong Kong English female.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-CA-ClaraNeural', n: 18, labelKey: 'voiceRegionCa', name: 'Clara', note: 'Canadian female.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-SG-LunaNeural', n: 19, labelKey: 'voiceRegionSg', name: 'Luna', note: 'Singapore female.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-ZA-LeahNeural', n: 20, labelKey: 'voiceRegionZa', name: 'Leah', note: 'South African female.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-PH-RosaNeural', n: 21, labelKey: 'voiceRegionPh', name: 'Rosa', note: 'Philippine English female.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-GB-MaisieNeural', n: 22, labelKey: 'voiceRegionUk', name: 'Maisie', weak: true, note: 'British female, child-like.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-KE-AsiliaNeural', n: 23, labelKey: 'voiceRegionKe', name: 'Asilia', note: 'Kenyan female.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-NG-EzinneNeural', n: 24, labelKey: 'voiceRegionNg', name: 'Ezinne', note: 'Nigerian female.' },
  { locale: 'en', gender: 'female', edgeVoiceId: 'en-TZ-ImaniNeural', n: 25, labelKey: 'voiceRegionTz', name: 'Imani', note: 'Tanzanian female.' },

  { locale: 'en', gender: 'male', edgeVoiceId: 'en-US-AndrewNeural', n: 26, labelKey: 'voiceRegionUs', name: 'Andrew', note: 'English male peer.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-US-BrianNeural', n: 27, labelKey: 'voiceRegionUs', name: 'Brian', note: 'English male peer.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-US-ChristopherNeural', n: 28, labelKey: 'voiceRegionUs', name: 'Christopher', note: 'English male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-US-EricNeural', n: 29, labelKey: 'voiceRegionUs', name: 'Eric', note: 'English male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-US-RogerNeural', n: 30, labelKey: 'voiceRegionUs', name: 'Roger', note: 'English male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-US-SteffanNeural', n: 31, labelKey: 'voiceRegionUs', name: 'Steffan', note: 'English male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-HK-SamNeural', n: 32, labelKey: 'voiceRegionHkEn', name: 'Sam', note: 'Hong Kong English male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-GB-ThomasNeural', n: 33, labelKey: 'voiceRegionUk', name: 'Thomas', note: 'British male peer.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-IE-ConnorNeural', n: 34, labelKey: 'voiceRegionIe', name: 'Connor', note: 'Irish male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-CA-LiamNeural', n: 35, labelKey: 'voiceRegionCa', name: 'Liam', note: 'Canadian male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-NZ-MitchellNeural', n: 36, labelKey: 'voiceRegionNz', name: 'Mitchell', note: 'New Zealand male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-SG-WayneNeural', n: 37, labelKey: 'voiceRegionSg', name: 'Wayne', note: 'Singapore male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-ZA-LukeNeural', n: 38, labelKey: 'voiceRegionZa', name: 'Luke', note: 'South African male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-PH-JamesNeural', n: 39, labelKey: 'voiceRegionPh', name: 'James', note: 'Philippine English male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-KE-ChilembaNeural', n: 40, labelKey: 'voiceRegionKe', name: 'Chilemba', note: 'Kenyan male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-NG-AbeoNeural', n: 41, labelKey: 'voiceRegionNg', name: 'Abeo', note: 'Nigerian male.' },
  { locale: 'en', gender: 'male', edgeVoiceId: 'en-TZ-ElimuNeural', n: 42, labelKey: 'voiceRegionTz', name: 'Elimu', note: 'Tanzanian male.' },
];

/** Library rows for one language and gender, in numbering order. */
export function libraryVoicesFor(
  locale: VoiceLocale,
  gender: VoiceGender,
): readonly LibraryVoice[] {
  return VOICE_LIBRARY.filter((v) => v.locale === locale && v.gender === gender);
}

/** The library row behind an Edge id, or undefined when the id is not one of these. */
export function libraryVoiceById(edgeVoiceId: string): LibraryVoice | undefined {
  return VOICE_LIBRARY.find((v) => v.edgeVoiceId === edgeVoiceId);
}

/** True for a speaker an adult companion may sound odd with (catalog notes). */
export function libraryVoiceIsWeak(edgeVoiceId: string): boolean {
  return libraryVoiceById(edgeVoiceId)?.weak === true;
}
