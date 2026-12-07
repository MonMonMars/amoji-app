import { filterOwnerCmaCodes, isOwnerPickerDeleted } from './owner-picker-decisions';
import { CMA_POKE_BATCH } from './cma-poke-batch';

// CMA reaction SFX gallery + Want/Skip picks.
// Owner EmotionClipRow #1–23 review (female-first order) → ship / archive / delete.
// Wanted codes feed recordedLaughClip / recordedPokeClip. Assets under public/voice-clips/cma-reaction/.

export const CMA_REACTION_GALLERY_KEY = 'amoji.cmaReactionSfx.picks.v1';
/** Inclusive code span covering original pack + poke pack + legacy poke CLIP rows. */
export const CMA_REACTION_RANGE = { from: 304, to: 366 } as const;

/**
 * Active ship-set after owner #1–23 review (EmotionClipRow female-first #).
 * Archive clips stay listed for Want/Skip / future use but are not zone defaults.
 */
export const CMA_REACTION_KEEP_CODES = [
  'CMA00318', // #15 male effort (normal) — active male poke
  'CMA00320', // #1 long giggle — archive / future
  'CMA00335', // #2 kid-boy ouch — archive / future
  'CMA00350', // #3 HA punch/hit — active female punch
  'CMA00351', // #4 slow soft press — active
  'CMA00353', // #6 evil-lady giggle — archive / future
  'CMA00354', // #7 young pretty smile — USE
  'CMA00359', // #9 old-woman scare — active gasp
  'CMA00360', // #10 age-35 small scare — active gasp
  'CMA00363', // #11 fast soft press — active
  'CMA00364', // #12 slow soft press — active
  'CMA00365', // #13 scary surprise — active
  'CMA00366', // #14 sensitive poke (young girl) — USE
] as const;

/** Archive: keep on disk + gallery for future Want; not wired as zone defaults. */
export const CMA_REACTION_ARCHIVE_CODES = [
  'CMA00320', // #1 giggle too long
  'CMA00335', // #2 kid boy ouch
  'CMA00353', // #6 evil lady giggle
] as const;

/**
 * Owner Want list (docs/SFX_WANT_LIST.md) — active zone defaults.
 * Seeded into localStorage on first visit so gallery picks match the map
 * even before the owner re-taps Want on /sfx-gallery.
 */
export const CMA_REACTION_OWNER_WANT_CODES = [
  'CMA00350', // #3
  'CMA00351', // #4
  'CMA00354', // #7
  'CMA00359', // #9
  'CMA00360', // #10
  'CMA00363', // #11
  'CMA00364', // #12
  'CMA00365', // #13
  'CMA00366', // #14
  'CMA00318', // #15 male
] as const;

/** Owner delete from #1–23 review (+ prior pack cull still listed in DROPPED). */
export const CMA_REACTION_OWNER_DELETE_CODES = [
  'CMA00327', // #16 dog bark
  'CMA00330', // #17 delete
  'CMA00339', // #18 delete
  'CMA00352', // #5 name — delete
  'CMA00355', // #19 delete
  'CMA00356', // #20 delete
  'CMA00357', // #21 delete
  'CMA00358', // #8 no voice — delete
  'CMA00361', // #22 delete
  'CMA00362', // #23 delete
] as const;

/** Every CMA00304–349/366 code not in the keeper set (removed from ship-set + disk). */
export const CMA_REACTION_DROPPED_CODES = [
  'CMA00304',
  'CMA00305',
  'CMA00306',
  'CMA00307',
  'CMA00308',
  'CMA00309',
  'CMA00310',
  'CMA00311',
  'CMA00312',
  'CMA00313',
  'CMA00314',
  'CMA00315',
  'CMA00316',
  'CMA00317',
  'CMA00319',
  'CMA00321',
  'CMA00322',
  'CMA00323',
  'CMA00324',
  'CMA00325',
  'CMA00326',
  'CMA00327',
  'CMA00328',
  'CMA00329',
  'CMA00330',
  'CMA00331',
  'CMA00332',
  'CMA00333',
  'CMA00334',
  'CMA00336',
  'CMA00337',
  'CMA00338',
  'CMA00339',
  'CMA00340',
  'CMA00341',
  'CMA00342',
  'CMA00343',
  'CMA00344',
  'CMA00345',
  'CMA00346',
  'CMA00347',
  'CMA00348',
  'CMA00349',
  'CMA00352',
  'CMA00355',
  'CMA00356',
  'CMA00357',
  'CMA00358',
  'CMA00361',
  'CMA00362',
] as const;

export type CmaReactionVerdict = 'want' | 'skip' | 'undecided';

export interface CmaReactionClip {
  code: string;
  /** Filename under /voice-clips/cma-reaction/ */
  file: string;
  lang: string;
  gender: 'female' | 'male';
  burst: string;
  use: string;
  license: string;
  source: string;
  durationSec: number;
}

/**
 * Owner #1–23 review keepers: 13 rows (10 active + 3 archive). This is the
 * original pack; the owner's "New poke" batches are appended below.
 */
const CMA_REACTION_OWNER_GALLERY: readonly CmaReactionClip[] = [
  {
    code: 'CMA00318',
    file: 'CMA00318_universal_male_effort.mp3',
    lang: 'universal',
    gender: 'male',
    burst: 'effort',
    use: 'poke',
    license: 'CC0 1.0',
    source: 'SFXMint exertion-breathing (trimmed to poke window)',
    durationSec: 1.045,
  },
  {
    code: 'CMA00320',
    file: 'CMA00320_universal_female_giggle.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'giggle',
    use: 'reaction',
    license: 'CC0',
    source: 'StoryCut/Freesound BlueSiren 377742 girl chuckle (archive: too long)',
    durationSec: 2.247,
  },
  {
    code: 'CMA00335',
    file: 'CMA00335_universal_female_ouch_ah.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'ouch',
    use: 'reaction',
    license: 'Mixkit Free SFX',
    source: 'Mixkit 2204 (archive: kid-boy voice)',
    durationSec: 0.522,
  },
  {
    code: 'CMA00350',
    file: 'CMA00350_universal_female_ouch_ha.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'ouch',
    use: 'poke',
    license: 'CC0',
    source: 'OGA RPG Voice Starter jump1 (ha_rpg) — female punch/hit',
    durationSec: 0.366,
  },
  {
    code: 'CMA00351',
    file: 'CMA00351_universal_female_ouch_oh.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'ouch',
    use: 'poke',
    license: 'CC0',
    source: 'OGA Mature Female anime_wah crop (oh) — slow soft press',
    durationSec: 0.81,
  },
  {
    code: 'CMA00353',
    file: 'CMA00353_universal_female_ouch_giggle.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'giggle',
    use: 'reaction',
    license: 'CC0',
    source: 'Freesound Reitanna 351170 (archive: evil-lady giggle)',
    durationSec: 0.522,
  },
  {
    code: 'CMA00354',
    file: 'CMA00354_universal_female_ouch_smile.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'smile',
    use: 'poke',
    license: 'CC0',
    source: 'OGA Bright Female smile crop — young pretty girl USE',
    durationSec: 0.731,
  },
  {
    code: 'CMA00359',
    file: 'CMA00359_universal_female_gasp_reitanna.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'gasp',
    use: 'poke',
    license: 'CC0',
    source: 'Freesound Reitanna 242618 gasp — old-woman scare',
    durationSec: 0.549,
  },
  {
    code: 'CMA00360',
    file: 'CMA00360_universal_female_gasp_woven.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'gasp',
    use: 'poke',
    license: 'CC0',
    source: 'Woven SFX female-gasp — age-35 small scare',
    durationSec: 0.522,
  },
  {
    code: 'CMA00363',
    file: 'CMA00363_universal_female_ouch_um.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'um',
    use: 'poke',
    license: 'CC0',
    source: 'OGA Mature Female um — fast soft press',
    durationSec: 0.81,
  },
  {
    code: 'CMA00364',
    file: 'CMA00364_universal_female_ouch_giggle_full.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'ouch',
    use: 'poke',
    license: 'CC0',
    source: 'OGA Mature Female giggle — slow soft press',
    durationSec: 0.888,
  },
  {
    code: 'CMA00365',
    file: 'CMA00365_universal_female_ouch_ha_full.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'ha',
    use: 'poke',
    license: 'CC0',
    source: 'OGA Mature Female ha — scary surprise',
    durationSec: 0.862,
  },
  {
    code: 'CMA00366',
    file: 'CMA00366_universal_female_ouch_wow.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'gasp',
    use: 'poke',
    license: 'CC0',
    source: 'OGA Bright Female wow — sensitive body poke',
    durationSec: 0.888,
  },
] as const;

/** Owner "New poke" batch ranges: 51 + 57 one-shot reaction SFX (2026-11-30/12-01). */
export const CMA_REACTION_POKE_RANGE = { from: 448, to: 555 } as const;

/**
 * The nine clips hand-picked from the owner's "New poke (2026-12-02 pm)" tab
 * (CMA00556–CMA00652) and copied into `public/voice-clips/cma-reaction/`.
 * Metadata mirrors the library's own labels; the durations were measured with
 * `ffprobe` on the shipped MP3, not copied from a list.
 *
 * All nine are catalogued so the /sfx-gallery and the Want/Skip picks can see
 * them. The right rail only uses the distinct reaction families among them —
 * see `POKE_REACTION_SFX` below. `CMA00624` (female grunt) was removed from
 * this catalog on 2026-12-06 when the owner deleted rail chip 9; the MP3 stays
 * on disk, unreferenced, because binaries are never deleted.
 */
export const CMA_REACTION_NEW_POKE_CLIPS: readonly CmaReactionClip[] = [
  {
    code: 'CMA00557',
    file: 'CMA00557_universal_female_ah.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'ah',
    use: 'poke',
    license: 'CC0 1.0',
    source: 'Owner New poke 2026-12-02 pm — female "ah" (Reitanna take)',
    durationSec: 0.443,
  },
  {
    code: 'CMA00560',
    file: 'CMA00560_universal_male_oh.mp3',
    lang: 'universal',
    gender: 'male',
    burst: 'oh',
    use: 'poke',
    license: 'CC0 1.0',
    source: 'Owner New poke 2026-12-02 pm — male "ooh"',
    durationSec: 0.909,
  },
  {
    code: 'CMA00561',
    file: 'CMA00561_universal_male_ow.mp3',
    lang: 'universal',
    gender: 'male',
    burst: 'ow',
    use: 'poke',
    license: 'CC0 1.0',
    source: 'Owner New poke 2026-12-02 pm — male "ow"',
    durationSec: 0.45,
  },
  {
    code: 'CMA00565',
    file: 'CMA00565_universal_male_yelp.mp3',
    lang: 'universal',
    gender: 'male',
    burst: 'yelp',
    use: 'poke',
    license: 'CC0 1.0',
    source: 'Owner New poke 2026-12-02 pm — male "the yelp"',
    durationSec: 0.68,
  },
  {
    code: 'CMA00566',
    file: 'CMA00566_universal_male_ouch.mp3',
    lang: 'universal',
    gender: 'male',
    burst: 'ouch',
    use: 'poke',
    license: 'CC0 1.0',
    source: 'Owner New poke 2026-12-02 pm — male "funny hurt"',
    durationSec: 0.64,
  },
  {
    code: 'CMA00621',
    file: 'CMA00621_universal_female_ah.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'ah',
    use: 'poke',
    license: 'CC0 1.0',
    source: 'Owner New poke 2026-12-02 pm — female "ah-HA" (longer take)',
    durationSec: 1.015,
  },
  {
    code: 'CMA00623',
    file: 'CMA00623_universal_female_ouch.mp3',
    lang: 'universal',
    gender: 'female',
    burst: 'ouch',
    use: 'poke',
    license: 'CC0 1.0',
    source: 'Owner New poke 2026-12-02 pm — female "aie"',
    durationSec: 0.76,
  },
  {
    code: 'CMA00642',
    file: 'CMA00642_universal_male_arrr.mp3',
    lang: 'universal',
    gender: 'male',
    burst: 'arrr',
    use: 'poke',
    license: 'CC0 1.0',
    source: 'Owner New poke 2026-12-02 pm — male "arrrch"',
    durationSec: 0.5,
  },
  {
    code: 'CMA00645',
    file: 'CMA00645_universal_male_argh.mp3',
    lang: 'universal',
    gender: 'male',
    burst: 'argh',
    use: 'poke',
    license: 'CC0 1.0',
    source: 'Owner New poke 2026-12-02 pm — male "arrggh"',
    durationSec: 0.63,
  },
];

/**
 * The full catalog: the owner #1–23 keepers, the 108-clip New poke batch, and
 * the nine 2026-12-02 pm clips the owner asked to put on the rail.
 * Files live in public/voice-clips/cma-reaction/; the 448–555 table is
 * generated in cma-poke-batch.ts from the SFX library's own manifest.
 */
export const CMA_REACTION_GALLERY: readonly CmaReactionClip[] = [
  ...CMA_REACTION_OWNER_GALLERY,
  ...CMA_POKE_BATCH,
  ...CMA_REACTION_NEW_POKE_CLIPS,
];

/**
 * Reaction families the right rail can offer.
 *
 * `ouch`/`what`/`yelp`/`arrr` stay in the union because the older catalog
 * still carries those recordings and `recordedPokeClip` uses them per body
 * zone; they are no longer rail chips (owner 2026-12-05: "keep 2, 6, 7 …
 * and delete others"). `grunt` was removed on 2026-12-06 with rail chip 9:
 * the owner said "9 sound bad. Delete 9." The MP3 stays on disk.
 * `smile` was removed on 2026-12-07 with rail chip 13: the owner said
 * "for the poke voice on the right, delete 13, keep all others." The CMA00354
 * recording stays catalogued (it still answers a laugh/smile burst), but it is
 * not a poke-voice family and no poke path may resolve to it.
 */
export type PokeReactionFamily =
  | 'ouch'
  | 'oh'
  | 'what'
  | 'yelp'
  | 'arrr'
  | 'huh'
  | 'gasp'
  | 'ah'
  | 'argh'
  | 'ow'
  | 'giggle'
  | 'ha'
  | 'um'
  | 'wow';

export type PokeReactionGender = 'female' | 'male';

export interface PokeReactionTake {
  code: string;
  /** Filename under /voice-clips/cma-reaction/ */
  file: string;
}

export interface PokeReactionSfx {
  /** Stable 1-based number the owner uses to name the chip ("keep 2, 6, 7"). */
  n: number;
  family: PokeReactionFamily;
  /**
   * Recorded takes per character gender. A gender with no key is SILENT — the
   * owner decided on 2026-12-05 that a character must never borrow the other
   * gender's reaction ("Skip that sound for male characters entirely"). Do not
   * add a fallback to the other take.
   */
  takes: { female?: PokeReactionTake; male?: PokeReactionTake };
}

/**
 * The right-rail poke voices.
 *
 * Owner 2026-12-05: "the poke sound on the right, keep 2 , 6, 7, and use either
 * 2 or 7 for the poke voice. and delete others, and move in new poke voice for
 * me to select."
 *
 * Owner 2026-12-06 (round 2): "Poke voice button on the right. 2, 6,7,8 sound
 * good. Keep them. 9 sound bad. Delete 9. 10,11 have no sound. Please add
 * another round". 9 (`grunt`) is gone; 10/11 gained genuine female takes; a
 * new round of distinct families followed.
 *
 * Owner 2026-12-07 (round 4, this table): "for the poke voice on the right,
 * delete 13, keep all others. please add number to the voices in side the Poke
 * voice button on the right, so I can tell you which one to keep".
 *  - chip 13 (`smile`, CMA00354) is GONE — not re-used, not re-filled;
 *  - every other chip is kept, in the same visual order;
 *  - the remaining chips are numbered with NO GAPS. The first live number stays
 *    `2` because chip 2 is the body-poke default the owner names ("all poke
 *    voice use number 2 for now"). Starting the column at 1 would silently move
 *    his anchor from `2` to `1`, so slot 1 stays retired with the original
 *    chip 1 he deleted on 2026-12-05; numbers run 2…12 here and every chip is
 *    exactly one more than the row above it.
 *
 * Each chip is ONE recorded family, never the same performance twice. The
 * catalog burst label is not authoritative: CMA00469 is the "Arggh! take3
 * argh" performance (catalogued as `arrr`) and CMA00500 is the "ow voice 1"
 * performance (catalogued as `ouch`). Both are female, so using them as the
 * female argh/ow is honest, not a gender-borrowed file.
 *
 *  - `oh`     female CMA00480 (shipped since 2026-12-01) + male CMA00560
 *  - `huh`    female CMA00496 (shipped) + male CMA00498
 *  - `gasp`   female CMA00483 (shipped); no male gasp recording → silent male
 *  - `ah`     female CMA00557 (the 0.44 s take; CMA00621 is the same family
 *             and is catalogued but not a second chip)
 *  - `argh`   female CMA00469 + male CMA00645 (both genders sound)
 *  - `ow`     female CMA00500 + male CMA00561 (both genders sound)
 *  - `ouch`   female CMA00623 + male CMA00566 (round 2, both genders)
 *  - `giggle` female CMA00364; no male giggle recording → female-only
 *  - `ha`     female CMA00350; no male ha recording → female-only
 *  - `um`     female CMA00363; no male um recording → female-only
 *  - `wow`    female CMA00366; no male wow recording → female-only
 *
 * A male character therefore sees only 2/3/6/7/8 (the chips with a male take);
 * the female-only chips are not rendered for him at all (see
 * `pokeReactionSfxForGender` and `pokeVoiceChipsFor`). That is the structural
 * fix for "tap a chip, hear nothing": availability, not a silent fallback.
 *
 * These are one-shot SFX: never route them through the speech queue or speak
 * them as sentences. The spoken poke lines remain `POKE_LINES` for body-hit
 * pokes; they are not this rail.
 */
export const POKE_REACTION_SFX: readonly PokeReactionSfx[] = [
  {
    n: 2,
    family: 'oh',
    takes: {
      female: { code: 'CMA00480', file: 'CMA00480_universal_female_oh.mp3' },
      male: { code: 'CMA00560', file: 'CMA00560_universal_male_oh.mp3' },
    },
  },
  {
    n: 3,
    family: 'huh',
    takes: {
      female: { code: 'CMA00496', file: 'CMA00496_universal_female_huh.mp3' },
      male: { code: 'CMA00498', file: 'CMA00498_universal_male_huh.mp3' },
    },
  },
  {
    n: 4,
    family: 'gasp',
    takes: {
      female: { code: 'CMA00483', file: 'CMA00483_universal_female_gasp.mp3' },
    },
  },
  {
    n: 5,
    family: 'ah',
    takes: {
      female: { code: 'CMA00557', file: 'CMA00557_universal_female_ah.mp3' },
    },
  },
  {
    n: 6,
    family: 'argh',
    takes: {
      female: { code: 'CMA00469', file: 'CMA00469_universal_female_arrr.mp3' },
      male: { code: 'CMA00645', file: 'CMA00645_universal_male_argh.mp3' },
    },
  },
  {
    n: 7,
    family: 'ow',
    takes: {
      female: { code: 'CMA00500', file: 'CMA00500_universal_female_ouch.mp3' },
      male: { code: 'CMA00561', file: 'CMA00561_universal_male_ow.mp3' },
    },
  },
  {
    n: 8,
    family: 'ouch',
    takes: {
      female: { code: 'CMA00623', file: 'CMA00623_universal_female_ouch.mp3' },
      male: { code: 'CMA00566', file: 'CMA00566_universal_male_ouch.mp3' },
    },
  },
  {
    n: 9,
    family: 'giggle',
    takes: {
      female: { code: 'CMA00364', file: 'CMA00364_universal_female_ouch_giggle_full.mp3' },
    },
  },
  {
    n: 10,
    family: 'ha',
    takes: {
      female: { code: 'CMA00350', file: 'CMA00350_universal_female_ouch_ha.mp3' },
    },
  },
  {
    n: 11,
    family: 'um',
    takes: {
      female: { code: 'CMA00363', file: 'CMA00363_universal_female_ouch_um.mp3' },
    },
  },
  {
    n: 12,
    family: 'wow',
    takes: {
      female: { code: 'CMA00366', file: 'CMA00366_universal_female_ouch_wow.mp3' },
    },
  },
];

/**
 * The owner-facing numbers on the right rail, top to bottom. Kept as a derived
 * value so a test can prove the column has no gaps and that chip 2 is still the
 * body-poke anchor. Slot 1 is retired with the original chip 1 (2026-12-05).
 */
export const POKE_REACTION_NUMBERS: readonly number[] = POKE_REACTION_SFX.map((s) => s.n);

/** The chip the owner means by "number 2" — the body-poke default. */
export const POKE_REACTION_DEFAULT_CHIP: PokeReactionSfx = POKE_REACTION_SFX[0]!;

/**
 * True when a code/file belongs to the deleted chip 13 (`smile`, CMA00354).
 * The recording stays in the catalog for laugh/smile bursts, but no poke path
 * may resolve it: this predicate is the one guard tests and callers share.
 */
export const POKE_CHIP_13_DELETED_CODE = 'CMA00354' as const;
export const POKE_CHIP_13_DELETED_FILE = 'CMA00354_universal_female_ouch_smile.mp3' as const;

export function isDeletedPokeChip13(codeOrFile: string | null | undefined): boolean {
  if (!codeOrFile) return false;
  const v = codeOrFile.trim();
  return v === POKE_CHIP_13_DELETED_CODE || v === POKE_CHIP_13_DELETED_FILE;
}

/**
 * The recorded take for one family and character gender, or `null` when that
 * gender has no recording. `null` means SILENCE, never the other gender's clip
 * (owner 2026-12-05: "Skip that sound for male characters entirely").
 */
export function pokeReactionTake(
  family: PokeReactionFamily,
  gender: PokeReactionGender,
): PokeReactionTake | null {
  const sfx = POKE_REACTION_SFX.find((s) => s.family === family);
  return sfx?.takes[gender] ?? null;
}

/**
 * The rail chips that are playable for one character gender.
 *
 * This is the structural guard against "tap a chip, hear nothing": the UI
 * renders THIS list, not `POKE_REACTION_SFX`, so a chip with no take for the
 * character on stage is never shown. It still never borrows the other gender's
 * recording (the `abort_family` rule); it only decides visibility.
 */
export function pokeReactionSfxForGender(
  gender: PokeReactionGender,
): readonly PokeReactionSfx[] {
  return POKE_REACTION_SFX.filter((sfx) => sfx.takes[gender] != null);
}

export function cmaReactionPath(file: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
  return base + '/voice-clips/cma-reaction/' + file;
}

export function cmaReactionByCode(code: string): CmaReactionClip | null {
  return CMA_REACTION_GALLERY.find((c) => c.code === code) ?? null;
}

export function listCmaReactionCodes(): string[] {
  return CMA_REACTION_GALLERY.map((c) => c.code);
}

export function expectedCmaReactionCodes(): string[] {
  const dropped = new Set<string>(CMA_REACTION_DROPPED_CODES);
  const out: string[] = [];
  for (let n = CMA_REACTION_RANGE.from; n <= CMA_REACTION_RANGE.to; n++) {
    const code = 'CMA' + String(n).padStart(5, '0');
    if (dropped.has(code)) continue;
    out.push(code);
  }
  for (let n = CMA_REACTION_POKE_RANGE.from; n <= CMA_REACTION_POKE_RANGE.to; n++) {
    out.push('CMA' + String(n).padStart(5, '0'));
  }
  // The 2026-12-02 pm batch (CMA00557–CMA00645) is not a contiguous range, so
  // it is appended from its catalog table in the same order the gallery uses.
  for (const clip of CMA_REACTION_NEW_POKE_CLIPS) out.push(clip.code);
  return out;
}

export function missingCmaReactionCodes(): string[] {
  const have = new Set(listCmaReactionCodes());
  return expectedCmaReactionCodes().filter((c) => !have.has(c));
}

type PickMap = Record<string, CmaReactionVerdict>;

let memory: PickMap = {};
let loaded = false;

/** Fail-closed parse of localStorage JSON. Wrong shape / corrupt → empty picks. */
export function parseCmaReactionPicksJson(raw: string | null | undefined): PickMap {
  if (raw == null || raw === '') return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const next: PickMap = {};
    for (const [code, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!cmaReactionByCode(code)) continue;
      if (v === 'want' || v === 'skip') next[code] = v;
    }
    return next;
  } catch {
    return {};
  }
}

function ownerWantSeedMap(): PickMap {
  const next: PickMap = {};
  for (const code of CMA_REACTION_OWNER_WANT_CODES) {
    if (cmaReactionByCode(code)) next[code] = 'want';
  }
  return next;
}

function hydrate(): PickMap {
  if (loaded) return memory;
  loaded = true;
  try {
    // No browser storage (SSR / unit tests) — leave empty; zone table still
    // covers playback. Seed only when localStorage exists and the key is new.
    if (typeof localStorage === 'undefined') return memory;
    const raw = localStorage.getItem(CMA_REACTION_GALLERY_KEY);
    if (raw == null) {
      // First visit / wiped prefs: seed owner Want list so picks are not empty.
      memory = ownerWantSeedMap();
      try {
        localStorage.setItem(CMA_REACTION_GALLERY_KEY, JSON.stringify(memory));
      } catch { /* private mode */ }
      return memory;
    }
    // Key present (including "{}") — honor whatever the owner left, even empty.
    memory = parseCmaReactionPicksJson(raw);
  } catch { /* ignore */ }
  return memory;
}

function persist(next: PickMap): void {
  memory = next;
  loaded = true;
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(CMA_REACTION_GALLERY_KEY, JSON.stringify(next));
  } catch { /* private mode */ }
}

export function cmaReactionVerdict(code: string): CmaReactionVerdict {
  return hydrate()[code] ?? 'undecided';
}

export function setCmaReactionVerdict(code: string, verdict: CmaReactionVerdict): CmaReactionVerdict | null {
  if (!cmaReactionByCode(code)) return null;
  const next = { ...hydrate() };
  if (verdict === 'undecided') delete next[code];
  else next[code] = verdict;
  persist(next);
  return verdict;
}

export function listCmaReactionPicks(): PickMap {
  return { ...hydrate() };
}

export function wantedCmaReactionCodes(): string[] {
  const skipped = new Set(skippedCmaReactionCodes());
  const fromGallery = Object.entries(hydrate()).filter(([, v]) => v === 'want').map(([c]) => c).filter((c) => !skipped.has(c) && !isOwnerPickerDeleted(c));
  const pool = new Set<string>(fromGallery);
  for (const code of CMA_REACTION_OWNER_WANT_CODES) {
    if (!isOwnerPickerDeleted(code) && !skipped.has(code)) pool.add(code);
  }
  return filterOwnerCmaCodes([...pool]).sort();
}

export function skippedCmaReactionCodes(): string[] {
  return Object.entries(hydrate()).filter(([, v]) => v === 'skip').map(([c]) => c).sort();
}

export function resetCmaReactionPicks(): void {
  // Persist "{}" so a deliberate clear is not re-seeded as owner Want on next hydrate.
  memory = {};
  loaded = true;
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(CMA_REACTION_GALLERY_KEY, '{}');
  } catch { /* ignore */ }
}

/** Drop Skip verdicts only — Wanted stays. Returns how many skips cleared. */
export function clearSkippedCmaReactionPicks(): number {
  const cur = hydrate();
  let removed = 0;
  const next: PickMap = {};
  for (const [code, v] of Object.entries(cur)) {
    if (v === 'skip') {
      removed += 1;
      continue;
    }
    next[code] = v;
  }
  persist(next);
  return removed;
}

export function countCmaReactionPicks(picks?: PickMap): {
  all: number;
  wanted: number;
  skipped: number;
  undecided: number;
} {
  const map = picks ?? hydrate();
  let wanted = 0;
  let skipped = 0;
  for (const v of Object.values(map)) {
    if (v === 'want') wanted += 1;
    else if (v === 'skip') skipped += 1;
  }
  const all = CMA_REACTION_GALLERY.length;
  return { all, wanted, skipped, undecided: Math.max(0, all - wanted - skipped) };
}

export type CmaReactionPlayRole = 'laugh' | 'poke' | 'gasp';

const LAUGH_BURSTS = new Set(['laugh', 'giggle', 'ha', 'smile', 'groan']);
const POKE_BURSTS = new Set(['ouch', 'effort', 'yelp', 'gasp', 'um', 'ha', 'smile']);
const GASP_BURSTS = new Set(['gasp']);
const ARCHIVE = new Set<string>(CMA_REACTION_ARCHIVE_CODES);

function matchesPlayRole(clip: CmaReactionClip, role: CmaReactionPlayRole): boolean {
  if (role === 'poke') return clip.use === 'poke' || POKE_BURSTS.has(clip.burst);
  if (role === 'laugh') return LAUGH_BURSTS.has(clip.burst);
  if (role === 'gasp') return GASP_BURSTS.has(clip.burst);
  return false;
}

/** Catalog rows that can feed poke playback (excludes archive-only keepers). */
export function pokeRoleClips(opts?: {
  gender?: 'female' | 'male';
}): CmaReactionClip[] {
  return CMA_REACTION_GALLERY.filter((c) => {
    if (ARCHIVE.has(c.code)) return false;
    if (!matchesPlayRole(c, 'poke')) return false;
    if (opts?.gender && c.gender !== opts.gender) return false;
    return true;
  });
}

export function wantedCmaReactionClips(opts?: {
  gender?: 'female' | 'male';
  role?: CmaReactionPlayRole;
}): CmaReactionClip[] {
  const wanted = new Set(wantedCmaReactionCodes());
  return CMA_REACTION_GALLERY.filter((c) => {
    if (!wanted.has(c.code)) return false;
    if (opts?.gender && c.gender !== opts.gender) return false;
    if (opts?.role && !matchesPlayRole(c, opts.role)) return false;
    return true;
  });
}

/**
 * Poke playback pool from user picks:
 *  - Any Wanted poke-role clip for this gender → Wanted only
 *  - Else → full poke-role list minus Skipped (default = active ship set)
 */
export function enabledPokeReactionClips(opts: {
  gender: 'female' | 'male';
}): CmaReactionClip[] {
  const wanted = wantedCmaReactionClips({ gender: opts.gender, role: 'poke' });
  if (wanted.length) return wanted;
  const skipped = new Set(skippedCmaReactionCodes());
  return pokeRoleClips({ gender: opts.gender }).filter((c) => !skipped.has(c.code));
}

let wantedPlayCursor = 0;
let enabledPokePlayCursor = 0;

export function pickWantedCmaReactionPath(opts: {
  gender: 'female' | 'male';
  role: CmaReactionPlayRole;
  isPlayable?: (path: string) => boolean;
}): string | null {
  const pool = wantedCmaReactionClips(opts);
  if (!pool.length) return null;
  const n = pool.length;
  for (let i = 0; i < n; i++) {
    const clip = pool[wantedPlayCursor % n]!;
    wantedPlayCursor += 1;
    const path = cmaReactionPath(clip.file);
    if (!clip.file || !path) continue;
    if (opts.isPlayable && !opts.isPlayable(path)) continue;
    return path;
  }
  return null;
}

export function pickEnabledPokeReactionPath(opts: {
  gender: 'female' | 'male';
  preferPath?: string;
  isPlayable?: (path: string) => boolean;
}): string | null {
  const pool = enabledPokeReactionClips(opts);
  if (!pool.length) return null;
  if (opts.preferPath) {
    const hit = pool.find((c) => cmaReactionPath(c.file) === opts.preferPath);
    if (hit) {
      const path = cmaReactionPath(hit.file);
      if (!opts.isPlayable || opts.isPlayable(path)) return path;
    }
  }
  const n = pool.length;
  for (let i = 0; i < n; i++) {
    const clip = pool[enabledPokePlayCursor % n]!;
    enabledPokePlayCursor += 1;
    const path = cmaReactionPath(clip.file);
    if (!clip.file || !path) continue;
    if (opts.isPlayable && !opts.isPlayable(path)) continue;
    return path;
  }
  return null;
}

export function resetWantedCmaReactionRotation(): void {
  wantedPlayCursor = 0;
  enabledPokePlayCursor = 0;
}

export function cmaCodeFromPath(path: string): string | null {
  const m = path.match(/CMA\d{5}/);
  return m ? m[0]! : null;
}

export interface PokeSfxInventoryRow {
  code: string;
  path: string;
  gender: 'female' | 'male';
  burst: string;
  inList: boolean;
  selectable: boolean;
  usedByCharacter: boolean;
  source: 'zone' | 'gallery-poke' | 'legacy-main';
}

export function listPokeSfxInventory(zonePaths: readonly string[]): PokeSfxInventoryRow[] {
  const zoneSet = new Set(zonePaths);
  const byCode = new Map<string, PokeSfxInventoryRow>();
  for (const clip of pokeRoleClips()) {
    const path = cmaReactionPath(clip.file);
    const used = zoneSet.has(path);
    const legacy = Number(clip.code.slice(3)) >= 363;
    byCode.set(clip.code, {
      code: clip.code,
      path,
      gender: clip.gender,
      burst: clip.burst,
      inList: true,
      selectable: true,
      usedByCharacter: used,
      source: legacy ? 'legacy-main' : used ? 'zone' : 'gallery-poke',
    });
  }
  for (const path of zonePaths) {
    const code = cmaCodeFromPath(path);
    if (!code) {
      byCode.set(`orphan:${path}`, {
        code: '',
        path,
        gender: path.includes('/male/') ? 'male' : 'female',
        burst: 'unknown',
        inList: false,
        selectable: false,
        usedByCharacter: true,
        source: 'zone',
      });
      continue;
    }
    if (byCode.has(code)) {
      const row = byCode.get(code)!;
      row.usedByCharacter = true;
      if (row.source === 'gallery-poke') row.source = 'zone';
      continue;
    }
    byCode.set(code, {
      code,
      path,
      gender: path.includes('_male_') || path.includes('/male/') ? 'male' : 'female',
      burst: 'unknown',
      inList: false,
      selectable: false,
      usedByCharacter: true,
      source: 'zone',
    });
  }
  return [...byCode.values()].sort((a, b) => a.path.localeCompare(b.path));
}

export function forgetCmaReactionPickCache(): void {
  memory = {};
  loaded = false;
}
