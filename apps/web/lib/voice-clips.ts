// Short greeting and emotion clips.
// Laugh / smile / giggle / wow / um / oh / ha are recorded human bursts
// (public/voice-clips/CREDITS.md). Live TTS must not synthesize those leads.
// Hello, nice-to-meet-you, hi-hi, my-pleasure, and the longer
// "let me think / let me search" lines stay spoken clips.
// Files: public/voice-clips/{yue|zh|ja|en}/{female|male}/{kind}.mp3
// Spoken lines only: apps/web/scripts/gen-voice-clips.py
// Sources and licenses: public/voice-clips/ATTRIBUTION.md
// The mapped library also keeps extra takes (anime laughs, sighs) and a
// universal/ folder. Chat leads still use the seven canonical names.

import { stripBasePath } from './asset';
import {
  cmaCodeFromPath,
  cmaReactionPath,
  pickWantedCmaReactionPath,
  pokeReactionTake,
  skippedCmaReactionCodes,
} from './cma-reaction-gallery';
import { POKE_VOICE_DEFAULT_FAMILY } from './poke-speech';
import { isOwnerPickerDeleted } from './owner-picker-decisions';
import { ownerPokeVoicePath } from './poke-voice-picker';

export const VOICE_CLIP_LANGS = ['yue', 'zh', 'ja', 'en'] as const;
export type VoiceClipLang = (typeof VOICE_CLIP_LANGS)[number];
export const VOICE_CLIP_GENDERS = ['female', 'male'] as const;
export type VoiceClipGender = (typeof VOICE_CLIP_GENDERS)[number];

/** Recorded vocal bursts. These replace live TTS of the same sounds. */
export const BURST_CLIP_KINDS = [
  'laugh', 'smile', 'giggle', 'wow', 'um', 'oh', 'ha',
  // J-214: additional emotion-express bursts (per locale/gender MP3s).
  'chuckle', 'gasp', 'aww', 'sigh', 'think',
] as const;
export type BurstClipKind = (typeof BURST_CLIP_KINDS)[number];
/** Vocal bursts plus the search loading line (think is a burst now). */
export const EMOTION_CLIP_KINDS = [...BURST_CLIP_KINDS, 'search'] as const;
/** Lines played when a character or a TTS button is pressed. Rotates. */
export const GREETING_CLIP_KINDS = ['hello', 'nice', 'hihi', 'pleasure'] as const;
export const VOICE_CLIP_KINDS = [...EMOTION_CLIP_KINDS, ...GREETING_CLIP_KINDS] as const;
export type EmotionClipKind = (typeof EMOTION_CLIP_KINDS)[number];
export type GreetingClipKind = (typeof GREETING_CLIP_KINDS)[number];
export type VoiceClipKind = (typeof VOICE_CLIP_KINDS)[number];

export const GREETING_TEXT: Record<VoiceClipLang, Record<GreetingClipKind, string>> = {
  en: {
    hello: 'Hello!',
    nice: 'Nice to meet you.',
    hihi: 'Hi hi!',
    pleasure: 'My pleasure.',
  },
  yue: {
    hello: 'Hello！',
    nice: '好開心認識你。',
    hihi: '嗨嗨！',
    pleasure: '唔使客氣。',
  },
  zh: {
    hello: 'Hello！',
    nice: '很高興認識你。',
    hihi: '嗨嗨！',
    pleasure: '不客氣。',
  },
  ja: {
    hello: 'こんにちは！',
    nice: 'はじめまして。',
    hihi: 'やあやあ！',
    pleasure: 'どういたしまして。',
  },
};

/**
 * Short TTS lines for character / voice / language card taps on select + settings.
 * Separate from GREETING_CLIP_KINDS (those map to recorded MP3s). Rotates so
 * successive presses do not always say the same Hello.
 */
export const CARD_GREET_PHRASES: Record<VoiceClipLang, readonly string[]> = {
  en: ['Hi!', 'Hello!', 'Hey!', 'Good to see you!', 'Nice to meet you!'],
  yue: ['哈囉！', 'Hello！', '你好！', '好開心見到你！', '嗨！'],
  zh: ['你好！', 'Hello！', '嗨！', '很高興見到你！', '哈囉！'],
  ja: ['こんにちは！', 'やあ！', 'どうも！', '元気？', 'はじめまして！'],
};

/** Longer loading lines. Short waits stay on um / ha. */
export const FILLER_CLIP_TEXT: Record<VoiceClipLang, { think: string; search: string }> = {
  en: { think: 'um…… let me think.', search: 'um…… let me search the web.' },
  yue: { think: '嗯……等我諗下。', search: '嗯……等我上網搵下。' },
  zh: { think: '嗯……讓我再想想。', search: '嗯……讓我上網查一下。' },
  ja: { think: 'うーん……考えさせて。', search: 'うーん……ネットで調べるね。' },
};

/** True for recorded vocal bursts (laugh / smile / giggle / wow / um / oh / ha / chuckle / gasp / aww / sigh / think). Search stays a line. */
export function burstSkipsTts(kind: EmotionClipKind | null): boolean {
  return kind !== null && (BURST_CLIP_KINDS as readonly string[]).includes(kind);
}

export const CLIP_FOLDERS = ['yue', 'zh', 'ja', 'en', 'universal'] as const;
export type ClipFolder = (typeof CLIP_FOLDERS)[number];

/** Preview list for the select board. Canonical seven first, then extra takes. */
export const CLIP_LIBRARY = {
  yue: {
    female: ['laugh.mp3', 'smile.mp3', 'giggle.mp3', 'wow.mp3', 'um.mp3', 'oh.mp3', 'ha.mp3'],
    male: ['laugh.mp3', 'smile.mp3', 'giggle.mp3', 'wow.mp3', 'um.mp3', 'oh.mp3', 'ha.mp3'],
  },
  zh: {
    female: ['laugh.mp3', 'smile.mp3', 'giggle.mp3', 'wow.mp3', 'um.mp3', 'oh.mp3', 'ha.mp3', 'giggle_craig.mp3'],
    male: ['laugh.mp3', 'smile.mp3', 'giggle.mp3', 'wow.mp3', 'um.mp3', 'oh.mp3', 'ha.mp3'],
  },
  ja: {
    female: ['laugh.mp3', 'smile.mp3', 'giggle.mp3', 'wow.mp3', 'um.mp3', 'oh.mp3', 'ha.mp3', 'giggle_anime1.mp3', 'ha_anime.mp3', 'laugh_anime1.mp3', 'laugh_anime2.mp3', 'laugh_tts.mp3', 'oh_anime.mp3', 'oh_rpg.mp3', 'sigh.mp3', 'um_tts.mp3', 'wow_tts.mp3'],
    male: ['laugh.mp3', 'smile.mp3', 'giggle.mp3', 'wow.mp3', 'um.mp3', 'oh.mp3', 'ha.mp3'],
  },
  en: {
    female: ['laugh.mp3', 'smile.mp3', 'giggle.mp3', 'wow.mp3', 'um.mp3', 'oh.mp3', 'ha.mp3', 'laugh_oga.mp3', 'laugh_reitanna.mp3', 'wow_alt.mp3', 'wow_mixkit.mp3'],
    male: ['laugh.mp3', 'smile.mp3', 'giggle.mp3', 'wow.mp3', 'um.mp3', 'oh.mp3', 'ha.mp3', 'ha_effort.mp3', 'oh_tts.mp3', 'sigh.mp3', 'um_tts.mp3', 'wow_tts.mp3', 'wow_woven.mp3'],
  },
  universal: {
    female: ['laugh.mp3', 'smile.mp3', 'giggle.mp3', 'wow.mp3', 'um.mp3', 'oh.mp3', 'ha.mp3', 'giggle_en.mp3', 'giggle_group.mp3', 'ha_rpg.mp3', 'hehe.mp3', 'huh.mp3', 'laugh_anime.mp3', 'sigh.mp3', 'wow_mixkit.mp3', 'wow_reitanna.mp3', 'wow_woven.mp3', 'haha.mp3', 'hmm.mp3', 'ouch.mp3', 'yelp.mp3', 'hiccup.mp3'],
    male: ['laugh.mp3', 'wow.mp3', 'oh.mp3', 'ha.mp3', 'sigh.mp3', 'um.mp3', 'haha.mp3', 'hmm.mp3', 'ouch.mp3', 'yelp.mp3', 'yawn.mp3'],
  },
} as const;

export function clipLibraryFile(folder: ClipFolder, gender: VoiceClipGender, file: string): string | null {
  const list = CLIP_LIBRARY[folder][gender] as readonly string[];
  if (!list.includes(file)) return null;
  return `/voice-clips/${folder}/${gender}/${file}`;
}

export interface ClipLibraryEntry {
  /** 1-based index in CLIP_LIBRARY flatten order (yue→zh→ja→en→universal × F→M). */
  id: number;
  folder: ClipFolder;
  gender: VoiceClipGender;
  file: string;
  path: string;
}

/** Flatten CLIP_LIBRARY in SoT order. SFX numbers use this, not filesystem sort. */
export function listClipLibrary(): ClipLibraryEntry[] {
  const out: ClipLibraryEntry[] = [];
  let id = 1;
  for (const folder of CLIP_FOLDERS) {
    for (const gender of VOICE_CLIP_GENDERS) {
      for (const file of CLIP_LIBRARY[folder][gender] as readonly string[]) {
        out.push({
          id,
          folder,
          gender,
          file,
          path: `/voice-clips/${folder}/${gender}/${file}`,
        });
        id += 1;
      }
    }
  }
  return out;
}

const CLIP_BY_PATH = new Map(listClipLibrary().map((e) => [e.path, e]));

/** CLIP_LIBRARY # for a path, or null if the file is outside the library. */
export function clipLibraryId(path: string): number | null {
  return CLIP_BY_PATH.get(stripBasePath(path))?.id ?? null;
}

/** Path for CLIP_LIBRARY #N (1–110), or null. */
export function clipLibraryPath(id: number): string | null {
  if (!Number.isInteger(id) || id < 1) return null;
  return listClipLibrary()[id - 1]?.path ?? null;
}

/** CLIP_LIBRARY # for a folder/gender/file row shown in the select board. */
export function clipLibraryIdFor(folder: ClipFolder, gender: VoiceClipGender, file: string): number | null {
  return clipLibraryId(`/voice-clips/${folder}/${gender}/${file}`);
}

/** laugh.mp3 and laugh_anime.mp3 both belong to laugh. hehe → giggle, huh → um.
 * r282 aliases: haha → laugh (CMA00102/CMA00118), hmm → um (CMA00111/CMA00122). */
export function emotionKindForFile(file: string): BurstClipKind | 'sigh' | null {
  const stem = file.replace(/\.mp3$/i, '').toLowerCase();
  if (stem === 'haha' || stem.startsWith('haha_')) return 'laugh';
  if (stem === 'hmm' || stem.startsWith('hmm_')) return 'um';
  if (stem === 'hehe' || stem.startsWith('hehe_')) return 'giggle';
  if (stem === 'huh' || stem.startsWith('huh_')) return 'um';
  if (stem === 'sigh' || stem.startsWith('sigh_')) return 'sigh';
  for (const kind of BURST_CLIP_KINDS) {
    if (stem === kind || stem.startsWith(`${kind}_`)) return kind;
  }
  return null;
}

/** Visible pill text. Takes stay distinct; nothing is labeled only "Universal". */
export function clipButtonLabel(lang: string, file: string): string {
  const stem = file.replace(/\.mp3$/i, '');
  const kind = emotionKindForFile(file);
  const burst = kind && (BURST_CLIP_KINDS as readonly string[]).includes(kind)
    ? BURST_CLIP_LABEL[clipLang(lang)][kind as BurstClipKind]
    : null;
  if (burst && stem.toLowerCase() === kind) return burst;
  if (burst) {
    const take = stem.replace(new RegExp(`^${kind}_`, 'i'), '').replace(/_/g, ' ');
    return take ? `${burst} · ${take}` : burst;
  }
  if (kind === 'sigh') {
    const take = stem.replace(/^sigh_?/i, '').replace(/_/g, ' ');
    return take ? `Sigh · ${take}` : 'Sigh';
  }
  return stem.replace(/_/g, ' ');
}

export const BURST_CLIP_LABEL: Record<VoiceClipLang, Record<BurstClipKind, string>> = {
  en: {
    laugh: 'Laugh', smile: 'Smile', giggle: 'Giggle', wow: 'Wow', um: 'Um', oh: 'Oh', ha: 'Ha',
    chuckle: 'Chuckle', gasp: 'Gasp', aww: 'Aww', sigh: 'Sigh', think: 'Think',
  },
  yue: {
    laugh: '大笑', smile: '微笑', giggle: '嘻嘻', wow: '哇', um: '嗯', oh: '哦', ha: '哈',
    chuckle: '輕笑', gasp: '倒抽一口氣', aww: '哎呀', sigh: '嘆氣', think: '諗緊',
  },
  zh: {
    laugh: '大笑', smile: '微笑', giggle: '嘻嘻', wow: '哇', um: '嗯', oh: '哦', ha: '哈',
    chuckle: '輕笑', gasp: '倒抽一口氣', aww: '哎呀', sigh: '嘆氣', think: '思考',
  },
  ja: {
    laugh: '笑', smile: 'ふふ', giggle: 'くすくす', wow: 'わあ', um: 'うん', oh: 'あっ', ha: 'はあ',
    chuckle: 'くすっ', gasp: 'はっ', aww: 'えっ', sigh: 'ため息', think: '考える',
  },
};

export function clipLang(lang: string): VoiceClipLang {
  if (lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en') return lang;
  return 'en';
}

export function clipFile(lang: string, gender: VoiceClipGender, kind: VoiceClipKind): string {
  return `/voice-clips/${clipLang(lang)}/${gender}/${kind}.mp3`;
}

/**
 * Short um… fillers matched by gender + chat language.
 * Yue F = CLIP #5, Yue M = CLIP #12. Other langs use that lang's um.mp3.
 * Think / search stay short um / huh bursts — never the long thinking.wav.
 */
/**
 * Long clean UM / hmm fillers (CMA00256–303). Preferred over short um.mp3 for
 * loading / thinking / download waits. Kept OUTSIDE CLIP_LIBRARY flatten so
 * emotion #1–110 SoT indices stay stable.
 */
export const NSFW_CMA_DROP = [
  'CMA00040', 'CMA00098', 'CMA00099', 'CMA00100', 'CMA00196',
  // borderline — never wire into Want / fillers
  'CMA00060', 'CMA00086', 'CMA00088', 'CMA00107', 'CMA00108',
  'CMA00119', 'CMA00206', 'CMA00207', 'CMA00253', 'CMA00254', 'CMA00255',
] as const;

/** Prefer longest first within each lang+gender folder. */
const LONG_UM_FILES: Record<string, Partial<Record<VoiceClipGender, readonly string[]>>> = {
  en: {
    female: ['um_long.mp3', 'um_long_b.mp3', 'um_long_c.mp3', 'um_long_d.mp3', 'um_long_e.mp3', 'um_long_f.mp3'],
    male: ['um_long.mp3', 'um_long_b.mp3', 'um_long_c.mp3', 'um_long_d.mp3', 'um_long_e.mp3', 'um_long_f.mp3', 'um_long_g.mp3'],
  },
  yue: {
    female: ['um_long.mp3', 'um_long_b.mp3'],
    male: ['um_long.mp3', 'um_long_b.mp3', 'um_long_c.mp3'],
  },
  zh: {
    female: ['um_long.mp3', 'um_long_b.mp3'],
    male: ['um_long.mp3', 'um_long_b.mp3', 'um_long_c.mp3', 'um_long_d.mp3'],
  },
  ja: {
    female: ['um_long.mp3', 'um_long_b.mp3', 'um_long_c.mp3'],
    male: ['um_long.mp3', 'um_long_b.mp3'],
  },
  universal: {
    female: ['um_long.mp3', 'um_long_b.mp3', 'um_long_c.mp3', 'um_long_d.mp3', 'um_long_e.mp3', 'um_long_f.mp3', 'um_long_g.mp3'],
    male: ['um_long.mp3', 'um_long_b.mp3', 'um_long_c.mp3', 'um_long_d.mp3', 'um_long_e.mp3', 'um_long_f.mp3', 'um_long_g.mp3', 'um_long_h.mp3'],
  },
}

let longUmCursor = 0;

function longUmPath(lang: string, gender: VoiceClipGender): string | null {
  const folder = clipLang(lang);
  const files = LONG_UM_FILES[folder]?.[gender]
    ?? LONG_UM_FILES.universal?.[gender]
    ?? [];
  if (!files.length) return null;
  const pick = files[longUmCursor % files.length]!;
  longUmCursor += 1;
  return `/voice-clips/${folder}/${gender}/${pick}`;
}

function langUmPathFallback(lang: string, gender: VoiceClipGender): string {

  const folder = clipLang(lang);
  const path = `/voice-clips/${folder}/${gender}/um.mp3`;
  if (clipLibraryId(path) !== null) return path;
  return gender === 'female'
    ? '/voice-clips/universal/female/um.mp3'
    : '/voice-clips/ja/male/um.mp3';
}

function langUmPath(lang: string, gender: VoiceClipGender): string {
  const long = longUmPath(lang, gender);
  if (long) return long;
  return langUmPathFallback(lang, gender);
}

function langHaPath(lang: string, gender: VoiceClipGender): string {
  const folder = clipLang(lang);
  const path = `/voice-clips/${folder}/${gender}/ha.mp3`;
  if (clipLibraryId(path) !== null) return path;
  return gender === 'female'
    ? '/voice-clips/universal/female/ha.mp3'
    : '/voice-clips/en/male/ha.mp3';
}


/** Gender+lang-matched long UM filler (t722). Loading/thinking/download never HA HA. */

let laughClipCursor = 0;

/** Recorded laugh / giggle / smile for funny reactions — CLIP_LIBRARY SFX only. */
export function recordedLaughClip(gender: VoiceClipGender, lang: string = 'en'): string {
  // Prefer Mon's Wanted CMA gallery picks (keepers + poke CMA00350–366). Skip/undecided stay out.
  const wantedCma = pickWantedCmaReactionPath({ gender, role: 'laugh' });
  if (wantedCma) return wantedCma;
  const folder = clipLang(lang);
  const pool: string[] = [];
  const push = (path: string) => {
    if (clipLibraryId(path) !== null && !pool.includes(path)) pool.push(path);
  };
  for (const kind of ['laugh', 'giggle', 'smile'] as const) {
    push(`/voice-clips/${folder}/${gender}/${kind}.mp3`);
  }
  for (const f of CLIP_FOLDERS) {
    for (const file of CLIP_LIBRARY[f][gender] as readonly string[]) {
      const kind = emotionKindForFile(file);
      if (kind === 'laugh' || kind === 'giggle' || kind === 'smile') {
        push(`/voice-clips/${f}/${gender}/${file}`);
      }
    }
  }
  if (!pool.length) {
    return gender === 'female'
      ? '/voice-clips/universal/female/laugh.mp3'
      : '/voice-clips/ja/male/laugh.mp3';
  }
  const pick = pool[laughClipCursor % pool.length]!;
  laughClipCursor += 1;
  return pick;
}

export function resetLaughClipRotation(): void {
  laughClipCursor = 0;
}

export function recordedFillerClip(
  gender: VoiceClipGender,
  kind: 'um' | 'ha' | 'think' | 'search',
  lang: string = 'yue',
): string {
  // t721–t723: ha/haha stubs must not loop — always long UM for wait cues.
  if (kind === 'ha' || kind === 'um' || kind === 'think' || kind === 'search') {
    const long = longUmPath(lang, gender);
    if (long) return long;
  }
  if (kind === 'search' && gender === 'female') {
    const huh = '/voice-clips/universal/female/huh.mp3';
    if (clipLibraryId(huh) !== null) return huh;
  }
  return langUmPathFallback(lang, gender);
}
/** Poke SFX by body zone (SFX only — never TTS). Gender-matched short clips.
 * Mon t761 remap: head←belly, breast←NEW, belly←breast; plus butt/hands/arm/legs/foot.
 * EmotionClipRow/CMA keepers + new poke pack. Never NSFW CMA / long-UM fillers for poke.
 *
 * Two rules every row has to obey (pinned by poke-voice-motion-sync.test.ts):
 *  1. The clip must fit the poke reaction window (POKE_REACTION_MS). A 2s clip
 *     kept sounding for a second after the body had already finished recoiling
 *     and settling, which read as the wrong sound.
 *  2. The clip must be language-neutral. The old `ja/male/*` rows meant an
 *     English or Cantonese companion yelped in Japanese on every poke.
 * `universal/` and `cma-reaction/` are language-neutral, and the CMA ouch/yelp
 * rows are real impact vocalizations — which is what a hit should answer with.
 * Exported so those two rules can be asserted instead of trusted.
 */
export const RECORDED_POKE_ZONE: Record<VoiceClipGender, Record<string, string>> = {
  // Owner #1–23 review: only active ship clips. Archive (#1/#2/#6) stay in gallery
  // for future Want but are not zone defaults. Deleted #5/#8/#16–23 are gone.
  female: {
    // 2026-12-07: head/arms used to point at CMA00354, which was rail chip 13
    // (owner: "delete 13"). They now use rail chip 2 (`oh`) so the documented
    // fallback can never resurrect the deleted chip's clip.
    head: '/voice-clips/cma-reaction/CMA00480_universal_female_oh.mp3', // chip 2 oh
    chest: '/voice-clips/cma-reaction/CMA00351_universal_female_ouch_oh.mp3', // #4 slow soft
    breast: '/voice-clips/cma-reaction/CMA00351_universal_female_ouch_oh.mp3',
    belly: '/voice-clips/cma-reaction/CMA00363_universal_female_ouch_um.mp3', // #11 fast soft
    butt: '/voice-clips/cma-reaction/CMA00366_universal_female_ouch_wow.mp3', // #14 sensitive
    hand: '/voice-clips/cma-reaction/CMA00364_universal_female_ouch_giggle_full.mp3', // #12 slow soft
    hands: '/voice-clips/cma-reaction/CMA00364_universal_female_ouch_giggle_full.mp3',
    arm: '/voice-clips/cma-reaction/CMA00480_universal_female_oh.mp3', // chip 2 oh
    armL: '/voice-clips/cma-reaction/CMA00480_universal_female_oh.mp3', // chip 2 oh
    armR: '/voice-clips/cma-reaction/CMA00480_universal_female_oh.mp3', // chip 2 oh
    legs: '/voice-clips/cma-reaction/CMA00366_universal_female_ouch_wow.mp3',
    legL: '/voice-clips/cma-reaction/CMA00366_universal_female_ouch_wow.mp3',
    legR: '/voice-clips/cma-reaction/CMA00366_universal_female_ouch_wow.mp3',
    foot: '/voice-clips/cma-reaction/CMA00365_universal_female_ouch_ha_full.mp3', // kept hard take (J-137)
    torso: '/voice-clips/cma-reaction/CMA00365_universal_female_ouch_ha_full.mp3', // kept hard take (J-137)
    side: '/voice-clips/cma-reaction/CMA00365_universal_female_ouch_ha_full.mp3', // #13 scary
    back: '/voice-clips/cma-reaction/CMA00360_universal_female_gasp_woven.mp3', // #10 scare
    default: '/voice-clips/cma-reaction/CMA00351_universal_female_ouch_oh.mp3',
  },
  male: {
    // Only #15 CMA00318 effort survived the owner delete pass.
    head: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    chest: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    breast: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    belly: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    butt: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    hand: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    hands: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    arm: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    armL: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    armR: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    legs: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    legL: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    legR: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    foot: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    torso: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    side: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    back: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
    default: '/voice-clips/cma-reaction/CMA00318_universal_male_effort.mp3',
  },
};

/** Zones worth warming before the first tap: the ones a body-on-screen tap
 *  actually lands on. Playback latency on the first poke used to start the
 *  sound a beat after the body had already recoiled. */
export const POKE_PREFETCH_ZONES = ['head', 'torso', 'chest', 'belly', 'side', 'back'] as const;

/** Every distinct poke clip for this gender (zone table, deduped). */
export function pokeZoneClipPaths(gender: VoiceClipGender, zones?: readonly string[]): string[] {
  const table = RECORDED_POKE_ZONE[gender];
  const keys = zones ?? Object.keys(table);
  const out: string[] = [];
  for (const key of keys) {
    const path = table[key];
    if (path && !out.includes(path)) out.push(path);
  }
  return out;
}

const POKE_ZONE_ALIASES: Record<string, string> = {
  breast: 'chest',
  hands: 'hand',
  arms: 'arm',
  leg: 'legs',
  feet: 'foot',
  tummy: 'belly',
};

function pokePathAllowed(path: string): boolean {
  const code = cmaCodeFromPath(path);
  if (!code) return true;
  if (isOwnerPickerDeleted(code)) return false;
  return !skippedCmaReactionCodes().includes(code);
}

export function recordedPokeClip(gender: VoiceClipGender, zone?: string): string {
  // Owner 2026-12-05: the in-room poke-voice button pins one recorded reaction
  // as THE answer to every poke. An explicit pick wins over the body-poke
  // default — but only while it is still a shipped clip (a Skip in
  // /sfx-gallery or an owner delete falls straight through below).
  const chosen = ownerPokeVoicePath(gender);
  if (chosen && pokePathAllowed(chosen)) return chosen;

  // Owner 2026-12-07: "all poke voice use number 2 for now". A poke on the BODY
  // answers rail chip 2 (`oh`, `POKE_VOICE_DEFAULT_FAMILY` in poke-speech.ts)
  // for EVERY location and EVERY character — including cast added after this
  // code. It is deliberately unconditional: a gallery Skip (or a stale pick)
  // must not push a new character onto an old take. The only earlier override
  // is the owner's explicit pin above, so a pick he made still wins.
  //
  // This used to check `pokePathAllowed(defaultPath)` and fall through to the
  // per-zone table, whose female `head`/`arm` rows pointed at CMA00354 (deleted
  // chip 13). That is exactly how "many new added character still using 13"
  // happened; the fallback is now only for a gender with no chip-2 recording
  // (none today, but the guard keeps the function total).
  const defaultTake = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, gender);
  if (defaultTake) return cmaReactionPath(defaultTake.file);

  // Same body location → same clip every tap. Different locations use the
  // owner #1–23 zone map in RECORDED_POKE_ZONE. Want/Skip gallery picks must
  // not rotate poke SFX across taps (that made every press sound random).
  const table = RECORDED_POKE_ZONE[gender];
  let key = (zone || 'default').toLowerCase();
  key = POKE_ZONE_ALIASES[key] ?? key;
  if (key === 'arml' || key === 'armr') key = 'arm';
  if (key === 'legl' || key === 'legr') key = 'legs';
  const zonePath = table[key] ?? table.default ?? table.torso!;
  if (pokePathAllowed(zonePath)) return zonePath;

  const fallback = table.default ?? table.torso!;
  if (fallback !== zonePath && pokePathAllowed(fallback)) return fallback;

  // Every mapped path Skipped → first remaining zone row (stable key order).
  for (const path of Object.values(table)) {
    if (pokePathAllowed(path)) return path;
  }
  const first = Object.values(table).find((path) => pokePathAllowed(path));
  return first ?? zonePath;
}

export function loadingFillerKind(text: string): 'um' | 'ha' | 'think' | 'search' | null {
  // t786: line-role ONLY. Lead-role scans ("funny"/"lol" in a real sentence)
  // used to swallow the whole reply as long-UM and skip TTS.
  const kind = emotionClipKind(text, 'line');
  // t722/t769/t771: waiting never plays laugh/giggle/smile/ha — long UM only.
  if (kind === 'ha' || kind === 'giggle' || kind === 'laugh' || kind === 'smile') return 'um';
  if (kind === 'um' || kind === 'think' || kind === 'search') return kind;
  return null;
}

export function greetingText(lang: string, kind: GreetingClipKind): string {
  return GREETING_TEXT[clipLang(lang)][kind];
}

let greetCursor = 0;

/** hello → nice to meet you → hi hi → my pleasure, then repeat. */
export function nextGreetingKind(): GreetingClipKind {
  const kind = GREETING_CLIP_KINDS[greetCursor % GREETING_CLIP_KINDS.length]!;
  greetCursor += 1;
  return kind;
}

export function resetGreetingRotation(): void {
  greetCursor = 0;
}

let cardGreetCursor = 0;

/** Next short card-press greeting for this language; advances the shared cursor. */
export function nextCardGreetPhrase(lang: string): string {
  const bank = CARD_GREET_PHRASES[clipLang(lang)];
  const phrase = bank[cardGreetCursor % bank.length]!;
  cardGreetCursor += 1;
  return phrase;
}

export function resetCardGreetRotation(): void {
  cardGreetCursor = 0;
}

function compact(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff]+/gi, '');
}

/** The whole string is only a vocalization, not a sentence that mentions one. */
function onoKind(token: string): EmotionClipKind | null {
  if (!token || token.length > 16) return null;
  if (/^(wow+|ooh+|wah*|哇+|わあ|わー|哇哦)$/.test(token)) return 'wow';
  if (/^(te?ehee|hehe+|giggle|嘻嘻|へへ|ふふっ?|えへへ?)$/.test(token)) return 'giggle';
  if (/^(heh+|呵呵|ふっ?|呵+)$/.test(token)) return 'smile';
  if (/^(bahaha|hahaha+|haha+|hoho+|lol+|哈哈+|あはは+っ?|ははは?っ?|がはは+っ?)$/.test(token)) return 'laugh';
  if (/^(um+|uh+|hmm+|mmm+|嗯+|えっと+|えーと|あの+|うん+|うーん+)$/.test(token)) return 'um';
  if (/^(oh+|ohgosh|aww+|哎呀|あら|えっ|咦|诶|欸)$/.test(token)) return 'oh';
  if (/^(ha+|哈+|はあ|はぁ)$/.test(token)) return 'ha';
  return null;
}

/** The filler vocalisation a shipped wait cue is written with (`um……`, `嗯……`). */
const WAIT_CUE_LEAD = '(?:um+|uh+|hmm+|mmm+|嗯+|えっと|えーと|あの+|うん+|うーん+|はあ+)';

/**
 * A whole utterance that IS the wait cue, and nothing else.
 *
 * This gate exists to silence the shipped loading cues (`FILLER_CLIP_TEXT`,
 * `LOADING_STUBS`) when they arrive as reply text. Its old form tested
 * `token.length <= 24 && /諗下/` — "contains the word", in any sentence — so a
 * real reply of 24–32 compact characters that merely mentioned 諗下 / 想想 /
 * 上網 / 調べ was thrown away whole: no TTS, no caption, nothing. That is worse
 * than the bug the gate was built for, because a bare filler at least makes a
 * sound (owner: silence after asking a question).
 *
 * So every alternative is ANCHORED to the whole compacted line, and is the cue
 * itself: the optional leading filler vocalisation the cue is shipped with,
 * then the cue, then the end. A sentence that contains one of those words
 * fails the anchor and is spoken normally.
 */
const BARE_THINK_CUE = new RegExp(
  `^${WAIT_CUE_LEAD}?(?:letmethink|(?:等我)?諗下|(?:让我|讓我)?再?想想|考えさせて?)$`,
);
const BARE_SEARCH_CUE = new RegExp(
  `^${WAIT_CUE_LEAD}?(?:letmesearch(?:theweb)?|searchtheweb|(?:等我)?上網搵下|(?:让我|讓我)?上?[网網]查一下|ネットで調べるね)$`,
);

/** `think` / `search` only for a whole-utterance wait cue; see above. */
function bareWaitCueKind(token: string): 'think' | 'search' | null {
  if (!token) return null;
  if (BARE_THINK_CUE.test(token)) return 'think';
  if (BARE_SEARCH_CUE.test(token)) return 'search';
  return null;
}

/**
 * Which clip replaces TTS for this string.
 * `line` — the whole utterance (loading fillers, a bare laugh). A normal
 * sentence stays null so chat replies are not swallowed.
 * `lead` — the vocal tic in front of a reply (laugh / giggle / wow / um / oh).
 */
export function emotionClipKind(text: string, role: 'lead' | 'line'): EmotionClipKind | null {
  const raw = text.trim();
  if (!raw) return null;
  const token = compact(raw);
  const waitCue = bareWaitCueKind(token);
  if (waitCue) return waitCue;
  const ono = onoKind(token);
  if (ono) return ono;
  if (role === 'line') return null;
  const s = raw.toLowerCase();
  if (/hehe|teehee|giggle|嘻嘻|ふふ|えへ|へへ/.test(s)) return 'giggle';
  if (/haha|bahaha|\blol\b|哈哈|あはは|はは|がはは|笑死|好笑|^ha\b/.test(s)) return 'laugh';
  if (/呵呵|\bheh\b|\bfunny\b|呵/.test(s)) return 'smile';
  if (/wow|ooh|哇|わあ|わー/.test(s)) return 'wow';
  if (/\bum+\b|\buh+\b|\bhmm+\b|嗯|えっと|うん|あの/.test(s)) return 'um';
  if (/\boh\b|oh gosh|\baww+\b|哎呀|あら|えっ|咦|诶/.test(s)) return 'oh';
  // Ha burst: はあ / はぁ / はっ / は…… — never はい (yes / contentment tic).
  if (
    /^哈/.test(raw)
    || /^(?:はあ|はぁ|はっ)/.test(raw)
    || /^は[…。.！!～~]/.test(raw)
  ) return 'ha';
  // Smile burst: ふふ / ふっ / ふ…… — not soft ふぅ / ふう / ふん mood TTS tics.
  if (/^(?:ふふ|ふっ)/.test(raw) || /^ふ[…。.！!～~]/.test(raw)) return 'smile';
  return null;
}
