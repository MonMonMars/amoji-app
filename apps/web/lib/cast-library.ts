/**
 * Cast library — 89 owner-selected anime character CARDS (artwork only).
 *
 * Source: `free-library/characters/anime/<CharacterDir>/companion-<name>.png`
 * (off-repo, read-only). Each source card was 384x512 32-bit ARGB; the PNGs in
 * `public/cast-library/` are those files byte-for-byte, renamed to a lowercase
 * slug.
 *
 * IMPORTANT — these are NOT playable companions. No `.vrm` was imported: the
 * 89 models are ~1.4 GB and `public/models/*.vrm` is `.gitignore`d. Every
 * entry therefore has no 3D body, no greeting and no chat route. The only
 * surface that may render them is the `/cast` gallery (`app/cast/page.tsx`),
 * which states that plainly and never writes `prefs.character`.
 *
 * Licence: most models carry a VRoid Hub per-model grant ("Commercial use
 * Allowed. Attribution NOT required."). It is not CC0/MIT/Apache and must not
 * be relabelled as one. What ships here is the rendered card image, not the
 * model file.
 *
 * Attribution: four cards do NOT carry that blanket grant — their own
 * `LICENSE-*.txt` requires a visible creator credit (`creditRequired`, and
 * `creditName` for the name to show). The gallery renders that credit on the
 * card and in the detail sheet; cards without the requirement render no credit
 * line at all. Full per-card provenance: `data/cast-library.json` and
 * `public/cast-library/MANIFEST.md`.
 */

import data from '../data/cast-library.json';

export type CastLibraryGender = 'female' | 'male';

export interface CastLibraryCard {
  /** VRoid Hub library id from README.txt (`A###`). Stable per character. */
  id: string;
  /** Lowercase filename stem; also the public file stem. */
  slug: string;
  /** Character folder name exactly as the owner selected it. */
  name: string;
  gender: CastLibraryGender;
  /** Creator as written in README.txt; `unknown` when the source says so. */
  creator: string;
  /**
   * True when that character's own licence file requires a visible credit.
   * False for the standard VRoid Hub grant ("Attribution NOT required.").
   */
  creditRequired: boolean;
  /** Creator name to display when `creditRequired`; `null` otherwise. */
  creditName: string | null;
  /** VRoid Hub source URL from README.txt. */
  source: string;
  /** Public path, base-path applied at render time via assetUrl(). */
  card: string;
  bytes: number;
  width: number;
  height: number;
  /**
   * Only set when the folder could not yield a specific model URL, so the
   * bare Hub homepage is recorded instead. A148 Iinchou_JK is the only case.
   */
  provenanceNote?: string;
}

export const CAST_LIBRARY_VERSION = data.version;
export const CAST_LIBRARY_LICENSE = data.license;
export const CAST_LIBRARY_LICENSE_NOTE = data.licenseNote;
/** Why some cards carry a credit line while the licence line says otherwise. */
export const CAST_LIBRARY_CREDIT_NOTE = data.creditNote;

/** False by contract: no card here has a model, so none may be selected. */
export const CAST_LIBRARY_PLAYABLE = false;

export const CAST_LIBRARY_MODELS_IMPORTED = data.importedModels;

export const CAST_LIBRARY_CARDS: readonly CastLibraryCard[] = data.cards as CastLibraryCard[];

export const CAST_LIBRARY_COUNT = CAST_LIBRARY_CARDS.length;

export const CAST_LIBRARY_TOTAL_BYTES = CAST_LIBRARY_CARDS.reduce((n, c) => n + c.bytes, 0);

/** Cards whose own licence file requires the creator to be credited. */
export const CAST_LIBRARY_CREDIT_REQUIRED_CARDS: readonly CastLibraryCard[] =
  CAST_LIBRARY_CARDS.filter((c) => c.creditRequired);

export const CAST_LIBRARY_CREDIT_REQUIRED_COUNT = CAST_LIBRARY_CREDIT_REQUIRED_CARDS.length;

export type CastLibraryFilter = 'all' | CastLibraryGender;

/** Cards matching a gallery filter, in manifest order. */
export function castLibraryCards(filter: CastLibraryFilter): readonly CastLibraryCard[] {
  if (filter === 'all') return CAST_LIBRARY_CARDS;
  return CAST_LIBRARY_CARDS.filter((c) => c.gender === filter);
}

export function castLibraryCardById(id: string): CastLibraryCard | undefined {
  return CAST_LIBRARY_CARDS.find((c) => c.id === id);
}
