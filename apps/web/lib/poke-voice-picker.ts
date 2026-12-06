// The owner's poke voice — which recorded reaction answers a poke on the body.
//
// Owner 2026-12-05: "add the poke voice button to the chat room."
//
// The right-hand rail already PREVIEWS seven distinct reaction families
// (POKE_REACTION_SFX: ouch / oh / what / yelp / arrr / huh / gasp), but a tap
// was fire-and-forget: nothing was remembered, so a body poke still answered
// with the zone table in lib/voice-clips.ts. This module is the missing half —
// a short, curated list the owner can pin, plus the persisted choice.
//
// Rules (the same ones the poke SFX already lives by):
//  - language-neutral only: every clip is `universal/{gender}` under
//    public/voice-clips/cma-reaction/, so an English or Cantonese companion
//    never yelps in Japanese;
//  - one shot, shorter than POKE_REACTION_MS (pinned by tests), because a clip
//    that outlives the recoil reads as the wrong sound;
//  - never TTS: these are sounds, not sentences, so they never reach speak();
//  - a stored code is fail-closed: unknown, corrupt or wrong-gender values
//    resolve to null and the zone table keeps working.
//
// The 2026-12-02 batch (CMA00556–CMA00652) is catalogued in the owner's SFX
// library but was not in this repo. Only the smallest distinct set is wired
// here (see NEW_POKE_VOICE_CLIPS); the rest stay in the gallery for a later
// Want pass, so the Pages size budget does not grow for near-duplicate takes.

import {
  POKE_REACTION_SFX,
  type PokeReactionSfx,
} from './cma-reaction-gallery';
import { cmaReactionPath } from './cma-reaction-gallery';
import type { StrKey } from './prefs';

/**
 * J-029 — quarantine, not rejection.
 *
 * Owner decision 2026-12-05: "Auto-hide the poke voice in chat until the mic is
 * confirmed working." The poke voice picker landed the same day the mic broke,
 * so two new audio surfaces in one room made a silent poke clip read as a dead
 * microphone. While this is false the chat room does not mount
 * `components/PokeVoicePicker.tsx`; the component, the clips under
 * `public/voice-clips/cma-reaction/` and their tests all stay on disk.
 *
 * Re-enable: change `false` to `true`. Nothing else. This flag gates ONLY the
 * new picker — the seven poke reaction rail chips and the body-poke reaction
 * sound are the older shipped feature (J-014) and remain visible.
 *
 * 2026-12-05 (J-035) — SUPERSEDED, flag flipped to `true`. The owner explicitly
 * asked to *select* a new poke voice in the chat room: "delete others, and move
 * in new poke voice for me to select." A hidden picker cannot be selected from,
 * so this request supersedes the J-029 quarantine. J-029's concern (a silent
 * poke clip being mistaken for a dead mic) is not deleted — it is accepted as a
 * risk of shipping the owner's own request. Keep the flag and the constant; this
 * is a one-line reversal if the mic confusion returns.
 */
export const POKE_VOICE_IN_CHAT_ENABLED = true;

export type PokeVoiceGender = 'female' | 'male';

/** The reaction families on the rail, plus the 2026-12-02 batch's extra ones. */
export type PokeVoiceFamily =
  | 'ouch' | 'oh' | 'what' | 'yelp' | 'arrr' | 'huh' | 'gasp'
  | 'ah' | 'grunt' | 'ow' | 'argh';

export interface PokeVoiceOption {
  /** Stable code + selection key: the CMA id (CMA00350, CMA00621, …). */
  id: string;
  code: string;
  /** Filename under /voice-clips/cma-reaction/ (wiring convention). */
  file: string;
  gender: PokeVoiceGender;
  family: PokeVoiceFamily;
  /** Localized family label (prefs.ts STRINGS). */
  labelKey: StrKey;
  /**
   * Second take of the same family — the source take name, kept distinct the
   * same way `clipButtonLabel()` keeps CLIP_LIBRARY takes distinct
   * ("Laugh · oga"). Proper nouns are not translated.
   */
  take?: string;
  /** True for the owner's 2026-12-02 poke batch (new in this repo). */
  added?: '2026-12-02';
}

const FAMILY_LABEL_KEY: Record<PokeVoiceFamily, StrKey> = {
  ouch: 'pokeVoiceOuch',
  oh: 'pokeVoiceOh',
  what: 'pokeVoiceWhat',
  yelp: 'pokeVoiceYelp',
  arrr: 'pokeVoiceArrr',
  huh: 'pokeVoiceHuh',
  gasp: 'pokeVoiceGasp',
  ah: 'pokeVoiceAh',
  grunt: 'pokeVoiceGrunt',
  ow: 'pokeVoiceOw',
  argh: 'pokeVoiceArgh',
};

/**
 * 2026-12-02 poke batch — the ten clips worth wiring.
 *
 * Every one is CC0, universal (language-neutral), 0.44–1.07 s, and a DIFFERENT
 * source recording from the seven rail chips. Deliberately excluded:
 *  · CMA00556 (1.38 s "Huh?" — outlives the 1.2 s reaction window),
 *  · CMA00559 (1.99 s groan — same),
 *  · CMA00622 / CMA00625 (1.202 s — just over budget),
 *  · the long ouch/grunt runs (CMA00572–617), which are near-duplicate takes of
 *    families the rail already covers; they stay in the gallery, not on disk here.
 */
const NEW_POKE_VOICE_CLIPS: readonly PokeVoiceOption[] = [
  { id: 'CMA00621', code: 'CMA00621', file: 'CMA00621_universal_female_ah.mp3', gender: 'female', family: 'ah', labelKey: FAMILY_LABEL_KEY.ah, take: 'Ah-HA', added: '2026-12-02' },
  { id: 'CMA00557', code: 'CMA00557', file: 'CMA00557_universal_female_ah.mp3', gender: 'female', family: 'ah', labelKey: FAMILY_LABEL_KEY.ah, take: 'Reitanna', added: '2026-12-02' },
  { id: 'CMA00624', code: 'CMA00624', file: 'CMA00624_universal_female_grunt.mp3', gender: 'female', family: 'grunt', labelKey: FAMILY_LABEL_KEY.grunt, take: 'Expiration hit', added: '2026-12-02' },
  { id: 'CMA00623', code: 'CMA00623', file: 'CMA00623_universal_female_ouch.mp3', gender: 'female', family: 'ouch', labelKey: FAMILY_LABEL_KEY.ouch, take: 'Aie', added: '2026-12-02' },
  { id: 'CMA00561', code: 'CMA00561', file: 'CMA00561_universal_male_ow.mp3', gender: 'male', family: 'ow', labelKey: FAMILY_LABEL_KEY.ow, take: 'Ow', added: '2026-12-02' },
  { id: 'CMA00565', code: 'CMA00565', file: 'CMA00565_universal_male_yelp.mp3', gender: 'male', family: 'yelp', labelKey: FAMILY_LABEL_KEY.yelp, take: 'The Yelp', added: '2026-12-02' },
  { id: 'CMA00566', code: 'CMA00566', file: 'CMA00566_universal_male_ouch.mp3', gender: 'male', family: 'ouch', labelKey: FAMILY_LABEL_KEY.ouch, take: 'Funny hurt', added: '2026-12-02' },
  { id: 'CMA00642', code: 'CMA00642', file: 'CMA00642_universal_male_arrr.mp3', gender: 'male', family: 'arrr', labelKey: FAMILY_LABEL_KEY.arrr, take: 'Arrrch', added: '2026-12-02' },
  { id: 'CMA00645', code: 'CMA00645', file: 'CMA00645_universal_male_argh.mp3', gender: 'male', family: 'argh', labelKey: FAMILY_LABEL_KEY.argh, take: 'Arrggh', added: '2026-12-02' },
  { id: 'CMA00560', code: 'CMA00560', file: 'CMA00560_universal_male_oh.mp3', gender: 'male', family: 'oh', labelKey: FAMILY_LABEL_KEY.oh, take: 'Ooh', added: '2026-12-02' },
];

/** Codes the 2026-12-02 batch contributed, whether they own a rail slot or not. */
const NEW_BATCH_CODES = new Set(NEW_POKE_VOICE_CLIPS.map((o) => o.code));

/**
 * One picker row for a rail take, or `null` when that chip has no recording for
 * this gender. The chip stores both takes under `takes`, so the picker lists
 * exactly the clips the rail can actually play — never a parallel copy. Batch
 * takes are marked NEW, wherever they sit.
 */
function railVoiceOption(
  sfx: PokeReactionSfx,
  gender: PokeVoiceGender,
): PokeVoiceOption | null {
  const take = sfx.takes[gender];
  if (!take) return null;
  return {
    id: take.code,
    code: take.code,
    file: take.file,
    gender,
    family: sfx.family as PokeVoiceFamily,
    labelKey: FAMILY_LABEL_KEY[sfx.family],
    ...(NEW_BATCH_CODES.has(take.code) ? { added: '2026-12-02' as const } : {}),
  };
}

/**
 * Every recorded rail take first (J-035 kept 2 / 6 / 7 and added four new
 * families), so the picker is always a superset of the rail — never a parallel
 * system — and a male character sees only male recordings. A chip whose gender
 * has no take contributes nothing here, exactly as it plays nothing on the rail.
 */
const RAIL_VOICE_OPTIONS: readonly PokeVoiceOption[] = POKE_REACTION_SFX.flatMap((sfx) => {
  const options: PokeVoiceOption[] = [];
  for (const gender of ['female', 'male'] as const) {
    const option = railVoiceOption(sfx, gender);
    if (option) options.push(option);
  }
  return options;
});

/**
 * Batch clips that do NOT already own a rail slot for their gender: a second
 * female `ah` take, plus male `ow` / `yelp` / `arrr`. The other six batch codes
 * now sit on the rail itself, so listing them twice would duplicate the picker.
 */
const EXTRA_NEW_CLIPS: readonly PokeVoiceOption[] = NEW_POKE_VOICE_CLIPS.filter(
  (o) => !RAIL_VOICE_OPTIONS.some((rail) => rail.gender === o.gender && rail.code === o.code),
);

/** Rail takes, then the batch extras. Order is the picker order, per gender. */
export const POKE_VOICE_OPTIONS: readonly PokeVoiceOption[] = [
  ...RAIL_VOICE_OPTIONS,
  ...EXTRA_NEW_CLIPS,
];

const OPTION_BY_CODE = new Map(POKE_VOICE_OPTIONS.map((o) => [o.code, o]));

export function pokeVoiceOptionsFor(gender: PokeVoiceGender): readonly PokeVoiceOption[] {
  return POKE_VOICE_OPTIONS.filter((o) => o.gender === gender);
}

export function pokeVoiceOptionByCode(code: string | null | undefined): PokeVoiceOption | null {
  if (!code) return null;
  return OPTION_BY_CODE.get(code.trim()) ?? null;
}

/** Playable path for a code, or null when it is not a shipped option. */
export function pokeVoicePath(code: string | null | undefined): string | null {
  const option = pokeVoiceOptionByCode(code);
  return option ? cmaReactionPath(option.file) : null;
}

/** localStorage key. One value: the chosen CMA code, absent = zone table. */
export const POKE_VOICE_KEY = 'amoji.pokeVoice.v1';

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // private mode / SSR
  }
}

/**
 * The stored choice, or null.
 *
 * Fail-closed: an unknown code, a corrupt value or a code that belongs to the
 * other gender all read as "no choice", so the shipped zone table answers.
 */
export function loadPokeVoiceCode(gender?: PokeVoiceGender): string | null {
  const ls = storage();
  if (!ls) return null;
  let raw: string | null = null;
  try {
    raw = ls.getItem(POKE_VOICE_KEY);
  } catch {
    return null;
  }
  const option = pokeVoiceOptionByCode(raw);
  if (!option) return null;
  if (gender && option.gender !== gender) return null;
  return option.code;
}

/** Persist a choice. `null` clears it (Auto). Returns the stored code, or null. */
export function savePokeVoiceCode(code: string | null): string | null {
  const ls = storage();
  if (code === null) {
    try {
      ls?.removeItem(POKE_VOICE_KEY);
    } catch {
      /* private mode */
    }
    return null;
  }
  const option = pokeVoiceOptionByCode(code);
  if (!option) return null;
  try {
    ls?.setItem(POKE_VOICE_KEY, option.code);
  } catch {
    /* private mode — the in-memory value still drives this tap */
  }
  return option.code;
}

/** True when the owner pinned a voice for this gender. */
export function hasOwnerPokeVoice(gender: PokeVoiceGender): boolean {
  return loadPokeVoiceCode(gender) !== null;
}

/**
 * The pinned clip for this gender, or null for "use the zone table".
 * Read at playback time (recordedPokeClip), so a pick applies to the next tap.
 */
export function ownerPokeVoicePath(gender: PokeVoiceGender): string | null {
  const code = loadPokeVoiceCode(gender);
  return code ? pokeVoicePath(code) : null;
}
