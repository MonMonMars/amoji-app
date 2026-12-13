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
  | 'wow'
  // J-135 (2026-12-13): a reaction family the library already carried and the
  // rail had never offered (male CMA00495).
  | 'hey';

export type PokeReactionGender = 'female' | 'male';

export interface PokeReactionTake {
  code: string;
  /** Filename under /voice-clips/cma-reaction/ */
  file: string;
}

export interface PokeReactionSfx {
  /**
   * Owner-facing number, DERIVED from the seed order (1…N, no gaps). The owner
   * names chips by this number ("delete 3"), so it is never hand-edited: the
   * two seed lists in this file are the only input.
   */
  n: number;
  family: PokeReactionFamily;
  /**
   * Short take name when a family owns more than one chip on the rail, so the
   * picker can tell `Gasp` from `Gasp · Woven`. Two chips sharing a family must
   * never share a recording.
   */
  take?: string;
  /**
   * Recorded takes per character gender. A gender with no key is SILENT — the
   * owner decided on 2026-12-05 that a character must never borrow the other
   * gender's reaction ("Skip that sound for male characters entirely"). Do not
   * add a fallback to the other take.
   */
  takes: { female?: PokeReactionTake; male?: PokeReactionTake };
}

/**
 * The right-rail poke voices, built from an EXPLICIT OWNER KEEP LIST.
 *
 * Owner 2026-12-13 (J-135), verbatim, after the earlier prune list was never
 * shipped:
 *
 *   「the poke voice in the right, you still didn't delet yet」
 *
 * The instruction he is referring to, verbatim:
 *
 *   「Following are more comments on the right side in chat room, poke voice,
 *    but you can do them later... 1. keep 2, delete 3, keep 4, keep 5, delete
 *    6, keep 7, delete 8, keep 9, delete 10, keep 11, keep 12. 2. all the VXX
 *    are the same voices, please delete all VXX. 3. add more voice in here and
 *    allow scrolling, I will select」
 *
 * And, asked how numbering should behave, verbatim:
 *
 *   「keep the voice number I selected, delete the one I say delete, and no
 *    need gap. add new ones follow the biggest number」
 *
 * WHY THIS TABLE IS BUILT FROM TWO SEED LISTS
 * -------------------------------------------
 * His keep list is spoken in NUMBERS, and numbers are exactly what move when a
 * rail is trimmed. So the lists below name the SURVIVORS BY IDENTITY — the
 * family plus the exact CMA recording per gender — and every seed CARRIES THE
 * NUMBER HE SPOKE (`PokeRailSeed.n`). `buildPokeRail()` sorts by that number
 * and never renumbers, so a deleted slot stays empty and a survivor can never
 * slide into a number he did not approve. Reordering the input cannot change
 * which speakers are kept; deleting one cannot silently promote another; and
 * putting a deleted take back requires editing the constant, which a test
 * rejects.
 *
 * OWNER-CONFIRMED NUMBERING (2026-12-13, re-confirmed after J-135 renumbered
 * the survivors to 1…11 and he answered "As sent"):
 *
 *   #2  `oh`     CMA00480 / CMA00560  — kept, and the body-poke default
 *   #3  `huh`    CMA00496 / CMA00498  — DELETED
 *   #4  `gasp`   CMA00483             — kept
 *   #5  `ah`     CMA00557             — kept
 *   #6  `argh`   CMA00469 / CMA00645  — DELETED
 *   #7  `ow`     CMA00500 / CMA00561  — kept
 *   #8  `ouch`   CMA00623 / CMA00566  — DELETED
 *   #9  `giggle` CMA00364             — kept
 *   #10 `ha`     CMA00350             — DELETED
 *   #11 `um`     CMA00363             — kept
 *   #12 `wow`    CMA00366             — kept
 *   #13 `gasp` · Woven    CMA00360    — appended after the biggest kept number
 *   #14 `giggle` · Light  CMA00353    — appended
 *   #15 `what`  CMA00490 / CMA00550   — appended
 *   #16 `hey`   CMA00495 (male only)  — appended
 *
 * Slot #1 stays retired from the 2026-12-05 deletion. The deleted rows stay in
 * the catalogue and their binaries stay on disk (no binary deletions); they
 * just have no rail seed, so no painted chip or picker row can offer them.
 * They are also filtered out of the two audition surfaces that used to list the
 * raw catalogue (`EmotionClipRow`, `/sfx-gallery`).
 *
 * The earlier deletions are still binding: CMA00449 (old #1), CMA00489 (old
 * #3 `what`), CMA00536 (old #5), CMA00541 (old #4 `yelp`) from 2026-12-05,
 * plus `grunt` CMA00624 (2026-12-06) and `smile` CMA00354 (2026-12-07).
 * `tests/j135-poke-voice-rail.test.tsx` pins both the deleted and the kept
 * identities.
 *
 * One chip = one recorded performance. Two chips may share a FAMILY only when
 * their recordings differ and the second carries a take name (`Gasp`,
 * `Gasp · Woven`); no two chips may ever play the same bytes. The catalogue's
 * burst label is not authoritative: CMA00469 is the "Arggh! take3 argh"
 * performance (catalogued as `arrr`) and CMA00500 is the "ow voice 1"
 * performance (catalogued as `ouch`).
 *
 * A gender with no recording is SILENT and its chip is not rendered for that
 * character (see `pokeReactionSfxForGender` / `pokeVoiceChipsFor`). Today only
 * #11 `hey` is male-only.
 *
 * These are one-shot SFX: never route them through the speech queue or speak
 * them as sentences. The spoken poke lines remain `POKE_LINES` for body-hit
 * pokes; they are not this rail.
 */

/** One survivor of an owner keep/delete pass. Identity, never an index. */
export interface PokeRailSeed {
  /**
   * The owner-facing number he spoke ("keep 2", "delete 3"). It is explicit,
   * never derived, because deleting a chip must NOT renumber the survivors.
   * A retired number is simply absent from the rail (`POKE_RAIL_RETIRED_NUMBERS`).
   */
  n: number;
  family: PokeReactionFamily;
  /** Short take name when a family owns more than one chip (e.g. "Woven"). */
  take?: string;
  /** CMA code of the female recording, when that gender has one. */
  female?: string;
  /** CMA code of the male recording, when that gender has one. */
  male?: string;
}

/**
 * Kept on 2026-12-13 — his numbers 2 / 4 / 5 / 7 / 9 / 11 / 12, by identity.
 * `n` is written out, not positional: deleting #3/#6/#8/#10 must leave those
 * slots empty rather than sliding #4 down to #3.
 */
export const POKE_RAIL_KEEP_TAKES: readonly PokeRailSeed[] = [
  { n: 2, family: 'oh', female: 'CMA00480', male: 'CMA00560' },
  { n: 4, family: 'gasp', female: 'CMA00483' },
  { n: 5, family: 'ah', female: 'CMA00557' },
  { n: 7, family: 'ow', female: 'CMA00500', male: 'CMA00561' },
  { n: 9, family: 'giggle', female: 'CMA00364' },
  { n: 11, family: 'um', female: 'CMA00363' },
  { n: 12, family: 'wow', female: 'CMA00366' },
];

/**
 * Appended AFTER the highest kept number (12), per 「add new ones follow the
 * biggest number」, and drawn from the library this repo already ships — no new
 * engine, no paid voice, no relay change. The numbers are contiguous 13…16.
 */
export const POKE_RAIL_ADDED_TAKES: readonly PokeRailSeed[] = [
  { n: 13, family: 'gasp', take: 'Woven', female: 'CMA00360' },
  { n: 14, family: 'giggle', take: 'Light', female: 'CMA00353' },
  { n: 15, family: 'what', female: 'CMA00490', male: 'CMA00550' },
  { n: 16, family: 'hey', male: 'CMA00495' },
];

/**
 * Numbers the owner has retired from this rail. They are never re-used and no
 * survivor is renumbered into them. #1 was deleted on 2026-12-05; #3/#6/#8/#10
 * on 2026-12-13. A test pins the painted numbers against this list.
 */
export const POKE_RAIL_RETIRED_NUMBERS: readonly number[] = [1, 3, 6, 8, 10] as const;


/**
 * Every take the owner has deleted from this rail, in order of the instruction
 * that removed it. No seed may name one of these codes — the guard test fails
 * if a future agent tries to "restore" a voice he pruned.
 */
export const POKE_RAIL_DELETED_TAKES: readonly string[] = [
  'CMA00496', 'CMA00498', // 2026-12-13 — old #3 `huh`
  'CMA00469', 'CMA00645', // 2026-12-13 — old #6 `argh`
  'CMA00623', 'CMA00566', // 2026-12-13 — old #8 `ouch`
  'CMA00350', // 2026-12-13 — old #10 `ha`
  'CMA00449', // 2026-12-05 — old #1
  'CMA00489', // 2026-12-05 — old #3 `what` (its sibling take CMA00490 is new)
  'CMA00536', // 2026-12-05 — old #5
  'CMA00541', // 2026-12-05 — old #4 `yelp`
  'CMA00624', // 2026-12-06 — old #9 `grunt`
  'CMA00354', // 2026-12-07 — old #13 `smile`
] as const;

/**
 * True for a take the owner removed from the right rail.
 *
 * The catalogue row and MP3 stay on disk for audit (and for laugh/smile reuse),
 * but no owner-facing AUDITION surface may list one. The two surfaces that used
 * to paint the whole catalogue — `EmotionClipRow` on `/select` and
 * `/sfx-gallery` — filter with this predicate, so "delete" cannot leave a
 * deleted voice tappable somewhere else in the app.
 */
export function isPokeRailDeletedCode(code: string | null | undefined): boolean {
  if (!code) return false;
  return POKE_RAIL_DELETED_TAKES.includes(code.trim());
}

/**
 * The four-chip subset he pruned on 2026-12-13 (#3 huh, #6 argh, #8 ouch,
 * #10 ha), named so the rail/picker tests can assert them literally. Prefer
 * `isPokeRailDeletedCode()` / `auditionableCmaReactionClips()` for filtering:
 * a surface must never paint ANY deleted take, earlier rounds included.
 */
export const POKE_RAIL_DELETED_POKE_CODES: readonly string[] = [
  'CMA00496',
  'CMA00498',
  'CMA00469',
  'CMA00645',
  'CMA00623',
  'CMA00566',
  'CMA00350',
] as const;

/** Alias kept for J-137's tests: the predicate is the full deleted-take set. */
export function isPokeRailDeletedPokeCode(code: string | null | undefined): boolean {
  return isPokeRailDeletedCode(code);
}

/** `CMA_REACTION_GALLERY` minus every take the owner deleted from the rail. */
export function auditionableCmaReactionClips(): readonly CmaReactionClip[] {
  return CMA_REACTION_GALLERY.filter((clip) => !isPokeRailDeletedCode(clip.code));
}

/** Resolve a catalogue code to its shipped file. Throws if the row is gone. */
function railTake(code: string): PokeReactionTake {
  const row = cmaReactionByCode(code);
  if (!row) throw new Error(`poke rail seed ${code} is not in CMA_REACTION_GALLERY`);
  return { code: row.code, file: row.file };
}

/**
 * Build the rail from seed entries that carry the owner's own number.
 *
 * The seeds are SORTED by `n`, so a reordered input list still paints the same
 * column in the same order. Numbers are validated: a duplicate, a zero/negative
 * or non-integer number throws at module load, which is preferable to silently
 * painting two chips with the same face.
 */
export function buildPokeRail(seeds: readonly PokeRailSeed[]): PokeReactionSfx[] {
  const ordered = [...seeds].sort((a, b) => a.n - b.n);
  const seen = new Set<number>();
  return ordered.map((seed) => {
    if (!Number.isInteger(seed.n) || seed.n < 1) {
      throw new Error(`poke rail seed ${seed.family} has an invalid number ${seed.n}`);
    }
    if (seen.has(seed.n)) {
      throw new Error(`poke rail seed number ${seed.n} is duplicated`);
    }
    seen.add(seed.n);
    return {
      n: seed.n,
      family: seed.family,
      ...(seed.take ? { take: seed.take } : {}),
      takes: {
        ...(seed.female ? { female: railTake(seed.female) } : {}),
        ...(seed.male ? { male: railTake(seed.male) } : {}),
      },
    };
  });
}

/**
 * His seven kept chips at their original numbers (2…12 with retired slots),
 * then the library voices appended at 13…16. The array is ascending by `n`.
 */
export const POKE_REACTION_SFX: readonly PokeReactionSfx[] = buildPokeRail([
  ...POKE_RAIL_KEEP_TAKES,
  ...POKE_RAIL_ADDED_TAKES,
]);

/**
 * The owner-facing numbers on the right rail, top to bottom. Non-contiguous by
 * design: 1/3/6/8/10 are retired forever and no survivor moved into them.
 */
export const POKE_REACTION_NUMBERS: readonly number[] = POKE_REACTION_SFX.map((s) => s.n);

/** The chip the owner means by "the body-poke voice" — `oh`, chip #2. */
export const POKE_REACTION_DEFAULT_CHIP: PokeReactionSfx =
  POKE_REACTION_SFX.find((s) => s.family === 'oh') ?? POKE_REACTION_SFX[0]!;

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
