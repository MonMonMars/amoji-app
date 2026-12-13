// The owner's poke voice — which recorded reaction answers a poke on the body.
//
// Owner 2026-12-05: "add the poke voice button to the chat room."
//
// The right-hand rail already PREVIEWS eleven distinct reaction families for a
// female character (POKE_REACTION_SFX: oh / huh / gasp / ah / argh / ow / ouch
// / giggle / ha / um / wow), but a tap was fire-and-forget: nothing was
// remembered, so a body poke still answered with the zone table in
// lib/voice-clips.ts. This module is the missing half — a short, curated list
// the owner can pin, plus the persisted choice. The in-room surface on this
// branch is the numbered rail (`pokeVoiceChipsFor`); the optional overlay is
// not mounted while the rail owns the corner.
//
// 2026-12-07: chip 13 (`smile`, CMA00354) was deleted by the owner. It is no
// longer a picker option, so a stale pin that says CMA00354 fails closed and
// the body falls back to rail chip #2 (`oh`).
//
// 2026-12-07 (owner report "the poke voice still using the old poke voice"):
// the pin key is versioned per catalogue (`POKE_VOICE_CATALOGUE_VERSION`), so
// a pin written against an older rail cannot survive a renumber. Older keys
// are deleted on sight and never read. A live pin must still resolve to a
// NUMBERED RAIL TAKE in `POKE_REACTION_SFX` for the character's gender;
// anything else — deleted clip, unknown code, catalog-only extra, wrong
// gender — is removed from storage and the body answers chip #2. That is the
// difference between "ignores a bad value in memory" and "cannot keep serving
// a stale value".
//
// 2026-12-13 (J-137): the owner re-confirmed his original numbers after J-135
// had renumbered the survivors. The rail keeps 2 / 4 / 5 / 7 / 9 / 11 / 12,
// leaves 1 / 3 / 6 / 8 / 10 retired, and appends the library voices at 13–16.
// The catalogue version stays 3: a v3 pin is stored BY CODE, and every code a
// v3 pin can name is still a live take, so no migration is needed.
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
  type PokeReactionFamily,
  type PokeReactionSfx,
} from './cma-reaction-gallery';
import { cmaReactionPath } from './cma-reaction-gallery';
import type { Lang, StrKey } from './prefs';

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
 * overlay picker — the numbered poke reaction rail chips and the body-poke
 * reaction sound are the older shipped feature (J-014) and remain visible.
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

/**
 * The reaction families the picker can offer. It aliases the gallery union so
 * the rail and the picker cannot drift apart; the 2026-12-02 extras (`yelp`,
 * `arrr`) and the retired `grunt` are covered by the same type.
 */
export type PokeVoiceFamily = PokeReactionFamily;

export interface PokeVoiceOption {
  /** Stable code + selection key: the CMA id (CMA00350, CMA00621, …). */
  id: string;
  code: string;
  /** Filename under /voice-clips/cma-reaction/ (wiring convention). */
  file: string;
  gender: PokeVoiceGender;
  family: PokeVoiceFamily;
  /**
   * The owner-facing rail number this option sits on (2/4/5/7/9/11/12, then
   * 13… for appended library voices).
   * Absent for an extra batch take that is not a rail chip, so the panel never
   * invents a number the owner cannot see on the rail.
   */
  n?: number;
  /** Localized family label (prefs.ts STRINGS), when one exists. */
  labelKey?: StrKey;
  /**
   * Localized family label for families added after the prefs bank was frozen
   * (2026-12-06 round 2: smile / giggle / ha). Keeping the copy here means this
   * change does not have to touch the shared, dirty `prefs.ts`.
   */
  labelText?: Record<Lang, string>;
  /**
   * Second take of the same family — the source take name, kept distinct the
   * same way `clipButtonLabel()` keeps CLIP_LIBRARY takes distinct
   * ("Laugh · oga"). Proper nouns are not translated.
   */
  take?: string;
  /** True for the owner's 2026-12-02 poke batch (new in this repo). */
  added?: '2026-12-02';
}

const FAMILY_LABEL_KEY: Partial<Record<PokeVoiceFamily, StrKey>> = {
  ouch: 'pokeVoiceOuch',
  oh: 'pokeVoiceOh',
  what: 'pokeVoiceWhat',
  yelp: 'pokeVoiceYelp',
  arrr: 'pokeVoiceArrr',
  huh: 'pokeVoiceHuh',
  gasp: 'pokeVoiceGasp',
  ah: 'pokeVoiceAh',
  ow: 'pokeVoiceOw',
  argh: 'pokeVoiceArgh',
};

/** New families whose labels did not exist in the prefs bank yet. */
const FAMILY_LABEL_TEXT: Partial<Record<PokeVoiceFamily, Record<Lang, string>>> = {
  // `smile` was removed here with rail chip 13 on 2026-12-07.
  giggle: { en: 'Giggle', yue: '偷笑', zh: '偷笑', ja: 'くすっ' },
  ha: { en: 'Ha', yue: '哈哈', zh: '哈哈', ja: 'はっ' },
  um: { en: 'Um', yue: '嗯…', zh: '嗯…', ja: 'うーん' },
  wow: { en: 'Wow', yue: '哇', zh: '哇', ja: 'わっ' },
  // J-135 (2026-12-13): the library already held this male reaction.
  hey: { en: 'Hey', yue: '喂', zh: '喂', ja: 'ねえ' },
};

/**
 * 2026-12-02 poke batch — the nine clips worth wiring.
 *
 * Every one is CC0, universal (language-neutral), 0.44–1.07 s, and a DIFFERENT
 * source recording from the rail's older families. Deliberately excluded:
 *  · CMA00556 (1.38 s "Huh?" — outlives the 1.2 s reaction window),
 *  · CMA00559 (1.99 s groan — same),
 *  · CMA00622 / CMA00625 (1.202 s — just over budget),
 *  · the long ouch/grunt runs (CMA00572–617), which are near-duplicate takes of
 *    families the rail already covers; they stay in the gallery, not on disk here.
 */
const NEW_POKE_VOICE_CLIPS: readonly PokeVoiceOption[] = [
  { id: 'CMA00621', code: 'CMA00621', file: 'CMA00621_universal_female_ah.mp3', gender: 'female', family: 'ah', labelKey: FAMILY_LABEL_KEY.ah, take: 'Ah-HA', added: '2026-12-02' },
  { id: 'CMA00557', code: 'CMA00557', file: 'CMA00557_universal_female_ah.mp3', gender: 'female', family: 'ah', labelKey: FAMILY_LABEL_KEY.ah, take: 'Reitanna', added: '2026-12-02' },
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

/** Localized label for a family, from the prefs bank or the round-2 bank here. */
function familyLabels(family: PokeVoiceFamily): Pick<PokeVoiceOption, 'labelKey' | 'labelText'> {
  const labelKey = FAMILY_LABEL_KEY[family];
  const labelText = FAMILY_LABEL_TEXT[family];
  return {
    ...(labelKey ? { labelKey } : {}),
    ...(labelText ? { labelText } : {}),
  };
}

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
    family: sfx.family,
    // Two chips of one family (Gasp / Gasp · Woven) are told apart by the take
    // name; a lone chip keeps the plain family label.
    ...(sfx.take ? { take: sfx.take } : {}),
    // The number the owner sees inside the rail chip. The panel repeats it so
    // "keep 7, delete 12" is unambiguous in both surfaces.
    n: sfx.n,
    ...familyLabels(sfx.family),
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
 * The non-rail extras in `NEW_POKE_VOICE_CLIPS` are CATALOG-ONLY, exactly as
 * J-035 described them: a second female `ah` take plus male `yelp` / `arrr`
 * whose families are not chips. They are not pickable body voices because a
 * body voice must be a NUMBERED rail take ("add number to the voices in side
 * the Poke voice button on the right, so I can tell you which one to keep",
 * J-038). Keeping them out of `POKE_VOICE_OPTIONS` is also what makes the
 * 2026-12-07 guarantee checkable: every resolvable body-voice code is in
 * `POKE_REACTION_SFX`.
 */

/**
 * Rail takes only. Every option is a numbered chip in `POKE_REACTION_SFX`, so
 * `recordedPokeClip` can never resolve a clip outside the current rail (the
 * 2026-12-07 report: an old take was still answering the body).
 */
export const POKE_VOICE_OPTIONS: readonly PokeVoiceOption[] = RAIL_VOICE_OPTIONS;

/** True when a code is a live rail take (the only kind of body-voice pin). */
export function isRailPokeVoiceCode(code: string | null | undefined): boolean {
  if (!code) return false;
  const c = code.trim();
  for (const sfx of POKE_REACTION_SFX) {
    for (const gender of ['female', 'male'] as const) {
      if (sfx.takes[gender]?.code === c) return true;
    }
  }
  return false;
}

const OPTION_BY_CODE = new Map(POKE_VOICE_OPTIONS.map((o) => [o.code, o]));

export function pokeVoiceOptionsFor(gender: PokeVoiceGender): readonly PokeVoiceOption[] {
  return POKE_VOICE_OPTIONS.filter((o) => o.gender === gender);
}

export function pokeVoiceOptionByCode(code: string | null | undefined): PokeVoiceOption | null {
  if (!code) return null;
  return OPTION_BY_CODE.get(code.trim()) ?? null;
}

/**
 * The owner-facing rail number for a code, or null for an extra batch take that
 * has no rail slot. `null` is honest: the panel does not invent a number the
 * rail does not show.
 */
export function pokeVoiceNumberFor(code: string | null | undefined): number | null {
  return pokeVoiceOptionByCode(code)?.n ?? null;
}

/** Playable path for a code, or null when it is not a shipped option. */
export function pokeVoicePath(code: string | null | undefined): string | null {
  const option = pokeVoiceOptionByCode(code);
  return option ? cmaReactionPath(option.file) : null;
}

/**
 * Catalogue version for the persisted pin. BUMP THIS whenever the numbered
 * rail changes meaning (a chip added, removed, renumbered or given a new
 * recording). The key is derived from it, so old pins are simply not found —
 * they can never resurrect a deleted clip (`CMA00354`) or serve last week's
 * take while the rail shows a different one.
 *
 * v1 → v2 (2026-12-07): chip 13 deleted, every chip renumbered 2…12, and the
 * owner reported the old voice still answering the body.
 *
 * v2 → v3 (2026-12-13, J-135): the owner's keep list went live. Four chips
 * deleted (#3 `huh`, #6 `argh`, #8 `ouch`, #10 `ha`), four library voices
 * appended. J-135 briefly renumbered the survivors 1…7; J-137 restored the
 * owner-confirmed numbers (2 / 4 / 5 / 7 / 9 / 11 / 12) without changing which
 * recordings are live. A v2 pin can name a deleted take (`CMA00496`,
 * `CMA00469`, `CMA00623`, `CMA00350`), so the v2 key is not read, not
 * migrated, and deleted on sight. The body falls back to chip #2 (`oh`), which
 * is the same recording as the old chip #2 default.
 */
export const POKE_VOICE_CATALOGUE_VERSION = 3;

/**
 * The live pin key, written out in full so a `grep -n "amoji.pokeVoice"` on
 * this file shows the generation it writes and the one it deletes.
 */
export const POKE_VOICE_KEY_V3 = 'amoji.pokeVoice.v3';

/** localStorage key. One value: the chosen CMA code, absent = chip #2 default. */
export const POKE_VOICE_KEY = POKE_VOICE_KEY_V3;

/**
 * Older catalogue keys. They are DELETED on sight when the pin is read or
 * written; never parsed, never migrated. A pin written for a rail that no
 * longer exists is exactly the "old poke voice" the owner is still hearing.
 *
 * v2 joined this list on 2026-12-13 (J-135) — the prune changed what every
 * number means, so a v2 take can be one the owner deleted.
 */
export const POKE_VOICE_LEGACY_KEYS: readonly string[] = [
  'amoji.pokeVoice.v1',
  'amoji.pokeVoice.v2',
];

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // private mode / SSR
  }
}

/** Remove every pin from an older catalogue generation. */
function dropLegacyPokeVoiceKeys(ls: Storage | null): void {
  if (!ls) return;
  for (const key of POKE_VOICE_LEGACY_KEYS) {
    try {
      if (ls.getItem(key) != null) ls.removeItem(key);
    } catch {
      /* private mode — nothing to do */
    }
  }
}

/** Stored values from older builds may be JSON strings (`"CMA00480"`). */
function normalizeStoredCode(raw: string): string {
  let v = raw.trim();
  if (v.startsWith('"') && v.endsWith('"') && v.length >= 2) {
    try {
      const parsed = JSON.parse(v) as unknown;
      if (typeof parsed === 'string') v = parsed.trim();
    } catch {
      /* leave the raw value; it will fail lookup below */
    }
  }
  return v;
}

/**
 * The stored choice, or null.
 *
 * Fail-closed is not enough on its own: the live value must resolve to a
 * NUMBERED RAIL TAKE for the current catalogue. A value that does not is
 * removed from storage (not silently kept for the next read) and the body
 * returns null — which `recordedPokeClip` maps to rail chip #2 (`oh`).
 *
 * A pin for the OTHER gender is kept: the picker is per gender and switching
 * the on-stage character must not delete the opposite gender's choice.
 */
export function loadPokeVoiceCode(gender?: PokeVoiceGender): string | null {
  const ls = storage();
  if (!ls) return null;
  dropLegacyPokeVoiceKeys(ls);
  let raw: string | null = null;
  try {
    raw = ls.getItem(POKE_VOICE_KEY);
  } catch {
    return null;
  }
  if (raw == null) return null;
  const code = normalizeStoredCode(raw);
  const option = pokeVoiceOptionByCode(code);
  if (!option || !isRailPokeVoiceCode(option.code)) {
    try { ls.removeItem(POKE_VOICE_KEY); } catch { /* private mode */ }
    return null;
  }
  if (gender && option.gender !== gender) return null;
  return option.code;
}

/** Persist a choice. `null` clears it (Auto). Returns the stored code, or null. */
export function savePokeVoiceCode(code: string | null): string | null {
  const ls = storage();
  dropLegacyPokeVoiceKeys(ls);
  if (code === null) {
    try {
      ls?.removeItem(POKE_VOICE_KEY);
    } catch {
      /* private mode */
    }
    return null;
  }
  const option = pokeVoiceOptionByCode(code);
  if (!option || !isRailPokeVoiceCode(option.code)) return null;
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
