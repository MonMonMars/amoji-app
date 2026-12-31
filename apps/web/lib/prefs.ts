'use client';
// User preferences: character, background, language — persisted locally.
// r2026-10-04.80 (Master Simon): portrait paths re-synced — the rebadged
// cast's thumbnails pointed at old source-file names (elio/robert/mikel/
// cyrus/mimi/olivia/kael) that no longer exist under /portraits, so Cloud /
// Robbie / Mika / Anchor / Ruby / Snowy / Alan showed stale or missing art.
// The pngs were renamed to character ids in r52; prefs now matches.
// r2026-10-05.102: `statusPreparing` string for the name plate's
// indeterminate "preparing…" loading state (see StatusPlate / load-progress).
import { useEffect, useState } from 'react';
import { DEFAULT_VOLUME, isVolumeStep, type VolumeStep } from './audio-levels';
import { DEFAULT_MUSIC_PHASE, normalizeMusicPhase, type MusicPhase } from './music-phase';
import { scheduleStatePush } from './backend-client';
import { fitUiScript } from './cjk-script';

export type Lang = 'en' | 'yue' | 'zh' | 'ja';

export interface CharacterDef {
  id: string;
  name: string;
  gender: 'female' | 'male';
  accent: string;
  /** portrait image under /portraits, or an absolute https URL (remote thumb) */
  image?: string;
  /**
   * drop-in VRM under /models — the live cast lives in /models/want
   * (write `want/<slug>.vrm`). VRM 1.0 loads through three-vrm (VRMA idle
   * clip eligible); VRM 0.x legacy rigs load through the generic avatar path
   * (auto-calibrated facing + arms, procedural idle, expression aliasing).
   * Any load failure falls back to seed-san.vrm — see ASSET_MANIFEST.md.
   *  Absolute https URLs pass through unchanged (remote community cast, r104).
   */
  model?: string;
  tagline: Record<Lang, string>;
  /** extra system-prompt personality on top of the base companion prompt */
  persona: string;
  /** wholesome enough for Kid Mode selection */
  kidSafe?: boolean;
  /** preferred neural voice per locale (edge-tts neural catalog) */
  voiceHint?: { yue: string; en: string };
  /**
   * What the chat stage draws. Absent (every shipped want-cast entry) means
   * `vrm`. `face2d` is a 2D face: it deliberately has no `model`, and every
   * render path must check this BEFORE the VRM candidate/seed-san fallback.
   * See lib/robot-character.ts.
   */
  render?: 'vrm' | 'face2d';
  /**
   * Which 2D renderer a `face2d` character uses. Absent = the original
   * LED-matrix robot face (Pixel), so old saved picks keep their exact look.
   * `soft` = the original illustrated face in lib/soft-face/ (Mira).
   */
  faceStyle?: 'led' | 'soft';
}

// ---------------------------------------------------------------------------
// Cast — free-library WANT list (46). Realistic keepers A459–A468 removed from public roster.
// Original models stream from GitHub Release `free-library-want-2026-10-12`.
// Generated data: characters-want.ts (node scripts/generate-want-cast.mjs).
// Universal load fallback remains seed-san.vrm (see ASSET_MANIFEST.md).
// ---------------------------------------------------------------------------
import { CHARACTERS_WANT, WANT_CAST_RELEASE } from './characters-want';
import { RETIRED_CAST_IDS } from './castNo';
import { isHiddenCast } from './cast-adjust';
import { ROBOT_FACE_CHARACTER } from './robot-character';
import { SOFT_FACE_CHARACTER } from './soft-character';

export { WANT_CAST_RELEASE };
/**
 * The generated VRM want-list cast. Kept exactly as generated: voice, credits,
 * thumb-bake and personality tables iterate this list and must never receive a
 * body-less character. Pickable UIs use ALL_CHARACTERS below.
 */
export const CHARACTERS: CharacterDef[] = CHARACTERS_WANT as CharacterDef[];

/**
 * Everything the user can pick: the VRM want cast plus cast members that are
 * not generated from want-roster.json (today: the 2D robot face Pixel and the
 * illustrated 2D face Mira). Selection, prefs validation and characterById
 * resolve against this list; art/voice tables that assume a VRM keep using
 * CHARACTERS.
 */
export const ALL_CHARACTERS: CharacterDef[] = [...CHARACTERS, ROBOT_FACE_CHARACTER, SOFT_FACE_CHARACTER];

export type FxKind =
  | 'stars' | 'shimmer' | 'embers' | 'petals' | 'bubbles'
  | 'rain' | 'fireflies' | 'snow' | 'neon';

export interface BackgroundDef {
  id: string;
  nameKey: string;
  /** gradient fallback (offline / while the image loads) */
  css: string;
  /** ambient 3D-scene tint */
  scene: string;
  /** light rig for the 3D scene — neutral daylight outdoors, soft neutral
   * room light indoors (r2026-10-04.77) */
  setting: 'outdoor' | 'indoor';
  /** painted anime backdrop under /backgrounds */
  image?: string;
  /** animated particle layer drawn over the image */
  fx?: FxKind;
  /** bright/friendly enough for Kid Mode selection */
  kidSafe?: boolean;
}

// Painted anime scenes. Order is daytime → nighttime, left to right on the
// selection strip (A meadow noon … L milky way). Letters stay stable when
// Kid Mode hides a scene, the same way character numbers stay stable.
export const BACKGROUNDS: BackgroundDef[] = [
  { id: 'meadow', nameKey: 'bgMeadow', css: 'linear-gradient(180deg, #7dd3fc 0%, #86efac 60%, #166534 100%)', scene: '#123a24', setting: 'outdoor',
    image: '/backgrounds/meadow.jpg', fx: 'fireflies', kidSafe: true },
  { id: 'sakura', nameKey: 'bgSakura', css: 'radial-gradient(ellipse at 50% -20%, #fb7185 0%, #581c87 55%, #1e1033 100%)', scene: '#2a0f45', setting: 'outdoor',
    image: '/backgrounds/sakura.jpg', fx: 'petals', kidSafe: true },
  { id: 'sunset', nameKey: 'bgSunset', css: 'linear-gradient(180deg, #312e81 0%, #be185d 55%, #f97316 100%)', scene: '#2a1245', setting: 'outdoor',
    image: '/backgrounds/sunset.jpg', fx: 'fireflies', kidSafe: true },
  { id: 'cloudsea', nameKey: 'bgCloudsea', css: 'radial-gradient(ellipse 680px 170px at 45% 85%, rgba(255,255,255,.6), transparent 70%), linear-gradient(180deg, #1d2b64 0%, #b83b8c 42%, #ffb26b 74%, #ffe3a3 100%)', scene: '#3b1d5c', setting: 'outdoor',
    image: '/backgrounds/cloudsea.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'rain',   nameKey: 'bgRain',   css: 'linear-gradient(180deg, #0f172a 0%, #1e293b 50%, #020617 100%)', scene: '#0b1220', setting: 'outdoor',
    image: '/backgrounds/rain.jpg', fx: 'rain' },
  { id: 'ember',  nameKey: 'bgEmber',  css: 'radial-gradient(ellipse at 50% 130%, #7c2d12 0%, #1c0a06 65%)', scene: '#200b06', setting: 'indoor',
    image: '/backgrounds/ember.jpg', fx: 'embers' },
  { id: 'neon', nameKey: 'bgNeon', css: 'radial-gradient(circle at 18% 82%, rgba(34,211,238,.55), transparent 34%), linear-gradient(180deg, #05010f 0%, #2a1157 75%, #0b0620 100%)', scene: '#0b0620', setting: 'indoor',
    image: '/backgrounds/neon.jpg', fx: 'neon' },
  { id: 'aurora', nameKey: 'bgAurora', css: 'linear-gradient(180deg, #022c22 0%, #065f46 45%, #0f172a 100%)', scene: '#052e24', setting: 'outdoor',
    image: '/backgrounds/aurora.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'snowmoon', nameKey: 'bgSnowmoon', css: 'radial-gradient(circle at 72% 20%, rgba(255,255,255,.95) 0%, transparent 19%), linear-gradient(180deg, #0a1633 0%, #274a7a 100%)', scene: '#101f3d', setting: 'outdoor',
    image: '/backgrounds/snowmoon.jpg', fx: 'snow', kidSafe: true },
  { id: 'abyss',  nameKey: 'bgAbyss',  css: 'radial-gradient(ellipse at 50% 40%, #0c4a6e 0%, #082f49 40%, #020617 100%)', scene: '#04121f', setting: 'outdoor',
    image: '/backgrounds/abyss.jpg', fx: 'bubbles' },
  { id: 'void',   nameKey: 'bgVoid',   css: 'radial-gradient(ellipse at 50% 120%, #1e1b4b 0%, #0a0a0f 60%)', scene: '#0a0a0f', setting: 'outdoor',
    image: '/backgrounds/void.jpg', fx: 'stars' },
  { id: 'galaxy', nameKey: 'bgGalaxy', css: 'radial-gradient(ellipse 150% 55% at 50% 26%, rgba(255,255,255,.13), transparent 62%), linear-gradient(180deg, #020210 0%, #161244 100%)', scene: '#0b0b26', setting: 'outdoor',
    image: '/backgrounds/galaxy.jpg', fx: 'stars', kidSafe: true },
  { id: 'beach', nameKey: 'bgBeach', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 40%, #fde68a 100%)', scene: '#0e7490', setting: 'outdoor',
    image: '/backgrounds/beach.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'lakeside', nameKey: 'bgLakeside', css: 'linear-gradient(180deg, #7dd3fc 0%, #38bdf8 45%, #166534 100%)', scene: '#164e63', setting: 'outdoor',
    image: '/backgrounds/lakeside.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'plaza', nameKey: 'bgPlaza', css: 'linear-gradient(180deg, #38bdf8 0%, #86efac 55%, #ca8a04 100%)', scene: '#365314', setting: 'outdoor',
    image: '/backgrounds/plaza.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'sunflower', nameKey: 'bgSunflower', css: 'linear-gradient(180deg, #38bdf8 0%, #facc15 55%, #166534 100%)', scene: '#365314', setting: 'outdoor',
    image: '/backgrounds/sunflower.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'resort', nameKey: 'bgResort', css: 'linear-gradient(180deg, #38bdf8 0%, #2dd4bf 45%, #fde68a 100%)', scene: '#0f766e', setting: 'outdoor',
    image: '/backgrounds/resort.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'hotel', nameKey: 'bgHotel', css: 'linear-gradient(180deg, #7dd3fc 0%, #e7e5e4 50%, #a8a29e 100%)', scene: '#44403c', setting: 'outdoor',
    image: '/backgrounds/hotel.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'pool', nameKey: 'bgPool', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 50%, #155e75 100%)', scene: '#0e7490', setting: 'outdoor',
    image: '/backgrounds/pool.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'infinity', nameKey: 'bgInfinity', css: 'linear-gradient(180deg, #38bdf8 0%, #0ea5e9 50%, #0c4a6e 100%)', scene: '#0c4a6e', setting: 'outdoor',
    image: '/backgrounds/infinity.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'lagoon', nameKey: 'bgLagoon', css: 'linear-gradient(180deg, #38bdf8 0%, #2dd4bf 45%, #115e59 100%)', scene: '#134e4a', setting: 'outdoor',
    image: '/backgrounds/lagoon.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'forest', nameKey: 'bgForest', css: 'linear-gradient(180deg, #86efac 0%, #22c55e 45%, #14532d 100%)', scene: '#14532d', setting: 'outdoor',
    image: '/backgrounds/forest.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'yard', nameKey: 'bgYard', css: 'linear-gradient(180deg, #7dd3fc 0%, #86efac 50%, #166534 100%)', scene: '#3f6212', setting: 'outdoor',
    image: '/backgrounds/yard.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'ship', nameKey: 'bgShip', css: 'linear-gradient(180deg, #38bdf8 0%, #0ea5e9 45%, #1e3a8a 100%)', scene: '#1e3a8a', setting: 'outdoor',
    image: '/backgrounds/ship.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'cruise', nameKey: 'bgCruise', css: 'linear-gradient(180deg, #38bdf8 0%, #0ea5e9 50%, #1d4ed8 100%)', scene: '#1e40af', setting: 'outdoor',
    image: '/backgrounds/cruise.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'dock', nameKey: 'bgDock', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 45%, #0369a1 100%)', scene: '#0e7490', setting: 'outdoor',
    image: '/backgrounds/dock.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'school', nameKey: 'bgSchool', css: 'linear-gradient(180deg, #38bdf8 0%, #86efac 45%, #d6b370 100%)', scene: '#a16207', setting: 'outdoor',
    image: '/backgrounds/school.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'playground', nameKey: 'bgPlayground', css: 'linear-gradient(180deg, #38bdf8 0%, #86efac 50%, #4d7c0f 100%)', scene: '#3f6212', setting: 'outdoor',
    image: '/backgrounds/playground.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'japangarden', nameKey: 'bgJapanGarden', css: 'linear-gradient(180deg, #38bdf8 0%, #5eead4 45%, #166534 100%)', scene: '#115e59', setting: 'outdoor',
    image: '/backgrounds/japangarden.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'fuji', nameKey: 'bgFuji', css: 'linear-gradient(180deg, #38bdf8 0%, #7dd3fc 40%, #166534 100%)', scene: '#164e63', setting: 'outdoor',
    image: '/backgrounds/fuji.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'zengarden', nameKey: 'bgZenGarden', css: 'linear-gradient(180deg, #7dd3fc 0%, #e7e5e4 50%, #166534 100%)', scene: '#57534e', setting: 'outdoor',
    image: '/backgrounds/zengarden.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'beachcove', nameKey: 'bgBeachCove', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 45%, #fde68a 100%)', scene: '#0e7490', setting: 'outdoor',
    image: '/backgrounds/beachcove.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'beachresort', nameKey: 'bgBeachResort', css: 'linear-gradient(180deg, #38bdf8 0%, #2dd4bf 45%, #fde68a 100%)', scene: '#0f766e', setting: 'outdoor',
    image: '/backgrounds/beachresort.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'parkentrance', nameKey: 'bgParkEntrance', css: 'linear-gradient(180deg, #38bdf8 0%, #f9a8d4 50%, #fde68a 100%)', scene: '#9d174d', setting: 'outdoor',
    image: '/backgrounds/parkentrance.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'coaster', nameKey: 'bgCoaster', css: 'linear-gradient(180deg, #38bdf8 0%, #60a5fa 45%, #f97316 100%)', scene: '#1d4ed8', setting: 'outdoor',
    image: '/backgrounds/coaster.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'carousel', nameKey: 'bgCarousel', css: 'linear-gradient(180deg, #38bdf8 0%, #fde68a 50%, #86efac 100%)', scene: '#a16207', setting: 'outdoor',
    image: '/backgrounds/carousel.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'parkcastle', nameKey: 'bgParkCastle', css: 'linear-gradient(180deg, #38bdf8 0%, #c4b5fd 45%, #86efac 100%)', scene: '#6d28d9', setting: 'outdoor',
    image: '/backgrounds/parkcastle.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'waterride', nameKey: 'bgWaterRide', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 45%, #166534 100%)', scene: '#0e7490', setting: 'outdoor',
    image: '/backgrounds/waterride.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'sakuraschool', nameKey: 'bgSakuraSchool', css: 'linear-gradient(180deg, #fda4af 0%, #fb7185 40%, #86efac 100%)', scene: '#9d174d', setting: 'outdoor',
    image: '/backgrounds/sakuraschool.jpg', fx: 'petals', kidSafe: true },
  { id: 'sakurapark', nameKey: 'bgSakuraPark', css: 'linear-gradient(180deg, #7dd3fc 0%, #fda4af 50%, #86efac 100%)', scene: '#9f1239', setting: 'outdoor',
    image: '/backgrounds/sakurapark.jpg', fx: 'petals', kidSafe: true },
  { id: 'sakurabusstop', nameKey: 'bgSakuraBusStop', css: 'linear-gradient(180deg, #7dd3fc 0%, #fb7185 45%, #e7e5e4 100%)', scene: '#9d174d', setting: 'outdoor',
    image: '/backgrounds/sakurabusstop.jpg', fx: 'petals', kidSafe: true },
  { id: 'sakurastreet', nameKey: 'bgSakuraStreet', css: 'linear-gradient(180deg, #fda4af 0%, #fb7185 40%, #fce7f3 100%)', scene: '#9f1239', setting: 'outdoor',
    image: '/backgrounds/sakurastreet.jpg', fx: 'petals', kidSafe: true },
  { id: 'sakurashrine', nameKey: 'bgSakuraShrine', css: 'linear-gradient(180deg, #7dd3fc 0%, #fda4af 45%, #166534 100%)', scene: '#9d174d', setting: 'outdoor',
    image: '/backgrounds/sakurashrine.jpg', fx: 'petals', kidSafe: true },
  { id: 'sakurabridge', nameKey: 'bgSakuraBridge', css: 'linear-gradient(180deg, #7dd3fc 0%, #fb7185 45%, #38bdf8 100%)', scene: '#0e7490', setting: 'outdoor',
    image: '/backgrounds/sakurabridge.jpg', fx: 'petals', kidSafe: true },
  // 2026-12-21 batch (owner Mon): 10 underwater, 4 pool, 13 Japanese school.
  { id: 'underwater_ocean', nameKey: 'bgUnderwaterOcean', css: 'linear-gradient(180deg, #7dd3fc 0%, #0e7490 45%, #082f49 100%)', scene: '#0e7490', setting: 'outdoor',
    image: '/backgrounds/underwater_ocean.jpg', fx: 'bubbles', kidSafe: true },
  { id: 'underwater_pool', nameKey: 'bgUnderwaterPool', css: 'linear-gradient(180deg, #7dd3fc 0%, #38bdf8 45%, #0c4a6e 100%)', scene: '#0369a1', setting: 'outdoor',
    image: '/backgrounds/underwater_pool.jpg', fx: 'bubbles', kidSafe: true },
  { id: 'underwater_beach', nameKey: 'bgUnderwaterBeach', css: 'linear-gradient(180deg, #7dd3fc 0%, #22d3ee 45%, #fde68a 100%)', scene: '#0e7490', setting: 'outdoor',
    image: '/backgrounds/underwater_beach.jpg', fx: 'bubbles', kidSafe: true },
  { id: 'underwater_diving', nameKey: 'bgUnderwaterDiving', css: 'linear-gradient(180deg, #38bdf8 0%, #0284c7 50%, #0c4a6e 100%)', scene: '#075985', setting: 'outdoor',
    image: '/backgrounds/underwater_diving.jpg', fx: 'bubbles', kidSafe: true },
  { id: 'underwater_deepsea', nameKey: 'bgUnderwaterDeepsea', css: 'radial-gradient(ellipse at 50% 30%, #0c4a6e 0%, #082f49 45%, #020617 100%)', scene: '#04121f', setting: 'outdoor',
    image: '/backgrounds/underwater_deepsea.jpg', fx: 'bubbles', kidSafe: true },
  { id: 'underwater_shark', nameKey: 'bgUnderwaterShark', css: 'linear-gradient(180deg, #38bdf8 0%, #0369a1 50%, #082f49 100%)', scene: '#0c4a6e', setting: 'outdoor',
    image: '/backgrounds/underwater_shark.jpg', fx: 'bubbles', kidSafe: true },
  { id: 'underwater_dolphin', nameKey: 'bgUnderwaterDolphin', css: 'linear-gradient(180deg, #7dd3fc 0%, #0ea5e9 50%, #075985 100%)', scene: '#0369a1', setting: 'outdoor',
    image: '/backgrounds/underwater_dolphin.jpg', fx: 'bubbles', kidSafe: true },
  { id: 'underwater_coral', nameKey: 'bgUnderwaterCoral', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 45%, #fb7185 100%)', scene: '#0e7490', setting: 'outdoor',
    image: '/backgrounds/underwater_coral.jpg', fx: 'bubbles', kidSafe: true },
  { id: 'underwater_islands', nameKey: 'bgUnderwaterIslands', css: 'linear-gradient(180deg, #7dd3fc 0%, #2dd4bf 45%, #0f766e 100%)', scene: '#115e59', setting: 'outdoor',
    image: '/backgrounds/underwater_islands.jpg', fx: 'bubbles', kidSafe: true },
  { id: 'underwater_resort', nameKey: 'bgUnderwaterResort', css: 'linear-gradient(180deg, #7dd3fc 0%, #22d3ee 45%, #1d4ed8 100%)', scene: '#0e7490', setting: 'outdoor',
    image: '/backgrounds/underwater_resort.jpg', fx: 'bubbles', kidSafe: true },
  { id: 'pool_outdoor', nameKey: 'bgPoolOutdoor', css: 'linear-gradient(180deg, #38bdf8 0%, #22d3ee 50%, #fde68a 100%)', scene: '#0e7490', setting: 'outdoor',
    image: '/backgrounds/pool_outdoor.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'pool_indoor', nameKey: 'bgPoolIndoor', css: 'linear-gradient(180deg, #bae6fd 0%, #38bdf8 50%, #0369a1 100%)', scene: '#0c4a6e', setting: 'indoor',
    image: '/backgrounds/pool_indoor.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'pool_evening', nameKey: 'bgPoolEvening', css: 'linear-gradient(180deg, #312e81 0%, #0ea5e9 50%, #f97316 100%)', scene: '#1e3a8a', setting: 'outdoor',
    image: '/backgrounds/pool_evening.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'pool_rooftop', nameKey: 'bgPoolRooftop', css: 'linear-gradient(180deg, #7dd3fc 0%, #38bdf8 50%, #1e40af 100%)', scene: '#1e40af', setting: 'outdoor',
    image: '/backgrounds/pool_rooftop.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_classroom', nameKey: 'bgJpSchoolClassroom', css: 'linear-gradient(180deg, #fde68a 0%, #fbbf24 45%, #a16207 100%)', scene: '#a16207', setting: 'indoor',
    image: '/backgrounds/jpschool_classroom.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_playground', nameKey: 'bgJpSchoolPlayground', css: 'linear-gradient(180deg, #38bdf8 0%, #86efac 50%, #d6b370 100%)', scene: '#3f6212', setting: 'outdoor',
    image: '/backgrounds/jpschool_playground.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_gym', nameKey: 'bgJpSchoolGym', css: 'linear-gradient(180deg, #fde68a 0%, #d97706 50%, #78350f 100%)', scene: '#78350f', setting: 'indoor',
    image: '/backgrounds/jpschool_gym.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_hallway', nameKey: 'bgJpSchoolHallway', css: 'linear-gradient(180deg, #fef3c7 0%, #d6b370 50%, #92400e 100%)', scene: '#a16207', setting: 'indoor',
    image: '/backgrounds/jpschool_hallway.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_rooftop', nameKey: 'bgJpSchoolRooftop', css: 'linear-gradient(180deg, #38bdf8 0%, #7dd3fc 45%, #94a3b8 100%)', scene: '#1d4ed8', setting: 'outdoor',
    image: '/backgrounds/jpschool_rooftop.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_library', nameKey: 'bgJpSchoolLibrary', css: 'linear-gradient(180deg, #fde68a 0%, #d97706 45%, #78350f 100%)', scene: '#78350f', setting: 'indoor',
    image: '/backgrounds/jpschool_library.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_gate', nameKey: 'bgJpSchoolGate', css: 'linear-gradient(180deg, #38bdf8 0%, #86efac 50%, #d6b370 100%)', scene: '#a16207', setting: 'outdoor',
    image: '/backgrounds/jpschool_gate.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_music', nameKey: 'bgJpSchoolMusic', css: 'linear-gradient(180deg, #fde68a 0%, #fb923c 45%, #7c2d12 100%)', scene: '#7c2d12', setting: 'indoor',
    image: '/backgrounds/jpschool_music.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_field', nameKey: 'bgJpSchoolField', css: 'linear-gradient(180deg, #38bdf8 0%, #86efac 50%, #15803d 100%)', scene: '#3f6212', setting: 'outdoor',
    image: '/backgrounds/jpschool_field.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_art', nameKey: 'bgJpSchoolArt', css: 'linear-gradient(180deg, #fde68a 0%, #f472b6 45%, #9a3412 100%)', scene: '#9a3412', setting: 'indoor',
    image: '/backgrounds/jpschool_art.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_cafeteria', nameKey: 'bgJpSchoolCafeteria', css: 'linear-gradient(180deg, #fef3c7 0%, #fbbf24 45%, #92400e 100%)', scene: '#92400e', setting: 'indoor',
    image: '/backgrounds/jpschool_cafeteria.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_courtyard', nameKey: 'bgJpSchoolCourtyard', css: 'linear-gradient(180deg, #7dd3fc 0%, #86efac 50%, #b45309 100%)', scene: '#3f6212', setting: 'outdoor',
    image: '/backgrounds/jpschool_courtyard.jpg', fx: 'shimmer', kidSafe: true },
  { id: 'jpschool_science', nameKey: 'bgJpSchoolScience', css: 'linear-gradient(180deg, #ccfbf1 0%, #2dd4bf 45%, #115e59 100%)', scene: '#115e59', setting: 'indoor',
    image: '/backgrounds/jpschool_science.jpg', fx: 'shimmer', kidSafe: true },
];

export interface LangDef {
  id: Lang;
  native: string;
  /** Big script mark — the language card's face, like a character bighead. */
  glyph: string;
  /** Corner badge, the language equivalent of a character number. */
  mark: string;
  accent: string;
}

export const LANGS: LangDef[] = [
  { id: 'yue', native: '廣東話', glyph: '粵', mark: '粵', accent: '#fbbf24' },
  { id: 'zh', native: '繁體中文', glyph: '中', mark: '中', accent: '#fb7185' },
  { id: 'ja', native: '日本語', glyph: 'あ', mark: '日', accent: '#c4b5fd' },
  { id: 'en', native: 'English', glyph: 'En', mark: 'EN', accent: '#38bdf8' },
];

export type StrKey =
  | 'chooseCharacter' | 'chooseBackground' | 'chooseLanguage' | 'chooseVoice'
  | 'voiceShowAll' | 'voiceThisLanguage' | 'previewReactions' | 'previewUniversal'
  | 'startChat' | 'back' | 'settings' | 'sayHi' | 'storyContinue' | 'typing'
  | 'bgVoid' | 'bgAurora' | 'bgEmber' | 'bgSakura' | 'bgAbyss' | 'bgRain' | 'bgSunset' | 'bgMeadow'
  | 'bgCloudsea' | 'bgNeon' | 'bgSnowmoon' | 'bgGalaxy'
  | 'bgBeach' | 'bgLakeside' | 'bgPlaza' | 'bgSunflower'
  | 'bgResort' | 'bgHotel' | 'bgPool' | 'bgInfinity'
  | 'bgLagoon' | 'bgForest' | 'bgYard' | 'bgShip'
  | 'bgCruise' | 'bgDock' | 'bgSchool' | 'bgPlayground'
  | 'bgJapanGarden' | 'bgFuji' | 'bgZenGarden' | 'bgBeachCove'
  | 'bgBeachResort' | 'bgParkEntrance' | 'bgCoaster' | 'bgCarousel'
  | 'bgParkCastle' | 'bgWaterRide' | 'bgSakuraSchool' | 'bgSakuraPark'
  | 'bgSakuraBusStop' | 'bgSakuraStreet' | 'bgSakuraShrine' | 'bgSakuraBridge'
  // 2026-12-21 batch: underwater / pool / Japanese school
  | 'bgUnderwaterOcean' | 'bgUnderwaterPool' | 'bgUnderwaterBeach' | 'bgUnderwaterDiving'
  | 'bgUnderwaterDeepsea' | 'bgUnderwaterShark' | 'bgUnderwaterDolphin' | 'bgUnderwaterCoral'
  | 'bgUnderwaterIslands' | 'bgUnderwaterResort'
  | 'bgPoolOutdoor' | 'bgPoolIndoor' | 'bgPoolEvening' | 'bgPoolRooftop'
  | 'bgJpSchoolClassroom' | 'bgJpSchoolPlayground' | 'bgJpSchoolGym' | 'bgJpSchoolHallway'
  | 'bgJpSchoolRooftop' | 'bgJpSchoolLibrary' | 'bgJpSchoolGate' | 'bgJpSchoolMusic'
  | 'bgJpSchoolField' | 'bgJpSchoolArt' | 'bgJpSchoolCafeteria' | 'bgJpSchoolCourtyard'
  | 'bgJpSchoolScience'
  // v0.9.3 flow: splash → login → select → chat
  | 'splashStart' | 'splashOpenSetup' | 'legalScrollHint' | 'gateScrollHint'
  | 'rulesViewTitle'
  | 'setupOneTitle' | 'setupOneLead' | 'setupOneDisclaimer'
  | 'setupDisclosureAiTitle' | 'setupFullDocHint'
  | 'setupSoundFailTitle' | 'setupSoundFailLead'
  | 'loginPrompt' | 'loginCta' | 'loginSkip'
  | 'selectTitle' | 'confirmCta' | 'openSelect'
  | 'changeCta' | 'previewCurrent' | 'previewNew'
  | 'statusIdle' | 'statusThinking' | 'statusSpeaking' | 'statusListening' | 'statusPreparing'
  | 'moodJoy' | 'moodAngry' | 'moodSad' | 'moodSurprised' | 'moodRelaxed' | 'moodNeutral'
  | 'voiceReplies' | 'neuralVoice' | 'muteAll' | 'unmuteAll' | 'muteAllHint' | 'voicePickerTitle' | 'voiceReplies'
  | 'herVoiceMute' | 'herVoiceOn' | 'voicePickerHint'
  | 'memoryTitle' | 'forgetBtn' | 'tutorBtn' | 'micTitle' | 'micOff' | 'micOpening' | 'sendBtn' | 'scrollLeft' | 'scrollRight'
  | 'close' | 'setupProgress' | 'next' | 'setupStepOf'
  | 'idleRailAria' | 'idleEnabled' | 'idleDisabled'
  | 'idlePickerOpen' | 'idlePickerTitle' | 'idlePickerAuto' | 'idlePickerAutoDesc'
  | 'idlePickerSelected' | 'idlePickerPlanted' | 'idlePickerOwner' | 'idlePickerNew'
  | 'idlePickerFloating'
  // pose preview (owner 2026-12-05, J-025): apply any playable pose to the
  // character on stage so the owner can judge it before any rail decision.
  // Group headings are honest — C121 is a martial form, never a dance.
  | 'posePickerTitle' | 'posePickerOpen' | 'posePickerAria' | 'posePickerAuto'
  | 'posePickerAutoDesc' | 'posePickerGroupOwner' | 'posePickerGroupDances'
  | 'posePickerGroupMartial' | 'posePickerGroupOther'
  | 'posePickerTagDance' | 'posePickerTagMartial' | 'posePickerTagPose'
  | 'posePickerFeetFree'
  // in-room trigger rails (owner 2026-11-30): numbered idle chips on the left,
  // numbered poke-voice chips on the right, nothing covering the character.
  | 'chatRailsGroupIdle' | 'chatRailsGroupPoke' | 'chatRailsIdleAria' | 'chatRailsPokeAria'
  // J-131 (2026-12-13): the pose library is now listed in the same left column
  // as the rail chips, so a library row needs its own accessible name — its C/L
  // code plus the clip name, never a bare number that could read as a rail chip.
  | 'chatRailsPoseLibAria'
  // numbered music rail (owner 2026-12-07): every owner song / listen track /
  // dance move gets one visible number, and the picker lists all of them.
  | 'musicRailGroup' | 'musicRailAria' | 'musicRailOpen' | 'musicRailClose'
  | 'musicRailPickerTitle' | 'musicRailGroupSing' | 'musicRailGroupListen' | 'musicRailGroupDance'
  // poke-voice picker (owner 2026-12-05): pin which recorded reaction answers
  // a poke on the body, with a one-shot preview per chip.
  | 'pokeVoiceTitle' | 'pokeVoiceOpen' | 'pokeVoiceAria' | 'pokeVoiceAuto' | 'pokeVoiceAutoDesc'
  | 'pokeVoiceOuch' | 'pokeVoiceOh' | 'pokeVoiceWhat' | 'pokeVoiceYelp' | 'pokeVoiceArrr'
  | 'pokeVoiceHuh' | 'pokeVoiceGasp' | 'pokeVoiceAh' | 'pokeVoiceGrunt' | 'pokeVoiceOw'
  | 'pokeVoiceArgh'
  // pose preview (owner 2026-12-05, J-025): apply any playable pose to the
  // character on stage so the owner can judge it before any rail decision.
  // Group headings are honest — C121 is a martial form, never a dance.
  | 'posePickerTitle' | 'posePickerOpen' | 'posePickerAria' | 'posePickerAuto'
  | 'posePickerAutoDesc' | 'posePickerGroupOwner' | 'posePickerGroupDances'
  | 'posePickerGroupMartial' | 'posePickerGroupOther'
  | 'posePickerTagDance' | 'posePickerTagMartial' | 'posePickerTagPose'
  | 'posePickerFeetFree'
  // One name + one situation per surviving rail pose (lib/idle-rail-poses.ts).
  | 'idlePoseAttentive' | 'idlePoseBreathe' | 'idlePoseCheerful' | 'idlePoseCelebrate'
  | 'idlePoseWave' | 'idlePoseStreet' | 'idlePoseShowOff' | 'idlePoseBashful'
  | 'idlePoseRelaxed' | 'idlePoseSettled'
  | 'idlePurposeAttentive' | 'idlePurposeBreathe' | 'idlePurposeCheerful' | 'idlePurposeCelebrate'
  | 'idlePurposeWave' | 'idlePurposeStreet' | 'idlePurposeShowOff' | 'idlePurposeBashful'
  | 'idlePurposeRelaxed' | 'idlePurposeSettled'
  // J-031 (owner 2026-12-05): the rail is 25 chips, so each new chip needs its
  // own name AND its own situation — 23 new pairs, all four languages.
  | 'idlePoseHipHop' | 'idlePoseDanceParty' | 'idlePoseRobotDance' | 'idlePoseThumbsUp'
  | 'idlePoseBigCheer' | 'idlePoseHurray' | 'idlePoseTaDa' | 'idlePoseKata'
  | 'idlePoseTaiChi' | 'idlePoseDrawSword' | 'idlePoseSwordTaunt' | 'idlePosePunchJab'
  | 'idlePoseAngryStomp' | 'idlePosePlayPunch' | 'idlePoseBow' | 'idlePoseGentleSway'
  | 'idlePoseBored' | 'idlePoseThinking' | 'idlePoseGlanceAround' | 'idlePoseStretchOut'
  | 'idlePoseArmStretch' | 'idlePoseEasyStand' | 'idlePoseSimpleStand'
  | 'idlePurposeHipHop' | 'idlePurposeDanceParty' | 'idlePurposeRobotDance' | 'idlePurposeThumbsUp'
  | 'idlePurposeBigCheer' | 'idlePurposeHurray' | 'idlePurposeTaDa' | 'idlePurposeKata'
  | 'idlePurposeTaiChi' | 'idlePurposeDrawSword' | 'idlePurposeSwordTaunt' | 'idlePurposePunchJab'
  | 'idlePurposeAngryStomp' | 'idlePurposePlayPunch' | 'idlePurposeBow' | 'idlePurposeGentleSway'
  | 'idlePurposeBored' | 'idlePurposeThinking' | 'idlePurposeGlanceAround' | 'idlePurposeStretchOut'
  | 'idlePurposeArmStretch' | 'idlePurposeEasyStand' | 'idlePurposeSimpleStand'
  // consolidated settings menu (r2026-10-02.7)
  | 'settingsCompanion' | 'settingsScene' | 'settingsVoice' | 'settingsData' | 'settingsHelp'
  // one-tap escape hatch for a stuck persisted mute (2026-12-08)
  | 'resetSoundSettings' | 'resetSoundHint' | 'resetSoundDone'
  | 'yourName' | 'yourNamePlaceholder' | 'yourGender' | 'genderMale' | 'genderFemale' | 'genderSecret'
  | 'clearHistory' | 'clearHistoryConfirm' | 'forgetConfirm'
  // memory v2 browser (r2026-10-02.11)
  | 'memoryBrowser' | 'memoryEmpty' | 'memoryAddPlaceholder' | 'memoryAdd' | 'memoryExport'
  | 'memoryCopied' | 'memoryTypePreference' | 'memoryTypeEvent' | 'memoryTypePlan' | 'forgetOneConfirm'
  // emotion diary (r2026-10-03.14)
  | 'diaryTitle' | 'diaryEmpty'
  // memory v6: annual dates + her promises (r2026-10-06.130)
  | 'datesTitle' | 'datesEmpty' | 'promisesTitle' | 'promisesEmpty'
  // kid mode (r2026-10-03.03). Retired by the ADULT ONLY decision
  // (r2026-11-08): the UI is gone, but the persisted `kidMode` data field and
  // its label string stay so old records / .aigf cards keep a readable name.
  // `kidModeHint` was deleted outright — it described a control that no longer
  // exists anywhere, which is exactly the orphan prose the string-table
  // hygiene test is there to catch.
  | 'settingsMode' | 'kidMode'
  // select top bars: chat vs story board chips
  | 'modeChat' | 'modeStory'
  // legacy-URL soft-land status lines (/mode, /setup, /story, /play)
  | 'softLandSelect' | 'softLandStory' | 'softLandChat'
  // brain routing removed with the Settings Brain section (r2026-10-06.136)
  // voice self-test + diagnostics (r2026-10-04.75)
  | 'testVoice' | 'testVoiceBtn' | 'voiceBlockedHint'   | 'voiceVolume'
  | 'sfxVolume' | 'bgmVolume'
  // Settings → Background sound: mute non-speech music + ambience only.
  // Appended here (not at the tail) because it belongs to the audio-toggle
  // family; the label is the owner's own phrase.
  | 'backgroundSound' | 'backgroundSoundHint'
  // ChatGPT-style emotional TTS tier (r2026-10-05.112)
  | 'openaiVoice' | 'openaiVoiceHint' | 'openaiKeyPlaceholder' | 'openaiEndpointPlaceholder' | 'openaiCostHint'
  // HTTP TTS proxy for wss-blocked networks (r2026-10-06.131)
  | 'ttsProxy' | 'ttsProxyPlaceholder' | 'ttsProxyHint' | 'ttsProxySave' | 'ttsProxyClear'
  // companion card (.aigf) export/import (r2026-10-05.122)
  | 'companionFile' | 'exportCompanion' | 'importCompanion' | 'companionFileBad'
  // no-audio watchdog tap-to-replay chip (r2026-10-05.119)
  | 'replayHint'
  // 3D fallback notices (WebGL missing / model failed to load).
  // Appended at the tail on purpose: other PRs also insert into this union,
  // so keeping new blocks away from theirs avoids merge conflicts.
  | 'fallbackWebgl' | 'fallbackAsset'
  // chat hero mic when this browser has no speech input at all (iPhone Chrome)
  | 'micVoiceUnavailable'
  // iPhone Safari speaker gate: RETIRED as a banner (J-102) — a refused line
  // now arms the one-tap replay chip, so these three strings have no surface.
  // worldwide weather/news location (Settings → Your city)
  | 'settingsLocation' | 'locationHint' | 'locationDeniedHint' | 'locationCityPlaceholder' | 'locationSave'
  | 'locationClear' | 'locationSaved' | 'locationNotFound' | 'locationDetected'
  | 'locationNone' | 'locationUseDevice'
  // honest voice picker: only voices that really differ are offered, so a
  // language with one voice says so, and the engines that cannot play are
  // named once instead of being rendered as dead buttons.
  | 'voiceMaleUnavailable' | 'voiceEnginesUnavailable'
  | 'voiceFreeTierLimit'
  | 'ttsLabTitle' | 'ttsLabHint' | 'ttsLabPlay' | 'ttsLabPlayed'
  | 'ttsLabStatusWorks' | 'ttsLabStatusBrowser' | 'ttsLabStatusDead'
  | 'ttsLabStatusGated' | 'ttsLabStatusDemo' | 'ttsLabStatusMissing'
  | 'ttsPicksTitle' | 'ttsPicksHint' | 'ttsPicksKeep' | 'ttsPicksDelete'
  | 'ttsPicksPreview' | 'ttsPicksEdge' | 'ttsPicksLinkOnly' | 'ttsPicksOfferedAbove'
  | 'voiceRegionCantonese' | 'voiceRegionCantoneseBright'
  | 'voiceRegionMandarin' | 'voiceRegionTaiwan' | 'voiceRegionJapanese'
  | 'voiceRegionUs' | 'voiceRegionUk' | 'voiceRegionAu' | 'voiceRegionIn' | 'voiceRegionNg'
  | 'voiceRegionIe' | 'voiceRegionZa' | 'voiceRegionNz' | 'voiceRegionHkEn' | 'voiceRegionCa'
  | 'voiceRegionSg' | 'voiceRegionHkZh' | 'voiceRegionLiaoning' | 'voiceRegionShaanxi'
  | 'voiceRegionPh' | 'voiceRegionKe' | 'voiceRegionTz'
  | 'voiceFreeFemale' | 'voiceFreeMale'
  // Edge neural MALE voices carried by the TTS relay (restored 2026-11-25).
  // The name is the Edge short name so the owner can see which man is speaking.
  | 'voiceNeuralWanLung' | 'voiceNeuralYunjian' | 'voiceNeuralKeita' | 'voiceNeuralGuy'
  // r2026-11-29.314 — the rest of the male Edge pool (more voices per language).
  | 'voiceNeuralYunxi' | 'voiceNeuralYunyang' | 'voiceNeuralYunxia'
  | 'voiceNeuralChristopher' | 'voiceNeuralEric' | 'voiceNeuralRyan' | 'voiceNeuralSam'
  // 2026-12-07 — the one relay FEMALE button (Mandarin, Xiaoyi). Named after
  // the speaker like the male rows, so the owner can tell who is talking.
  | 'voiceNeuralXiaoyi'
  | 'voiceRelayMales' | 'voiceRelayOff'
  // Honest device limit: the OS has fewer voices than the row has buttons.
  | 'voiceDeviceShared' | 'voiceDeviceSharedNote'
  // The second Cantonese female is an EDGE-only speaker; without the relay
  // Google returns the same MP3 for yue and yue-HK, so the button is withheld.
  | 'voiceEdgeOnlyHidden'
  | 'voicePitchBright' | 'voicePitchMid' | 'voicePitchDeep'
  | 'voiceAdd' | 'voiceAddHint' | 'voiceAddNone'
  // OS-provided voices (speechSynthesis). These exist because the OS genuinely
  // ships several real voices per language on desktop — the picker must be able
  // to show them as an extra source, and must be equally able to say when the
  // device only has one.
  | 'osVoicesTitle' | 'osVoicesCount' | 'osVoicesNone' | 'osVoicesProbe'
  | 'osVoicesGenderUnknown' | 'osVoicesInferred' | 'osVoicesNetwork'
  | 'osVoicesDiagTitle' | 'osVoicesDiagHint' | 'osVoicesDiagEmpty'
  | 'osVoicesCaveatIosSilent' | 'osVoicesCaveatIosOnePerLang'
  | 'osVoicesCaveatAndroidSystem' | 'osVoicesCaveatMacDownload'
  | 'osVoicesUnreachable' | 'osVoicesSubstitute'
  // OPTIONAL "sharper brain" (BYOK) — a collapsed Advanced section only.
  // Deliberately NOT called "setup": the app is complete without a key, and
  // roughly 40–92% of users abandon a product at the API-key step, so the copy
  // has to read as an extra, not a missing piece.
  | 'brainAdvanced' | 'brainAdvancedHint' | 'brainOptional' | 'brainWorksWithout'
  | 'brainHide' | 'brainProvider' | 'brainAuto'
  | 'brainKeyLabel' | 'brainKeyPlaceholder' | 'brainKeyStored' | 'brainGetKey'
  | 'brainTest' | 'brainTesting'
  | 'brainTestOk' | 'brainTestNokey' | 'brainTestAuth' | 'brainTestBlocked'
  | 'brainTestModel' | 'brainTestCredit' | 'brainTestOffline' | 'brainTestTimeout'
  | 'brainPrivacy' | 'brainClearKey'
  // Appended at the tail on purpose: AI disclosure, the /safety page, and the
  // in-chat crisis card. Legal document titles are here too, because /privacy,
  // /terms and /safety all render in 4 languages.
  | 'aiNotice'
  | 'privacyTitle' | 'termsTitle' | 'policyVersion' | 'safetyCrisisLine'
  | 'safetyCrisisTitle' | 'safetyOpenPage' | 'safetyHelplinesRulesHint'
  | 'safetyTitle' | 'safetyLead' | 'safetyLeadAgree' | 'safetyHelplinesTitle' | 'safetyEmergencyTitle'
  | 'safetyStepsTitle' | 'safetyStepsBody' | 'safetyAboutAi' | 'safetyPrivacyLink'
  // Appended at the tail on purpose (see the note above): reporting an AI
  // reply. Play requires an in-app route for reporting generated content, and
  // the copy has to say where the report actually goes — this device only.
  | 'reportCta' | 'reportAria' | 'reportTitle' | 'reportIntro' | 'reportReasonLabel'
  | 'reportReasonOffensive' | 'reportReasonMinorSexual' | 'reportReasonSelfHarm'
  | 'reportReasonHarmfulAdvice' | 'reportReasonOther'
  | 'reportNoteLabel' | 'reportNotePlaceholder' | 'reportSubmit' | 'reportCancel' | 'reportDone'
  | 'reportSaved' | 'reportSavedNext' | 'reportSaveFailed'
  | 'reportContactEmailLabel' | 'reportContactEmailPlaceholder' | 'reportContactEmailHint'
  | 'reportRemoteStored' | 'reportAckEmailed'
  | 'reportExport' | 'reportExportEmpty' | 'reportCountLabel' | 'reportExported' | 'reportExportFailed'
  | 'reportSendTo' | 'reportSendToHint'
  | 'supportTitle' | 'supportLead' | 'supportEmailLabel' | 'supportMessageLabel'
  | 'supportSubmit' | 'supportNoApi' | 'supportOk' | 'supportOkLocal' | 'supportFailed'
  // 18+ entry gate (r2026-11-08). Amoji is an adults-only product, and it is a
  // voice companion — so the first screen has to get an explicit "I am 18+"
  // and an honest answer to "could you hear her?" before select.
  | 'gateStep' | 'gate18Title' | 'gate18Body' | 'gate18Ack' | 'gate18Cta'
  | 'gateAudioTitle' | 'gateAudioBody' | 'gateAudioIosHint' | 'gateAudioTest'
  | 'gateAudioPlaying' | 'gateAudioQuestion' | 'gateAudioYes' | 'gateAudioNo'
  | 'gateHelpTitle' | 'gateHelpSwitch' | 'gateHelpVolume' | 'gateHelpBluetooth'
  | 'gateHelpTabMuted' | 'gateHelpRetry' | 'gateHelpContinue' | 'gateHelpNote'
  | 'gateMicTitle' | 'gateMicBody' | 'gateMicAllow' | 'gateMicSkip'
  | 'gateMicGranted' | 'gateMicDenied' | 'gateMicUnsupported' | 'gateEnter'
  | 'gateMicGateBody' | 'gateMicStateIdle' | 'gateMicStateAsking'
  | 'gateMicStateBusy' | 'gateMicStateNoDevice' | 'gateMicStateError'
  | 'gateMicAsking' | 'gateMicReask' | 'gateMicAllowAria' | 'gateMicReaskAria'
  | 'gateMicFixTitle' | 'gateMicFixChrome' | 'gateMicFixChromeGlobal' | 'gateMicFixWindows'
  | 'gateMicFixIphone' | 'gateMicFixNote'
  | 'gateMicBusyHint' | 'gateMicNoDeviceHint' | 'gateMicErrorHint'
  // Honest "can this browser actually hear me?" self-test at the door.
  | 'gateSpeechIdle' | 'gateSpeechChecking' | 'gateSpeechOk' | 'gateSpeechBlocked'
  | 'gateSpeechUnsupported' | 'gateSpeechServiceOff' | 'gateSpeechBusy' | 'gateSpeechNoDevice'
  | 'gateSpeechUnreachable' | 'gateSpeechError'
  | 'gateVoiceTitle' | 'gateVoiceStateOn' | 'gateVoiceStateOff' | 'gateVoiceOn'
  | 'gateVoiceOnAria' | 'gateItemDone' | 'gateItemNeedsYou'
  | 'preChatChecklistTitle' | 'preChatChecklistNote'
  | 'gateLocationTitle' | 'gateLocationBody' | 'gateLocationAllow'
  | 'gateLocationReady' | 'gateLocationDenied' | 'gateLocationUnsupported'
  // In-app consent before the Time chip calls navigator.geolocation
  // (owner 2026-11-26: "pre ask the user to allow location detection").
  | 'timeGeoAskBody' | 'timeGeoAllow' | 'timeGeoSkip'
  | 'preChatGateTitle' | 'preChatGateLead' | 'preChatEnterChat' | 'preChatUnmuteHint'
  | 'preChatHeardOk'
  // In-room honesty when the audio door was skipped / came in without sound.
  | 'chatSoundOffTitle' | 'chatSoundOffBody' | 'chatSoundOffFix' | 'chatSoundOffDismiss'
  // adult-only replacement for the old Kid Mode row in Settings
  | 'settingsAdultOnly'
  // Appended after the safety keys for the 2026-11-08 licensing pass: the
  // /credits page is an attribution obligation, so it needs a title in the
  // shared table like /privacy and /terms do.
  | 'creditsTitle'
  // Daily chat turn budget (DimDik Phase 0 — device-local, default 40/day).
  | 'dailyTurnsRemaining' | 'dailyQuotaExceeded'
  // Full systems pack: plan, cookies, systems inventory (settings + /systems).
  | 'settingsPlan' | 'settingsSystems' | 'settingsLegal'
  | 'planFreeLabel' | 'planPlusLabel' | 'planUpgrade' | 'planPaymentsOn' | 'planPaymentsOff'
  | 'planPaymentsDemo' | 'planDemoUpgrade' | 'planDemoUnlocked' | 'planDemoActive' | 'planChargingBlurb'
  | 'systemsTitle' | 'systemsLead' | 'systemsFreeHosts' | 'systemsFiles'
  | 'systemsClientData' | 'systemsSecurity' | 'systemsCharging' | 'cookiesTitle' | 'openSystemsPage'
  | 'systemsStorageStatus' | 'systemsSecurityStatus' | 'systemsLegalStatus'
  | 'exportProductData' | 'exportProductDataDone' | 'wipeProductData'
  | 'wipeProductDataConfirm' | 'wipeProductDataDone' | 'wipeServerData'
  | 'wipeServerDataDone' | 'wipeServerDataNoSession' | 'wipeServerDataNoApi'
  // Gate sound-check Stop control (2026-11-26). Appended here, away from the
  // gate cluster other agents are touching.
  | 'gateAudioStop'
  // Opt-in UI tick switch (2026-11-30). Appended at the end so branches that
  // add keys in the middle do not move it.
  | 'uiSounds' | 'uiSoundsHint'
  // /cast — the card-only cast library gallery. Appended at the tail so
  // concurrent branches adding keys in the middle do not move it. These labels
  // never appear on a select card: nothing in the gallery is playable.
  | 'castLibraryTitle' | 'castLibraryLead' | 'castLibraryNotice'
  | 'castLibraryFilterAll' | 'castLibraryFilterFemale' | 'castLibraryFilterMale'
  | 'castLibraryCount' | 'castLibraryCreator' | 'castLibrarySource'
  | 'castLibraryLicense' | 'castLibraryClose'
  // Attribution for the four cards whose own licence file requires a credit.
  // Appended after the block above so the earlier keys keep their positions.
  | 'castLibraryCredit' | 'castLibraryCreditLabel'
  // No-stale-cache pass (2026-12-08): the revision chip is tappable so the
  // owner can paste his build, and the chunk-failure banner is the visible
  // recovery when a cached document outlives its hashed chunks.
  | 'revisionCopyAria' | 'revisionCopied'
  | 'reloadOutOfDate' | 'reloadOutOfDateAction';

export const STRINGS: Record<StrKey, Record<Lang, string>> = {
  chooseCharacter: { en: 'Choose your companion', yue: '揀你嘅小伙伴', zh: '选择你的伙伴', ja: '相棒を選ぶ' },
  chooseBackground: { en: 'Choose a scene', yue: '揀個場景', zh: '选择场景', ja: '場所を選ぶ' },
  chooseLanguage: { en: 'Choose a language', yue: '揀語言', zh: '选择语言', ja: '言語を選ぶ' },
  chooseVoice: { en: 'Voice', yue: '聲線', zh: '声音', ja: '声' },
  voiceShowAll: { en: 'All', yue: '全部', zh: '全部', ja: '全部' },
  voiceThisLanguage: { en: 'This language', yue: '呢種語言', zh: '这个语言', ja: 'この言語' },
  // Says why a language has only a button or two, instead of leaving the user
  // to wonder where the rest went.
  // Why a language shows fewer than three speakers per gender (owner 2026-12-01:
  // "still have so many useless or repeated voice button"). A fact about the
  // free tier, not an apology: the numbers are filled from the real catalogue.
  voiceFreeTierLimit: {
    en: '{language}: {female} female + {male} male available on the free voice tier.',
    yue: '{language}：免費聲線層有 {female} 把女聲、{male} 把男聲。',
    zh: '{language}：免费声线层有 {female} 个女声、{male} 个男声。',
    ja: '{language}：無料の音声層は女性 {female} 音声、男性 {male} 音声までです。',
  },
  // Shown when the male button renders but cannot speak right now: no relay
  // (breaker open / not configured) and no installed male OS voice.
  voiceMaleUnavailable: {
    en: 'The male voice needs the neural relay or a male system voice — neither is available right now.',
    yue: '男聲要用神經語音中繼或者系統男聲 — 而家兩樣都未得。',
    zh: '男声需要神经语音中继或系统男声 — 目前两者都不可用。',
    ja: '男性の声にはニューラル中継か男性システム音声が必要ですが、今はどちらも使えません。',
  },
  // One line for every engine that cannot play, so the short list is explained.
  voiceEnginesUnavailable: {
    en: 'Other engines are not available here: the Microsoft neural endpoint refuses this app, and the offline models are not bundled.',
    yue: '其他引擎喺度用唔到：微軟神經語音端點拒絕咗本程式，離線模型亦冇包埋。',
    zh: '其他引擎在此不可用：微软神经语音端点拒绝了本应用，离线模型也未打包。',
    ja: 'ほかのエンジンはここでは使えません。Microsoft のニューラル音声はこのアプリを拒否し、オフラインのモデルは同梱されていません。',
  },
  ttsLabTitle: {
    en: 'TTS lab — tap to test each engine',
    yue: '語音實驗 — 撳吓逐個試',
    zh: '语音实验 — 点一下逐个试',
    ja: '音声ラボ — タップして一つずつ試す',
  },
  ttsLabHint: {
    en: 'Every free and backup TTS path from research. Playable ones speak here; demos open in a new tab.',
    yue: '研究入面所有免費同後備 TTS。得播嘅會喺度出聲；示範會開新分頁。',
    zh: '研究里所有免费与备用 TTS。能播的会在这里出声；演示会开新标签页。',
    ja: '調査した無料／バックアップ TTS をすべて並べます。再生できるものはここで鳴り、デモは新しいタブで開きます。',
  },
  ttsLabPlay: { en: 'Play', yue: '試聽', zh: '试听', ja: '再生' },
  ttsLabPlayed: { en: 'playing', yue: '播放緊', zh: '播放中', ja: '再生中' },
  ttsLabStatusWorks: { en: 'works in-app', yue: 'App 入面可用', zh: '应用内可用', ja: 'アプリ内で動作' },
  ttsLabStatusBrowser: { en: 'device voices', yue: '裝置聲線', zh: '设备声音', ja: '端末の声' },
  ttsLabStatusDead: { en: 'endpoint dead', yue: '端點失效', zh: '端点失效', ja: 'エンドポイント停止' },
  ttsLabStatusGated: { en: 'needs paid key', yue: '要付費金鑰', zh: '需要付费密钥', ja: '有料キーが必要' },
  ttsLabStatusDemo: { en: 'external demo', yue: '外部示範', zh: '外部演示', ja: '外部デモ' },
  ttsLabStatusMissing: { en: 'not bundled', yue: '未打包', zh: '未打包', ja: '未同梱' },
  // Voice labels are the region of the speaker behind each Google `tl` code.
  voiceRegionCantonese: { en: 'Cantonese', yue: '廣東話', zh: '粤语', ja: '広東語' },
  voiceRegionCantoneseBright: { en: 'Cantonese (bright)', yue: '廣東話（明亮）', zh: '粤语（明亮）', ja: '広東語（明るい）' },
  voiceRegionMandarin: { en: 'Mandarin', yue: '國語', zh: '普通话', ja: '普通話' },
  voiceRegionTaiwan: { en: 'Taiwan Mandarin', yue: '台灣國語', zh: '台湾国语', ja: '台湾華語' },
  voiceRegionJapanese: { en: 'Japanese', yue: '日文', zh: '日语', ja: '日本語' },
  voiceRegionUs: { en: 'US English', yue: '美國英文', zh: '美式英语', ja: 'アメリカ英語' },
  voiceRegionUk: { en: 'UK English', yue: '英國英文', zh: '英式英语', ja: 'イギリス英語' },
  voiceRegionAu: { en: 'Australian English', yue: '澳洲英文', zh: '澳洲英语', ja: 'オーストラリア英語' },
  voiceRegionIn: { en: 'Indian English', yue: '印度英文', zh: '印度英语', ja: 'インド英語' },
  voiceRegionNg: { en: 'Nigerian English', yue: '尼日利亞英文', zh: '尼日利亚英语', ja: 'ナイジェリア英語' },
  voiceRegionIe: { en: 'Irish English', yue: '愛爾蘭英文', zh: '爱尔兰英语', ja: 'アイルランド英語' },
  voiceRegionZa: { en: 'South African English', yue: '南非英文', zh: '南非英语', ja: '南アフリカ英語' },
  voiceRegionNz: { en: 'New Zealand English', yue: '紐西蘭英文', zh: '新西兰英语', ja: 'ニュージーランド英語' },
  voiceRegionHkEn: { en: 'Hong Kong English', yue: '香港英文', zh: '香港英语', ja: '香港英語' },
  voiceRegionCa: { en: 'Canadian English', yue: '加拿大英文', zh: '加拿大英语', ja: 'カナダ英語' },
  voiceRegionSg: { en: 'Singapore English', yue: '新加坡英文', zh: '新加坡英语', ja: 'シンガポール英語' },
  voiceRegionHkZh: { en: 'Hong Kong Mandarin', yue: '香港普通話', zh: '香港普通话', ja: '香港普通話' },
  // 2026-12-13 (J-128): the remaining real Edge speakers the library already
  // held — a regional Mandarin pair and three more English regions.
  voiceRegionLiaoning: { en: 'Liaoning Mandarin', yue: '遼寧國語', zh: '辽宁国语', ja: '遼寧普通話' },
  voiceRegionShaanxi: { en: 'Shaanxi Mandarin', yue: '陝西國語', zh: '陕西国语', ja: '陝西普通話' },
  voiceRegionPh: { en: 'Philippine English', yue: '菲律賓英文', zh: '菲律宾英语', ja: 'フィリピン英語' },
  voiceRegionKe: { en: 'Kenyan English', yue: '肯雅英文', zh: '肯尼亚英语', ja: 'ケニア英語' },
  voiceRegionTz: { en: 'Tanzanian English', yue: '坦桑尼亞英文', zh: '坦桑尼亚英语', ja: 'タンザニア英語' },

  voiceFreeFemale: { en: 'Female', yue: '女聲', zh: '女声', ja: '女性' },
  voiceFreeMale: { en: 'Male', yue: '男聲', zh: '男声', ja: '男性' },
  voiceNeuralWanLung: { en: 'WanLung', yue: '雲龍', zh: '云龙', ja: 'ワンロン' },
  voiceNeuralYunjian: { en: 'Yunjian', yue: '雲健', zh: '云健', ja: 'ユンジェン' },
  voiceNeuralKeita: { en: 'Keita', yue: '圭太', zh: '圭太', ja: '圭太' },
  voiceNeuralGuy: { en: 'Guy', yue: '蓋伊', zh: '盖伊', ja: 'ガイ' },
  voiceNeuralYunxi: { en: 'Yunxi', yue: '雲希', zh: '云希', ja: 'ユンシー' },
  voiceNeuralYunyang: { en: 'Yunyang', yue: '雲揚', zh: '云扬', ja: 'ユンヤン' },
  voiceNeuralYunxia: { en: 'Yunxia', yue: '雲夏', zh: '云夏', ja: 'ユンシア' },
  voiceNeuralChristopher: { en: 'Christopher', yue: '基斯杜化', zh: '克里斯托弗', ja: 'クリストファー' },
  voiceNeuralEric: { en: 'Eric', yue: '艾力', zh: '埃里克', ja: 'エリック' },
  voiceNeuralRyan: { en: 'Ryan', yue: '萊恩', zh: '瑞安', ja: 'ライアン' },
  voiceNeuralSam: { en: 'Sam', yue: '森', zh: '山姆', ja: 'サム' },
  voiceNeuralXiaoyi: { en: 'Xiaoyi', yue: '曉伊', zh: '晓伊', ja: 'シャオイー' },
  voiceRelayMales: {
    en: 'Male neural voices · relay',
    yue: '男聲 · 神經語音（中繼）',
    zh: '男声 · 神经语音（中继）',
    ja: '男性ニューラル音声 · リレー',
  },
  voiceRelayOff: {
    en: 'Male neural voices need the TTS relay, and it is off on this device.',
    yue: '男聲神經語音要經 TTS 中繼，呢部機而家關咗。',
    zh: '男声神经语音需要 TTS 中继，本机目前关闭。',
    ja: '男性ニューラル音声は TTS リレーが必要ですが、この端末ではオフです。',
  },
  // A button the device cannot give its own speaker. The hosted tier may still
  // play it; when it cannot, the card must not pretend the shared system voice
  // is a different person.
  voiceDeviceShared: {
    en: 'same system voice as another button when online voices are unavailable',
    yue: '網上聲線用唔到嗰陣，同另一個掣用同一把系統聲',
    zh: '在线声音不可用时，与另一个按钮共用同一系统声音',
    ja: 'オンライン音声が使えないとき、別のボタンと同じシステム音声になります',
  },
  voiceDeviceSharedNote: {
    en: '{language}: this device has only {n} distinct system voice(s) for this row, so buttons marked ≈ share one when online voices fail.',
    yue: '{language}：呢部機嘅系統聲線只得 {n} 把，所以標咗 ≈ 嘅掣喺網上聲線失效時會共用一把。',
    zh: '{language}：本机系统声音只有 {n} 个，因此标 ≈ 的按钮在在线声音失效时会共用一个。',
    ja: '{language}：この端末のシステム音声は {n} 種類だけなので、≈ のボタンはオンライン音声が使えないとき同じ声を共有します。',
  },
  // Cantonese has two FEMALE Edge speakers but only ONE Google `tl` speaker:
  // `yue` and `yue-HK` return the same MP3. The second button is withheld
  // without the relay instead of being a second label over the same woman.
  voiceEdgeOnlyHidden: {
    en: '{language}: the second female speaker needs the neural relay. Without it Google returns one Cantonese female, so the duplicate button is hidden.',
    yue: '{language}：第二把女聲要經神經語音中繼。冇中繼時 Google 只有一把廣東話女聲，所以隱藏重複嘅掣。',
    zh: '{language}：第二个女声需要神经语音中继。没有中继时 Google 只有一个粤语女声，因此隐藏重复的按钮。',
    ja: '{language}：2人目の女性音声にはニューラル中継が必要です。中継がないと Google の広東語女性音声は1つだけなので、重複ボタンは表示しません。',
  },
  voicePitchDeep: { en: 'Deep', yue: '低沉', zh: '低沉', ja: '低め' },
  voicePitchMid: { en: 'Mid', yue: '中音', zh: '中音', ja: '中間' },
  voicePitchBright: { en: 'Bright', yue: '明亮', zh: '明亮', ja: '高め' },
  voiceAdd: { en: 'Add', yue: '加入', zh: '添加', ja: '追加' },
  voiceAddHint: {
    en: 'Add another free Google voice to test for this language.',
    yue: '為呢種語言再加入一把免費 Google 聲線嚟試。',
    zh: '为这个语言再添加一把免费 Google 声音来试听。',
    ja: 'この言語にもう一つの無料 Google の声を追加して試します。',
  },
  voiceAddNone: {
    en: 'No more free voices left to add for this language.',
    yue: '呢種語言冇更多免費聲線可以加入。',
    zh: '这个语言没有更多免费声音可添加。',
    ja: 'この言語に追加できる無料の声はもうありません。',
  },
  // ---- OS-provided voices (speechSynthesis) -------------------------------
  // The OS genuinely ships several real voices per language on desktop, so the
  // picker can offer them as an extra source; it must also be able to say when
  // this device only has one.
  osVoicesTitle: { en: 'Voices built into this device', yue: '呢部機本身有嘅聲線', zh: '本机自带的声音', ja: 'この端末に入っている声' },
  osVoicesCount: {
    en: '{n} device voices · {female} female, {male} male',
    yue: '{n} 把機內聲線 · 女 {female} · 男 {male}',
    zh: '{n} 个机内声音 · 女 {female} · 男 {male}',
    ja: '端末内の声 {n} 個 · 女性 {female} · 男性 {male}',
  },
  osVoicesNone: {
    en: 'This browser exposed no speech voices for this language.',
    yue: '呢個瀏覽器冇提供任何呢種語言嘅聲線。',
    zh: '这个浏览器没有提供任何该语言的声音。',
    ja: 'このブラウザはこの言語の声をひとつも公開していません。',
  },
  osVoicesProbe: { en: 'Check this device’s voices', yue: '檢查呢部機有咩聲線', zh: '检查本机有哪些声音', ja: 'この端末の声を調べる' },
  osVoicesGenderUnknown: { en: 'gender unknown', yue: '性別未知', zh: '性别未知', ja: '性別不明' },
  osVoicesInferred: {
    en: 'Gender is read from the voice name — the browser API has no gender field. A name it does not recognise shows as unknown rather than being guessed.',
    yue: '性別係由聲線名估出嚟——瀏覽器 API 冇性別欄位。認唔到嘅名會顯示「未知」，唔會亂估。',
    zh: '性别是从声音名称推断的——浏览器 API 没有性别字段。认不出的名称会显示「未知」，不会乱猜。',
    ja: '性別は声の名前から推定しています。ブラウザ API に性別の項目はないため、判別できない名前は推測せず「不明」と表示します。',
  },
  osVoicesNetwork: { en: 'network', yue: '要上網', zh: '需要联网', ja: 'ネットワーク' },
  osVoicesDiagTitle: { en: 'Which voices this device really has', yue: '呢部機實際有邊啲聲線', zh: '本机实际有哪些声音', ja: 'この端末にある声の一覧' },
  osVoicesDiagHint: {
    en: 'This is the raw list the browser reports. If a language shows one voice here, that is why you only hear one — no setting in the app can add another.',
    yue: '呢個係瀏覽器報返嚟嘅原始清單。如果某種語言得一把聲，就係你只聽到一把聲嘅原因——App 入面點設定都變唔出第二把。',
    zh: '这是浏览器报告的原始清单。若某语言只有一把声音，这就是你只听到一把的原因——应用里任何设置都变不出第二把。',
    ja: 'ブラウザが報告している生の一覧です。ある言語の声がひとつだけなら、それが「ひとつしか聞こえない」理由です。アプリ側の設定では増やせません。',
  },
  osVoicesDiagEmpty: { en: 'No voices reported by this browser.', yue: '呢個瀏覽器冇報告任何聲線。', zh: '这个浏览器没有报告任何声音。', ja: 'このブラウザは声を報告していません。' },
  osVoicesCaveatIosSilent: {
    en: 'On iPhone and iPad the hardware silent switch mutes all browser speech, and no page can detect it. If voices are listed but you hear nothing, check that switch first.',
    yue: 'iPhone 同 iPad 嘅硬件靜音開關會靜音所有網頁語音，而且任何網頁都偵測唔到。聲線明明有但你聽唔到，先檢查嗰個掣。',
    zh: 'iPhone 和 iPad 的硬件静音开关会让所有网页语音静音，而且任何网页都检测不到。声音明明存在却听不见，请先检查该开关。',
    ja: 'iPhone / iPad の本体横のサイレントスイッチは、ブラウザの音声をすべて消音します。ページ側からは検知できません。声はあるのに聞こえないときは、まずこのスイッチを確認してください。',
  },
  osVoicesCaveatIosOnePerLang: {
    en: 'iOS lists many voices but speaks only one per language — asking for another name in the same language silently plays the default instead.',
    yue: 'iOS 會列出好多聲線，但每種語言實際只會出一把——叫同語言另一個名，會靜靜雞變返預設嗰把。',
    zh: 'iOS 会列出很多声音，但每种语言实际只播一把——请求同语言的另一个名称，会静默改回默认那把。',
    ja: 'iOS は多くの声を一覧に出しますが、実際に鳴るのは言語ごとにひとつだけです。同じ言語の別名を指定しても、既定の声に黙って置き換わります。',
  },
  osVoicesCaveatAndroidSystem: {
    en: 'Android plays whichever voice is set in the system Text-to-speech settings. The page can pick the language, not the voice.',
    yue: 'Android 會用系統「文字轉語音」設定揀好嗰把聲。網頁只可以揀語言，揀唔到聲線。',
    zh: 'Android 会播放系统「文字转语音」设置里选定的声音。网页只能选择语言，不能选择声音。',
    ja: 'Android は端末の「テキスト読み上げ」設定で選ばれている声を再生します。ページ側で選べるのは言語だけで、声そのものは選べません。',
  },
  osVoicesCaveatMacDownload: {
    en: 'macOS installs one compact voice per language by default. Extra enhanced or premium voices must be downloaded in System Settings → Accessibility → Spoken Content.',
    yue: 'macOS 每種語言預設只裝一把精簡聲線。其他增強／高級聲線要去「系統設定 → 輔助使用 → 朗讀內容」自己下載。',
    zh: 'macOS 每种语言默认只装一个精简声音。其他增强／高级声音需在「系统设置 → 辅助功能 → 朗读内容」中自行下载。',
    ja: 'macOS は言語ごとにコンパクトな声をひとつだけ標準で入れています。追加の拡張／プレミアム音声は「システム設定 → アクセシビリティ → 読み上げコンテンツ」からダウンロードが必要です。',
  },
  osVoicesUnreachable: { en: 'listed, but will not play', yue: '列出但唔會出聲', zh: '已列出但不会播放', ja: '一覧にあるが再生されない' },
  osVoicesSubstitute: {
    en: 'other language — mispronounces this one',
    yue: '第二種語言——讀呢種語言會讀錯',
    zh: '其他语言——朗读本语言会读错',
    ja: '別の言語 — この言語を正しく発音しません',
  },
  previewReactions: { en: 'Reactions', yue: '反應聲', zh: '反应声', ja: 'リアクション' },
  previewUniversal: { en: 'Universal', yue: '通用', zh: '通用', ja: '共通' },
  startChat: { en: 'Start chatting', yue: '開始傾偈', zh: '开始聊天', ja: '話し始める' },
  back: { en: 'Back', yue: '返回', zh: '返回', ja: '戻る' },
  settings: { en: 'Settings', yue: '設定', zh: '设置', ja: '設定' },
  sayHi: { en: 'Say hi to {name} 👋', yue: '同 {name} 打個招呼 👋', zh: '跟 {name} 打个招呼 👋', ja: '{name}に挨拶してね 👋' },
  storyContinue: {
    en: 'Answer in the story…',
    yue: '喺故事入面答…',
    zh: '在故事里回应…',
    ja: '物語の中で返す…',
  },
  // Chat wait state — she is thinking / loading a reply, not "typing" like a human keyboard.
  typing: { en: '{name} is thinking…', yue: '{name} 諗緊…', zh: '{name} 正在想…', ja: '{name}が考え中…' },
  bgVoid: { en: 'Night Void', yue: '夜空', zh: '夜空', ja: '夜空' },
  bgAurora: { en: 'Aurora', yue: '極光', zh: '极光', ja: 'オーロラ' },
  bgEmber: { en: 'Ember', yue: '餘燼', zh: '余烬', ja: '余燼' },
  bgSakura: { en: 'Sakura', yue: '櫻花', zh: '樱花', ja: '桜' },
  bgAbyss: { en: 'Abyss', yue: '深海', zh: '深海', ja: '深海' },
  bgRain: { en: 'Rainy Night', yue: '雨夜', zh: '雨夜', ja: '雨の夜' },
  bgSunset: { en: 'Sunset', yue: '夕陽', zh: '夕阳', ja: '夕日' },
  bgMeadow: { en: 'Meadow', yue: '草原', zh: '草原', ja: '草原' },
  bgCloudsea: { en: 'Cloud-Sea Sunset', yue: '夕燒雲海', zh: '夕烧云海', ja: '夕焼け雲海' },
  bgNeon: { en: 'Neon City', yue: '霓虹都市', zh: '霓虹都市', ja: 'ネオン都市' },
  bgSnowmoon: { en: 'Snow Moon', yue: '雪月', zh: '雪月夜', ja: '雪の月夜' },
  bgGalaxy: { en: 'Milky Way', yue: '銀河', zh: '银河', ja: '天の川' },
  bgBeach: { en: 'Beach', yue: '海灘', zh: '海滩', ja: 'ビーチ' },
  bgLakeside: { en: 'Lakeside', yue: '湖畔', zh: '湖畔', ja: '湖畔' },
  bgPlaza: { en: 'Plaza', yue: '廣場', zh: '广场', ja: '広場' },
  bgSunflower: { en: 'Sunflowers', yue: '向日葵', zh: '向日葵', ja: 'ひまわり' },
  bgResort: { en: 'Resort', yue: '度假村', zh: '度假村', ja: 'リゾート' },
  bgHotel: { en: 'Hotel', yue: '酒店', zh: '酒店', ja: 'ホテル' },
  bgPool: { en: 'Pool', yue: '泳池', zh: '泳池', ja: 'プール' },
  bgInfinity: { en: 'Infinity Pool', yue: '無邊泳池', zh: '无边泳池', ja: 'インフィニティプール' },
  bgLagoon: { en: 'Lagoon', yue: '潟湖', zh: '泻湖', ja: 'ラグーン' },
  bgForest: { en: 'Forest', yue: '森林', zh: '森林', ja: '森' },
  bgYard: { en: 'Yard', yue: '庭院', zh: '庭院', ja: '庭' },
  bgShip: { en: 'Ship', yue: '帆船', zh: '帆船', ja: 'ヨット' },
  bgCruise: { en: 'Cruise', yue: '郵輪', zh: '邮轮', ja: 'クルーズ' },
  bgDock: { en: 'Dock', yue: '碼頭', zh: '码头', ja: '桟橋' },
  bgSchool: { en: 'School', yue: '校園', zh: '校园', ja: '校庭' },
  bgPlayground: { en: 'Playground', yue: '遊樂場', zh: '游乐场', ja: '公園' },
  bgJapanGarden: { en: 'Japanese Garden', yue: '日本庭園', zh: '日本庭园', ja: '日本庭園' },
  bgFuji: { en: 'Mount Fuji', yue: '富士山', zh: '富士山', ja: '富士山' },
  bgZenGarden: { en: 'Zen Garden', yue: '禪庭', zh: '禅庭', ja: '枯山水' },
  bgBeachCove: { en: 'Beach Cove', yue: '海灣沙灘', zh: '海湾沙滩', ja: '入り江' },
  bgBeachResort: { en: 'Beach Resort', yue: '海灘度假村', zh: '海滩度假村', ja: 'ビーチリゾート' },
  bgParkEntrance: { en: 'Park Entrance', yue: '樂園入口', zh: '乐园入口', ja: '園の入口' },
  bgCoaster: { en: 'Coaster', yue: '過山車', zh: '过山车', ja: 'コースター' },
  bgCarousel: { en: 'Carousel', yue: '旋轉木馬', zh: '旋转木马', ja: 'メリーゴーランド' },
  bgParkCastle: { en: 'Castle Court', yue: '城堡廣場', zh: '城堡广场', ja: 'お城広場' },
  bgWaterRide: { en: 'Water Ride', yue: '漂流河', zh: '漂流河', ja: 'ウォーターライド' },
  bgSakuraSchool: { en: 'Sakura School', yue: '櫻花校園', zh: '樱花校园', ja: '桜の学校' },
  bgSakuraPark: { en: 'Sakura Park', yue: '櫻花公園', zh: '樱花公园', ja: '桜の公園' },
  bgSakuraBusStop: { en: 'Sakura Bus Stop', yue: '櫻花巴士站', zh: '樱花公交站', ja: '桜のバス停' },
  bgSakuraStreet: { en: 'Sakura Street', yue: '櫻花街', zh: '樱花街', ja: '桜並木の街' },
  bgSakuraShrine: { en: 'Sakura Shrine', yue: '櫻花神社', zh: '樱花神社', ja: '桜の神社' },
  bgSakuraBridge: { en: 'Sakura Bridge', yue: '櫻花橋', zh: '樱花桥', ja: '桜の橋' },
  // 2026-12-21 batch: underwater / pool / Japanese school
  bgUnderwaterOcean: { en: 'Ocean Depths', yue: '海底世界', zh: '海底世界', ja: '海底の世界' },
  bgUnderwaterPool: { en: 'Underwater Pool', yue: '水下泳池', zh: '水下泳池', ja: '水中プール' },
  bgUnderwaterBeach: { en: 'Underwater Beach', yue: '海底沙灘', zh: '海底沙滩', ja: '海中のビーチ' },
  bgUnderwaterDiving: { en: 'Diving Spot', yue: '潛水勝地', zh: '潜水胜地', ja: 'ダイビングスポット' },
  bgUnderwaterDeepsea: { en: 'Deep Sea', yue: '深海秘境', zh: '深海秘境', ja: '深海の秘境' },
  bgUnderwaterShark: { en: 'Shark Waters', yue: '鯊魚海域', zh: '鲨鱼海域', ja: 'サメの海' },
  bgUnderwaterDolphin: { en: 'Dolphin Bay', yue: '海豚灣', zh: '海豚湾', ja: 'イルカの海' },
  bgUnderwaterCoral: { en: 'Coral Reef', yue: '珊瑚礁', zh: '珊瑚礁', ja: 'サンゴ礁' },
  bgUnderwaterIslands: { en: 'Underwater Islands', yue: '海底島嶼', zh: '海底岛屿', ja: '海中の島々' },
  bgUnderwaterResort: { en: 'Underwater Resort', yue: '海底度假村', zh: '海底度假村', ja: '海中リゾート' },
  bgPoolOutdoor: { en: 'Outdoor Pool', yue: '露天泳池', zh: '露天泳池', ja: '屋外プール' },
  bgPoolIndoor: { en: 'Indoor Pool', yue: '室內泳池', zh: '室内泳池', ja: '室内プール' },
  bgPoolEvening: { en: 'Evening Pool', yue: '傍晚泳池', zh: '傍晚泳池', ja: '夕暮れのプール' },
  bgPoolRooftop: { en: 'Rooftop Pool', yue: '天台泳池', zh: '屋顶泳池', ja: '屋上プール' },
  bgJpSchoolClassroom: { en: 'Japanese Classroom', yue: '日式課室', zh: '日式教室', ja: '日本の教室' },
  bgJpSchoolPlayground: { en: 'School Playground', yue: '校園操場', zh: '校园操场', ja: '学校の校庭' },
  bgJpSchoolGym: { en: 'School Gym', yue: '體育館', zh: '体育馆', ja: '体育館' },
  bgJpSchoolHallway: { en: 'School Hallway', yue: '校園走廊', zh: '校园走廊', ja: '学校の廊下' },
  bgJpSchoolRooftop: { en: 'School Rooftop', yue: '校舍天台', zh: '校舍天台', ja: '学校の屋上' },
  bgJpSchoolLibrary: { en: 'School Library', yue: '圖書館', zh: '图书馆', ja: '図書室' },
  bgJpSchoolGate: { en: 'School Gate', yue: '校門', zh: '校门', ja: '校門' },
  bgJpSchoolMusic: { en: 'Music Room', yue: '音樂室', zh: '音乐教室', ja: '音楽室' },
  bgJpSchoolField: { en: 'School Field', yue: '運動場', zh: '运动场', ja: 'グラウンド' },
  bgJpSchoolArt: { en: 'Art Room', yue: '美術室', zh: '美术教室', ja: '美術室' },
  bgJpSchoolCafeteria: { en: 'School Cafeteria', yue: '學校飯堂', zh: '学校食堂', ja: '学食' },
  bgJpSchoolCourtyard: { en: 'School Courtyard', yue: '校園中庭', zh: '校园中庭', ja: '中庭' },
  bgJpSchoolScience: { en: 'Science Lab', yue: '科學實驗室', zh: '科学实验室', ja: '理科室' },
  splashStart: { en: 'START', yue: '開始', zh: '开始', ja: 'はじめる' },
  legalScrollHint: {
    en: 'Scroll to the end to unlock Accept.',
    yue: '請先滾到最底，先可以撳「接受」。',
    zh: '请先滚到最底，才能点「接受」。',
    ja: '最後までスクロールすると「同意する」が押せます。',
  },
  gateScrollHint: {
    en: 'Scroll to the end to continue.',
    yue: '請先滾到最底，先可以繼續。',
    zh: '请先滚到最底，才能继续。',
    ja: '最後までスクロールすると次へ進めます。',
  },
  splashOpenSetup: {
    en: 'Rules & terms →',
    yue: '條款同規則 →',
    zh: '条款与规则 →',
    ja: '規約とルール →',
  },
  rulesViewTitle: {
    en: 'Rules & terms',
    yue: '條款同規則',
    zh: '条款与规则',
    ja: '規約とルール',
  },
  setupOneTitle: {
    en: 'Ready to play',
    yue: '準備好就開始',
    zh: '准备好就开始',
    ja: 'すぐ遊べます',
  },
  setupOneLead: {
    en: 'One tap — we accept the terms, check sound & mic, and open the cast for you.',
    yue: '撳一下就得——條款、聲音同麥克風我哋幫你搞掂，跟住開角色畫面。',
    zh: '点一下即可——条款、声音和麦克风由我们处理，然后打开角色页。',
    ja: 'ワンタップで利用規約・音声・マイクを済ませ、キャスト画面を開きます。',
  },
  setupOneDisclaimer: {
    en: 'By tapping START you confirm you are 18+, accept Privacy & Terms, and understand Amoji is AI.',
    yue: '撳「開始」即表示你滿 18 歲、接受私隱同條款，並知 Amoji 係 AI。',
    zh: '点「开始」即表示你已满 18 岁、接受隐私与条款，并知 Amoji 为 AI。',
    ja: '「はじめる」を押すと18歳以上・規約同意・AIであることを確認したことになります。',
  },
  setupDisclosureAiTitle: {
    en: 'AI disclosure',
    yue: 'AI 說明',
    zh: 'AI 说明',
    ja: 'AIに関する説明',
  },
  setupFullDocHint: {
    en: 'Full printable pages:',
    yue: '可列印／完整版頁面：',
    zh: '可打印完整版页面：',
    ja: '全文のページ：',
  },
  setupSoundFailTitle: {
    en: 'No sound heard?',
    yue: '聽唔到聲？',
    zh: '听不到声音？',
    ja: '声が聞こえない？',
  },
  setupSoundFailLead: {
    en: 'You can still play — type in chat. Fix sound in Settings later, or try: silent switch off, volume up, unplug Bluetooth.',
    yue: '仍然玩得——打字傾偈就得。之後去設定調聲，或者試：關靜音掣、大聲啲、拔藍牙。',
    zh: '仍可游玩——在聊天里打字即可。稍后在设置里调声音，或试：关静音键、调大音量、拔掉蓝牙。',
    ja: 'そのまま遊べます——チャット入力でOK。あとで設定から直すか、消音スイッチ・音量・Bluetoothを確認。',
  },
  loginPrompt: { en: 'What should I call you?', yue: '點稱呼你呀？', zh: '该怎么称呼你？', ja: 'なんて呼べばいい？' },
  loginCta: { en: 'Continue →', yue: '開始 →', zh: '开始 →', ja: '始める →' },
  loginSkip: { en: 'skip', yue: '略過', zh: '跳过', ja: 'スキップ' },
  selectTitle: { en: 'Build your companion', yue: '打造你嘅小伙伴', zh: '打造你的伙伴', ja: '相棒をつくる' },
  confirmCta: { en: 'START', yue: 'START', zh: 'START', ja: 'START' },
  changeCta: { en: 'Change', yue: '更改', zh: '更改', ja: '変更' },
  previewCurrent: { en: 'current companion', yue: '而家嘅小伙伴', zh: '当前的伙伴', ja: 'いまの相棒' },
  previewNew: { en: 'new choice — tap Change to apply', yue: '新選擇——撳「更改」先會生效', zh: '新选择——点「更改」后生效', ja: '新しい選択——「変更」で適用' },
  openSelect: { en: 'Tap to change character / scene / language', yue: '撳呢度轉角色 / 場景 / 語言', zh: '点击更换角色 / 场景 / 语言', ja: 'タップで相棒・場所・言語を変更' },
  statusIdle: { en: 'idle', yue: '待命', zh: '待命', ja: '待機中' },
  statusThinking: { en: 'thinking…', yue: '諗緊…', zh: '正在想…', ja: '考え中…' },
  statusSpeaking: { en: 'speaking…', yue: '講緊…', zh: '正在说…', ja: '話してる…' },
  statusListening: { en: 'listening…', yue: '聽緊…', zh: '正在听…', ja: '聞いてる…' },
  statusPreparing: { en: 'preparing…', yue: '準備緊…', zh: '准备中…', ja: '準備中…' },
  moodJoy: { en: 'happy', yue: '開心', zh: '开心', ja: '嬉しい' },
  moodAngry: { en: 'annoyed', yue: '嬲嬲哋', zh: '有点小情绪', ja: '拗ねてる' },
  moodSad: { en: 'down', yue: '唔開心', zh: '有点低落', ja: '落ち込み' },
  moodSurprised: { en: 'surprised', yue: '好驚訝', zh: '惊讶', ja: 'びっくり' },
  moodRelaxed: { en: 'relaxed', yue: '好放鬆', zh: '很放松', ja: 'リラックス' },
  moodNeutral: { en: 'calm', yue: '平靜', zh: '平静', ja: '穏やか' },
  voiceReplies: { en: 'Voice replies', yue: '語音回覆', zh: '语音回复', ja: '音声返答' },

  muteAll: { en: 'Mute all', yue: '全部靜音', zh: '全部静音', ja: 'すべてミュート' },
  // J-103: her voice only — the room's one-tap true zero. iPhone cannot take
  // its hardware volume to 0 while the room is capturing (call-like route), so
  // this is the control that really silences her without touching anything else.
  herVoiceMute: { en: 'Mute her voice', yue: '她靜音', zh: '她静音', ja: '声を消す' },
  herVoiceOn: { en: 'Hear her voice', yue: '開她的聲音', zh: '开她的声音', ja: '声を出す' },
  unmuteAll: { en: 'Unmute all', yue: '取消全部靜音', zh: '取消全部静音', ja: 'すべて解除' },
  muteAllHint: {
    en: 'Turn off all sound, voice, and effects. Mic stays separate.',
    yue: '關閉全部聲音、語音同音效。咪高峰唔受影響。',
    zh: '关闭全部声音、语音和音效。麦克风不受影响。',
    ja: '音声・ボイス・効果音をすべてオフ。マイクは別です。',
  },

  neuralVoice: { en: 'Neural voice (online)', yue: '神經語音（在線）', zh: '神经语音（在线）', ja: 'ニューラル音声（オンライン）' },
  voicePickerTitle: { en: 'Available voices', yue: '可用嘅聲線', zh: '可用的声音', ja: '使える声' },
  voicePickerHint: {
    en: 'Tap a voice to hear it and keep it. Same speaker × Deep / Mid / Bright pitch buttons — pick the colour that fits the persona.',
    yue: '撳一把聲嚟試聽同記住。同一把聲有低／中／高音掣，揀啱角色嘅音色。',
    zh: '点一个声音试听并记住。同一说话人有低／中／高音按钮，选适合角色的音色。',
    ja: '声をタップして試聴し保存します。同じ話者に低／中／高のピッチボタンがあり、キャラに合う色を選べます。',
  },
  ttsPicksTitle: { en: 'TTS keep / delete (TTS-001–218)', yue: 'TTS 保留／刪除（TTS-001–218）', zh: 'TTS 保留／删除（TTS-001–218）', ja: 'TTS 残す／削除（TTS-001–218）' },
  ttsPicksHint: {
    en: 'These TTS-### numbers are for keep or delete — not reaction SFX #N. Edge rows can try a preview (the Microsoft endpoint often refuses this app). Other rows are link-only and need their own engine; they are listed, not bundled.',
    yue: '呢啲 TTS-### 編號係用嚟講保留定刪除，唔係反應音效 #N。Edge 可以試聽（Microsoft 端點好多時拒呢個 app）。其他係 link-only，要自己嘅引擎，而家只係列出，未打包。',
    zh: '这些 TTS-### 编号用于保留或删除，不是反应音效 #N。Edge 可以试听（Microsoft 端点常常拒绝本应用）。其余为 link-only，需要各自引擎，目前只列出、未打包。',
    ja: 'この TTS-### 番号は残す／削除用で、リアクション効果音の #N ではありません。Edge は試聴できます（Microsoft の端点がこのアプリを拒否することが多いです）。他はリンクのみで、エンジンは同梱していません。',
  },
  ttsPicksKeep: { en: 'Keep', yue: '保留', zh: '保留', ja: '残す' },
  ttsPicksDelete: { en: 'Delete', yue: '刪除', zh: '删除', ja: '削除' },
  ttsPicksPreview: { en: 'Preview', yue: '試聽', zh: '试听', ja: '試聴' },
  ttsPicksEdge: { en: 'Edge · preview may fail', yue: 'Edge · 試聽可能失敗', zh: 'Edge · 试听可能失败', ja: 'Edge · 試聴が失敗する場合あり' },
  ttsPicksLinkOnly: { en: 'link-only · needs engine', yue: 'link-only · 要引擎', zh: 'link-only · 需要引擎', ja: 'リンクのみ · エンジンが必要' },
  ttsPicksOfferedAbove: { en: 'Already offered above — same voice', yue: '上面已經有 — 同一把聲', zh: '上面已有 — 同一个声音', ja: '上にあります — 同じ声' },
  memoryTitle: { en: 'Memory', yue: '記憶', zh: '记忆', ja: '記憶' },
  forgetBtn: { en: 'Forget everything', yue: '全部忘記', zh: '全部忘记', ja: 'すべて忘れる' },
  tutorBtn: { en: 'How to use', yue: '使用教學', zh: '使用教学', ja: '使い方' },
  micTitle: { en: 'Tap the orb to talk', yue: '撳個波講嘢', zh: '点彩球说话', ja: 'オーブをタップして話す' },
  micOff: { en: 'Microphone off — tap to turn on', yue: '咪高峰咗 — 撳開返', zh: '麦克风已关 — 点按开启', ja: 'マイクオフ — タップでオン' },
  // The tap was accepted and the capture is opening. Without this the button
  // said nothing at all for a second, which the owner read as "dead" and
  // answered by pressing again (the press that used to wedge the turn).
  micOpening: { en: 'Opening the microphone…', yue: '開緊咪高峰…', zh: '正在打开麦克风…', ja: 'マイクを開いています…' },
  sendBtn: { en: 'Send', yue: '傳送', zh: '发送', ja: '送信' },
  scrollLeft: { en: 'Scroll left', yue: '向左滑', zh: '向左滚动', ja: '左にスクロール' },
  scrollRight: { en: 'Scroll right', yue: '向右滑', zh: '向右滚动', ja: '右にスクロール' },
  close: { en: 'Close', yue: '關閉', zh: '关闭', ja: '閉じる' },
  setupProgress: {
    en: 'Setup progress',
    yue: '設定進度',
    zh: '设置进度',
    ja: 'セットアップの進行状況',
  },
  next: { en: 'Next', yue: '下一步', zh: '下一步', ja: '次へ' },
  setupStepOf: {
    en: 'Step {n} of {total}',
    yue: '第 {n} 步，共 {total} 步',
    zh: '第 {n} 步，共 {total} 步',
    ja: '{total} 中の {n}',
  },
  idleRailAria: {
    en: 'Idle rail #{num} {name}, {state}',
    yue: '閒置軌道 #{num} {name}，{state}',
    zh: '闲置轨道 #{num} {name}，{state}',
    ja: 'アイドル軌道 #{num} {name}、{state}',
  },
  idleEnabled: { en: 'enabled', yue: '已啟用', zh: '已启用', ja: 'オン' },
  idleDisabled: { en: 'disabled', yue: '已停用', zh: '已停用', ja: 'オフ' },
  idlePickerOpen: { en: 'Idles', yue: '閒置姿勢', zh: '闲置姿势', ja: 'ポーズ' },
  idlePickerTitle: { en: 'Idle poses', yue: '閒置姿勢', zh: '闲置姿势', ja: 'アイドルポーズ' },
  idlePickerAuto: { en: 'Auto rotation', yue: '自動輪換', zh: '自动轮换', ja: '自動ローテーション' },
  idlePickerAutoDesc: {
    en: 'Return to normal rotation',
    yue: '返去正常輪換',
    zh: '返回正常轮换',
    ja: '通常のローテーションに戻す',
  },
  idlePickerSelected: { en: 'Selected', yue: '已選', zh: '已选', ja: '選択中' },
  idlePickerPlanted: { en: 'feet planted', yue: '貼地', zh: '贴地', ja: '接地' },
  idlePickerFloating: { en: 'floating feet', yue: '浮腳', zh: '浮脚', ja: '足が浮く' },
  idlePickerOwner: { en: 'Picked by you', yue: '你揀嘅', zh: '你选的', ja: 'オーナー採用' },
  idlePickerNew: { en: 'New', yue: '新', zh: '新', ja: '新着' },
  // Pose preview (owner 2026-12-05, J-025). The panel groups the owner's nine
  // first, then real dances, then martial forms (C120/C121 — never a dance),
  // then everything else. `${name}` is the C-code plus the clip name.
  posePickerTitle: { en: 'Pose preview', yue: '姿勢預覽', zh: '姿势预览', ja: 'ポーズを見る' },
  posePickerOpen: { en: 'Choose pose', yue: '揀姿勢', zh: '选择姿势', ja: 'ポーズを選ぶ' },
  posePickerAria: {
    en: 'Preview {name} on her',
    yue: '喺佢身上試 {name}',
    zh: '在她身上预览 {name}',
    ja: '{name} を彼女で試す',
  },
  posePickerAuto: { en: 'Auto', yue: '自動', zh: '自动', ja: '自動' },
  posePickerAutoDesc: { en: 'Back to idle', yue: '返去待機', zh: '回到待机', ja: '待機に戻る' },
  posePickerGroupOwner: { en: 'Your picks', yue: '你揀嘅', zh: '你选的', ja: 'オーナー採用' },
  posePickerGroupDances: { en: 'Dances', yue: '舞蹈', zh: '舞蹈', ja: 'ダンス' },
  posePickerGroupMartial: { en: 'Martial forms', yue: '武術套路', zh: '武术套路', ja: '武術の型' },
  posePickerGroupOther: { en: 'Other poses & moves', yue: '其他姿勢同動作', zh: '其他姿势和动作', ja: 'その他のポーズ' },
  posePickerTagDance: { en: 'Dance', yue: '舞', zh: '舞', ja: 'ダンス' },
  posePickerTagMartial: { en: 'Martial form', yue: '武術', zh: '武术', ja: '武術' },
  posePickerTagPose: { en: 'Pose', yue: '姿勢', zh: '姿势', ja: 'ポーズ' },
  posePickerFeetFree: { en: 'feet free', yue: '腳部自由', zh: '脚部自由', ja: '足が動く' },
  // In-room trigger rails (owner 2026-11-30). `${n}` is the visible chip
  // number; `${name}`/`${purpose}` say which pose and when it is for.
  chatRailsGroupIdle: { en: 'Idle poses', yue: '閒置姿勢', zh: '闲置姿势', ja: 'ポーズ' },
  chatRailsGroupPoke: { en: 'Poke voice lines', yue: '拮佢時講嘅嘢', zh: '戳她时的语音', ja: 'つついた時の声' },
  chatRailsIdleAria: {
    en: 'Idle pose {n}: {name} — {purpose}',
    yue: '閒置姿勢 {n}：{name} — {purpose}',
    zh: '闲置姿势 {n}：{name} — {purpose}',
    ja: 'ポーズ {n}：{name} — {purpose}',
  },
  // Zone-agnostic since 2026-12-01: the same 7 voices answer any poke, so a
  // chip must never claim a body part it no longer targets.
  chatRailsPokeAria: {
    en: 'Poke voice {n}',
    yue: '拮聲 {n}',
    zh: '戳声 {n}',
    ja: 'つつき声 {n}',
  },
  // J-131 (2026-12-13): the pose LIBRARY is listed in the same left column, so
  // every library row names its code (the C/L number he reads), its library
  // number and the clip name. `${n}` stays in the label so "delete P12" still
  // identifies one row, but the chip face shows `${code}` — never a bare number.
  chatRailsPoseLibAria: {
    en: 'Pose {code} ({n}): {name}',
    yue: '姿勢 {code}（{n}）：{name}',
    zh: '姿势 {code}（{n}）：{name}',
    ja: 'ポーズ {code}（{n}）：{name}',
  },
  // Numbered music rail (owner 2026-12-07). `${n}` is the visible chip number;
  // `${title}` is the catalogue row's real title — never a raw filename.
  musicRailGroup: { en: 'Songs and music', yue: '歌同音樂', zh: '歌曲和音乐', ja: '曲と音楽' },
  musicRailAria: {
    en: 'Music {n}: {title}',
    yue: '歌曲 {n}：{title}',
    zh: '歌曲 {n}：{title}',
    ja: '曲 {n}：{title}',
  },
  musicRailOpen: { en: 'Show all songs and music', yue: '睇晒所有歌同音樂', zh: '查看全部歌曲和音乐', ja: '曲を全部見る' },
  musicRailClose: { en: 'Hide the song list', yue: '收埋個歌單', zh: '收起歌曲列表', ja: '曲リストを閉じる' },
  musicRailPickerTitle: { en: 'All songs, music and dances', yue: '全部歌、音樂同舞步', zh: '全部歌曲、音乐和舞步', ja: '曲・音楽・ダンス' },
  musicRailGroupSing: { en: 'She sings', yue: '佢唱', zh: '她唱', ja: '歌う' },
  musicRailGroupListen: { en: 'Music to listen', yue: '聽嘅音樂', zh: '听的音乐', ja: '聴く曲' },
  musicRailGroupDance: { en: 'Dance moves', yue: '舞步', zh: '舞步', ja: 'ダンス' },
  // Poke-voice picker (owner 2026-12-05). A tap pins a recorded one-shot as the
  // answer to every body poke; Auto returns to the shipped per-zone table.
  pokeVoiceTitle: { en: 'Poke voice', yue: '拮佢把聲', zh: '戳她声音', ja: 'つつき声' },
  pokeVoiceOpen: { en: 'Choose poke voice', yue: '揀拮聲', zh: '选择戳声', ja: 'つつき声を選ぶ' },
  pokeVoiceAria: {
    en: 'Play {name}',
    yue: '播放 {name}',
    zh: '播放 {name}',
    ja: '{name} を再生',
  },
  pokeVoiceAuto: { en: 'Auto', yue: '自動', zh: '自动', ja: '自動' },
  pokeVoiceAutoDesc: { en: 'Body-part voice', yue: '跟身體部位', zh: '按身体部位', ja: '部位ごとの声' },
  pokeVoiceOuch: { en: 'Ouch', yue: '哎呀', zh: '哎哟', ja: 'イタッ' },
  pokeVoiceOh: { en: 'Oh', yue: '哦', zh: '哦', ja: 'あっ' },
  pokeVoiceWhat: { en: 'What?', yue: '乜事？', zh: '什么？', ja: 'なに？' },
  pokeVoiceYelp: { en: 'Yelp', yue: '嘩', zh: '啊', ja: 'キャッ' },
  pokeVoiceArrr: { en: 'Arrr', yue: '哎呀呀', zh: '哎哟呀', ja: 'うわっ' },
  pokeVoiceHuh: { en: 'Huh', yue: '吓？', zh: '咦？', ja: 'え？' },
  pokeVoiceGasp: { en: 'Gasp', yue: '倒抽氣', zh: '倒吸气', ja: 'はっ' },
  pokeVoiceAh: { en: 'Ah', yue: '啊', zh: '啊', ja: 'あー' },
  pokeVoiceGrunt: { en: 'Grunt', yue: '哼', zh: '哼', ja: 'ぐっ' },
  pokeVoiceOw: { en: 'Ow', yue: '痛', zh: '痛', ja: 'いた' },
  pokeVoiceArgh: { en: 'Argh', yue: '唉呀', zh: '哎呀', ja: 'うー' },
  // Pose names — one per IDLE_RAIL_POSES row.
  idlePoseAttentive: { en: 'Attentive', yue: '留心聽', zh: '留心听', ja: '聞き上手' },
  idlePoseBreathe: { en: 'Calm breath', yue: '慢慢呼吸', zh: '慢慢呼吸', ja: '静かな呼吸' },
  idlePoseCheerful: { en: 'Cheerful', yue: '開朗', zh: '开朗', ja: 'ごきげん' },
  idlePoseCelebrate: { en: 'Party dance', yue: '派對舞', zh: '派对舞', ja: 'パーティーダンス' },
  idlePoseWave: { en: 'Arm wave', yue: '揮手舞', zh: '挥手舞', ja: 'ウェーブダンス' },
  idlePoseStreet: { en: 'Street step', yue: '街舞步', zh: '街舞步', ja: 'ストリート' },
  idlePoseShowOff: { en: 'Show-off', yue: '炫技', zh: '炫技', ja: '見せ場' },
  idlePoseBashful: { en: 'Bashful', yue: '怕醜', zh: '害羞', ja: '照れ' },
  idlePoseRelaxed: { en: 'Weight shift', yue: '換腳企', zh: '换脚站', ja: '重心移動' },
  idlePoseSettled: { en: 'Settled', yue: '靜靜企', zh: '静静站', ja: 'すっくと立つ' },
  // Pose situations — when to choose that chip.
  idlePurposeAttentive: {
    en: 'while she listens to you',
    yue: '聽緊你講嘢',
    zh: '在听你说话',
    ja: '話を聞いている時',
  },
  idlePurposeBreathe: {
    en: 'quiet moment, settling down',
    yue: '靜落嚟嘅時候',
    zh: '安静下来的时候',
    ja: '静かに落ち着く時',
  },
  idlePurposeCheerful: {
    en: 'good news, happy mood',
    yue: '有好消息、心情好',
    zh: '有好消息、心情好',
    ja: 'いい知らせで嬉しい時',
  },
  idlePurposeCelebrate: {
    en: 'party or celebration',
    yue: '開派對、慶祝',
    zh: '开派对、庆祝',
    ja: 'パーティーやお祝い',
  },
  idlePurposeWave: {
    en: 'waving, showing her arms',
    yue: '揮手、展示身手',
    zh: '挥手、展示身手',
    ja: '手を振る、見せ場',
  },
  idlePurposeStreet: {
    en: 'confident street attitude',
    yue: '自信、有型',
    zh: '自信、有型',
    ja: '自信がある時',
  },
  idlePurposeShowOff: {
    en: 'big show-off moment',
    yue: '想炫技、搶眼',
    zh: '想炫技、抢眼',
    ja: '目立ちたい時',
  },
  idlePurposeBashful: {
    en: 'complimented, shy mood',
    yue: '俾人讚、怕醜',
    zh: '被称赞、害羞',
    ja: '褒められて照れる時',
  },
  idlePurposeRelaxed: {
    en: 'waiting, weight on one leg',
    yue: '等你、單腳企',
    zh: '等你、单脚站',
    ja: '待っている時',
  },
  idlePurposeSettled: {
    en: 'nothing happening, simply present',
    yue: '冇事發生、靜靜陪住',
    zh: '没事发生、静静陪着',
    ja: '何もない静かな時',
  },
  // J-031 (owner 2026-12-05) — the 23 new rail chips, slots 1–7 and 10–25.
  // Chip 8 (idlePoseStreet) and chip 9 (idlePoseShowOff) keep their existing
  // copy above unchanged.
  idlePoseHipHop: { en: 'Hip-hop', yue: '街頭舞', zh: '街舞', ja: 'ヒップホップ' },
  idlePoseDanceParty: { en: 'Dance party', yue: '派對舞步', zh: '派对舞步', ja: 'ダンスパーティー' },
  idlePoseRobotDance: { en: 'Robot dance', yue: '機械人舞', zh: '机器人舞', ja: 'ロボットダンス' },
  idlePoseThumbsUp: { en: 'Thumbs up', yue: '舉拇指讚', zh: '竖大拇指', ja: 'サムズアップ' },
  idlePoseBigCheer: { en: 'Big cheer', yue: '大聲打氣', zh: '大声打气', ja: '大きな声援' },
  idlePoseHurray: { en: 'Hurray', yue: '勝利歡呼', zh: '胜利欢呼', ja: 'やったー' },
  idlePoseTaDa: { en: 'Ta-da!', yue: '登場喇！', zh: '闪亮登场！', ja: 'じゃじゃーん！' },
  idlePoseKata: { en: 'Kata', yue: '套路', zh: '套路', ja: '型' },
  idlePoseTaiChi: { en: 'Tai chi', yue: '太極', zh: '太极', ja: '太極拳' },
  idlePoseDrawSword: { en: 'Draw sword', yue: '拔劍', zh: '拔剑', ja: '抜刀' },
  idlePoseSwordTaunt: { en: 'Sword taunt', yue: '舞劍挑釁', zh: '舞剑挑衅', ja: '剣で挑発' },
  idlePosePunchJab: { en: 'Punch jab', yue: '出拳', zh: '出拳', ja: 'ジャブ' },
  idlePoseAngryStomp: { en: 'Angry stomp', yue: '嬲到踏地', zh: '生气跺脚', ja: '怒りの足踏み' },
  idlePosePlayPunch: { en: 'Playful punch', yue: '玩住打一拳', zh: '玩闹出拳', ja: 'ふざけてパンチ' },
  idlePoseBow: { en: 'Bow', yue: '鞠躬', zh: '鞠躬', ja: 'お辞儀' },
  idlePoseGentleSway: { en: 'Gentle sway', yue: '輕輕搖擺', zh: '轻轻摇摆', ja: 'ゆるやかに揺れる' },
  idlePoseBored: { en: 'Bored', yue: '悶', zh: '无聊', ja: '退屈' },
  idlePoseThinking: { en: 'Thinking', yue: '思考緊', zh: '思考中', ja: '考え中' },
  idlePoseGlanceAround: { en: 'Glance around', yue: '周圍望', zh: '四处张望', ja: 'きょろきょろ' },
  idlePoseStretchOut: { en: 'Stretch out', yue: '伸展', zh: '伸展', ja: 'ストレッチ' },
  idlePoseArmStretch: { en: 'Arm stretch', yue: '拉伸手臂', zh: '拉伸手臂', ja: '腕を伸ばす' },
  idlePoseEasyStand: { en: 'Easy stand', yue: '輕鬆企', zh: '轻松站', ja: '楽な立ち' },
  idlePoseSimpleStand: { en: 'Simple stand', yue: '簡單站', zh: '简单站', ja: 'ふつうの立ち' },
  idlePurposeHipHop: {
    en: 'busting a quick dance',
    yue: '跳返兩下舞',
    zh: '跳两下舞',
    ja: 'ちょっと踊る時',
  },
  idlePurposeDanceParty: {
    en: 'party mood, dancing with you',
    yue: '開派對、同你一齊跳',
    zh: '派对气氛、和你一起跳',
    ja: 'パーティー気分で一緒に踊る時',
  },
  idlePurposeRobotDance: {
    en: 'being silly and playful',
    yue: '貪玩、搞笑',
    zh: '贪玩、搞笑',
    ja: 'おちゃめに遊ぶ時',
  },
  idlePurposeThumbsUp: {
    en: 'approving what you said',
    yue: '贊成你講嘅嘢',
    zh: '赞成你说的话',
    ja: 'あなたの話に賛成する時',
  },
  idlePurposeBigCheer: {
    en: 'cheering for good news',
    yue: '為好消息打氣',
    zh: '为好消息欢呼',
    ja: 'いい知らせを喜ぶ時',
  },
  idlePurposeHurray: {
    en: 'agreeing with you happily',
    yue: '開心應承你',
    zh: '开心地答应你',
    ja: 'うれしく同意する時',
  },
  idlePurposeTaDa: {
    en: 'showing off something new',
    yue: '晒新嘢俾你睇',
    zh: '秀新东西给你看',
    ja: '新しいものを見せる時',
  },
  idlePurposeKata: {
    en: 'practising a martial form',
    yue: '練緊武術套路',
    zh: '在练武术套路',
    ja: '武術の型を練習する時',
  },
  idlePurposeTaiChi: {
    en: 'slow tai-chi breathing',
    yue: '慢慢打太極',
    zh: '慢慢打太极',
    ja: 'ゆっくり太極拳をする時',
  },
  idlePurposeDrawSword: {
    en: 'drawing a sword to look ready',
    yue: '拔劍擺好陣勢',
    zh: '拔剑摆好架式',
    ja: '剣を抜いて構える時',
  },
  idlePurposeSwordTaunt: {
    en: 'taunting with a sword',
    yue: '持劍挑釁',
    zh: '持剑挑衅',
    ja: '剣で挑発する時',
  },
  idlePurposePunchJab: {
    en: 'throwing a quick jab',
    yue: '快速出拳',
    zh: '快速出拳',
    ja: 'すばやくジャブを打つ時',
  },
  idlePurposeAngryStomp: {
    en: 'annoyed and stomping',
    yue: '嬲到踏地',
    zh: '生气跺脚',
    ja: '怒って足を踏む時',
  },
  idlePurposePlayPunch: {
    en: 'mucking about with you',
    yue: '同你玩住打',
    zh: '和你玩闹打拳',
    ja: 'ふざけて遊ぶ時',
  },
  idlePurposeBow: {
    en: 'greeting you politely',
    yue: '有禮貌咁打招呼',
    zh: '有礼貌地打招呼',
    ja: '丁寧に挨拶する時',
  },
  idlePurposeGentleSway: {
    en: 'a slow song moment',
    yue: '慢歌時刻',
    zh: '慢歌时刻',
    ja: 'スローバラードの時',
  },
  idlePurposeBored: {
    en: 'waiting and a bit bored',
    yue: '等緊、有啲悶',
    zh: '等着、有点闷',
    ja: '待っていて少し退屈な時',
  },
  idlePurposeThinking: {
    en: 'working something out',
    yue: '諗緊嘢',
    zh: '正在想办法',
    ja: '何かを考えている時',
  },
  idlePurposeGlanceAround: {
    en: 'looking around the room',
    yue: '周圍望下',
    zh: '四处看看',
    ja: 'あたりを見回す時',
  },
  idlePurposeStretchOut: {
    en: 'loosening up',
    yue: '鬆一鬆筋骨',
    zh: '松松筋骨',
    ja: '体をほぐす時',
  },
  idlePurposeArmStretch: {
    en: 'stretching her arms',
    yue: '拉伸手臂',
    zh: '拉伸手臂',
    ja: '腕を伸ばす時',
  },
  idlePurposeEasyStand: {
    en: 'just standing easily',
    yue: '輕輕鬆鬆企喺度',
    zh: '轻轻松松站着',
    ja: '気楽に立っている時',
  },
  idlePurposeSimpleStand: {
    en: 'a plain quiet stand',
    yue: '靜靜咁企',
    zh: '安静地站着',
    ja: '静かに立っている時',
  },
  settingsCompanion: { en: 'Companion', yue: '小伙伴', zh: '伙伴', ja: '相棒' },
  settingsScene: { en: 'Scene', yue: '場景', zh: '场景', ja: '場所' },
  settingsVoice: { en: 'Voice', yue: '聲音', zh: '声音', ja: '音声' },
  settingsData: { en: 'Memory & data', yue: '記憶同資料', zh: '记忆与数据', ja: '記憶とデータ' },
  settingsHelp: { en: 'Help', yue: '幫助', zh: '帮助', ja: 'ヘルプ' },
  // 2026-12-08 — the owner's silent-after-reload defect: one tap restores every
  // audio default and re-unlocks sound inside the tap (a real gesture).
  resetSoundSettings: {
    en: 'Reset sound settings',
    yue: '重設聲音設定',
    zh: '重置声音设置',
    ja: 'サウンド設定をリセット',
  },
  resetSoundHint: {
    en: 'Clears a stuck mute and turns her voice back on.',
    yue: '清除卡住咗嘅靜音，開返佢把聲。',
    zh: '清除卡住的静音，重新打开她的声音。',
    ja: '固まったミュートを解除して、彼女の声を戻します。',
  },
  resetSoundDone: {
    en: 'Sound settings reset — her voice is on.',
    yue: '聲音設定已重設，佢把聲開返喇。',
    zh: '声音设置已重置，她的声音已打开。',
    ja: 'サウンド設定をリセットしました。彼女の声はオンです。',
  },
  yourName: { en: 'Your name', yue: '你嘅名字', zh: '你的名字', ja: 'あなたの名前' },
  yourNamePlaceholder: { en: 'Simon', yue: '嘉欣', zh: '小明', ja: '太郎' },
  yourGender: { en: 'You are', yue: '你係', zh: '你是', ja: 'あなたは' },
  genderMale: { en: 'Male', yue: '男仔', zh: '男生', ja: '男性' },
  genderFemale: { en: 'Female', yue: '女仔', zh: '女生', ja: '女性' },
  genderSecret: { en: 'Rather not say', yue: '保密', zh: '保密', ja: '内緒' },
  clearHistory: { en: 'Clear chat history', yue: '清空傾偈紀錄', zh: '清空聊天记录', ja: '会話履歴を消去' },
  // r2026-10-05.122 — the Companion Card (.aigf)
  companionFile: { en: 'Companion file', yue: '伴侶檔案', zh: '伴侣档案', ja: 'コンパニオンカード' },
  exportCompanion: { en: 'Save her to file ⬇', yue: '儲存佢落檔案 ⬇', zh: '保存到文件 ⬇', ja: 'ファイルに保存 ⬇' },
  importCompanion: { en: 'Load from file ⬆', yue: '由檔案載入 ⬆', zh: '从文件载入 ⬆', ja: 'ファイルから読む ⬆' },
  companionFileBad: { en: 'That file is not a companion card ({reason})', yue: '呢個檔案唔係伴侶檔案（{reason}）', zh: '这个文件不是伴侣档案（{reason}）', ja: 'それはコンパニオンカードではありません（{reason}）' },
  // r119 — no-audio watchdog: her last line went unheard; ANY tap replays it
  replayHint: { en: 'That line didn’t play — tap to hear it once more', yue: '今次把聲未播出——撳一下再播', zh: '这一句还没播出来——点一下重播', ja: 'この一文の声がまだ再生されていません — タップして再生' },
  clearHistoryConfirm: { en: 'Clear the whole conversation history?', yue: '真係要清空晒成個傾偈紀錄？', zh: '确定要清空全部聊天记录吗？', ja: '会話履歴をすべて消去しますか？' },
  forgetConfirm: { en: 'Forget everything she remembers about you?', yue: '要佢忘記晒所有關於你嘅記憶？', zh: '要TA忘记所有关于你的记忆吗？', ja: 'あなたのことをすべて忘れさせますか？' },
  memoryBrowser: { en: 'What she remembers', yue: '佢記住咗嘅嘢', zh: '她记住的事', ja: '覚えていること' },
  memoryEmpty: {
    en: 'Nothing yet — she learns as you two chat.',
    yue: '仲未有——傾偈傾得多，佢就會記住。',
    zh: '还没有——聊得越多，她记得越多。',
    ja: 'まだない——話すほど覚えるよ。',
  },
  memoryAddPlaceholder: { en: 'Teach her something to remember…', yue: '話樣嘢俾佢記住…', zh: '告诉她要记住的事…', ja: '覚えてほしいことを教えて…' },
  memoryAdd: { en: 'Add', yue: '加入', zh: '添加', ja: '追加' },
  memoryExport: { en: 'Copy all', yue: '複製全部', zh: '复制全部', ja: 'すべてコピー' },
  memoryCopied: { en: 'Copied ✓', yue: '複製咗 ✓', zh: '已复制 ✓', ja: 'コピー ✓' },
  memoryTypePreference: { en: 'likes', yue: '鍾意', zh: '喜欢', ja: '好き' },
  memoryTypeEvent: { en: 'moment', yue: '往事', zh: '经历', ja: '思い出' },
  memoryTypePlan: { en: 'plan', yue: '計劃', zh: '计划', ja: '予定' },
  forgetOneConfirm: { en: 'Forget just this memory?', yue: '淨係唔記得呢樣嘢？', zh: '只忘记这一条吗？', ja: 'これだけ忘れる？' },
  diaryTitle: {
    en: '📖 Her diary — how she remembers your recent days',
    yue: '📖 佢嘅日記——佢點樣記住你哋最近嘅日子',
    zh: '📖 她的日记——她如何记住你们最近的日子',
    ja: '📖 彼女の日記——最近の日々をどう覚えているか',
  },
  diaryEmpty: {
    en: 'No entries yet — she writes a line after every chat.',
    yue: '仲未有——每次傾偈之後，佢會寫低一筆。',
    zh: '还没有——每次聊天后，她都会记下一笔。',
    ja: 'まだない——会話のたびに一行書き留めるよ。',
  },
  // memory v6 (r2026-10-06.130) — annual dates + her promises
  datesTitle: {
    en: '🎂 Dates she celebrates every year',
    yue: '🎂 佢每年都慶祝嘅日子',
    zh: '🎂 她每年都庆祝的日子',
    ja: '🎂 毎年祝ってくれる日',
  },
  datesEmpty: {
    en: 'None yet — tell her when your birthday is.',
    yue: '仲未有——話俾佢知你生日幾時吖。',
    zh: '还没有——告诉她你的生日是什么时候吧。',
    ja: 'まだない——誕生日を教えてね。',
  },
  promisesTitle: {
    en: '🤝 Things she promised you',
    yue: '🤝 佢應承過你嘅嘢',
    zh: '🤝 她答应过你的事',
    ja: '🤝 あなたとの約束',
  },
  promisesEmpty: {
    en: 'None yet — she remembers every promise she makes.',
    yue: '仲未有——佢應承咗嘅嘢，佢會記住。',
    zh: '还没有——她答应过的事都会记住。',
    ja: 'まだない——約束したことはちゃんと覚えてるよ。',
  },
  settingsMode: { en: 'Mode', yue: '模式', zh: '模式', ja: 'モード' },
  modeChat: { en: 'Chat', yue: '傾偈', zh: '聊天', ja: 'チャット' },
  modeStory: { en: 'Story', yue: '故事', zh: '故事', ja: 'ストーリー' },
  softLandSelect: {
    en: 'Taking you to character select...',
    yue: '帶緊你去揀角色…',
    zh: '正在带你去选择角色…',
    ja: 'キャラクター選択へ移動中…',
  },
  softLandStory: {
    en: 'Opening story select...',
    yue: '打開緊故事選擇…',
    zh: '正在打开故事选择…',
    ja: 'ストーリー選択を開いています…',
  },
  softLandChat: {
    en: 'Taking you to chat...',
    yue: '帶緊你去傾偈…',
    zh: '正在带你去聊天…',
    ja: 'チャットへ移動中…',
  },
  // Retired from the UI by the ADULT ONLY decision (r2026-11-08); kept with the
  // data field so an old record or imported card still resolves to a name.
  kidMode: { en: 'Kid mode', yue: '兒童模式', zh: '儿童模式', ja: 'キッズモード' },
  testVoice: { en: 'Test voice', yue: '試吓把聲', zh: '试试声音', ja: '声テスト' },
  voiceVolume: { en: 'Dialogue volume', yue: '對白音量', zh: '对白音量', ja: 'セリフ音量' },
  // t-bgmrestore: honest one-line names. "Background music" now moves the music
  // beds AND the ambient scene bed, while "Sound effects" is only the short
  // taps/actions — the old pair (both reading as generic "sound") was why the
  // owner's slider felt dead. Default levels are untouched (both 80).
  sfxVolume: { en: 'Sound effects (taps & actions)', yue: '音效（按鈕同動作）', zh: '音效（按钮和动作）', ja: '効果音（タップ・動作）' },
  bgmVolume: { en: 'Background music & scene sound', yue: '背景音樂同場景聲', zh: '背景音乐和场景声音', ja: 'BGM と場面の環境音' },
  // Owner's own words: "allow user mute the background sound". This switch
  // kills music + ambience only; her spoken voice is untouched.
  backgroundSound: { en: 'Background sound', yue: '背景聲', zh: '背景音', ja: 'BGM・環境音' },
  backgroundSoundHint: {
    en: 'Mute ambient scene sound and automatic background music. Songs and music you tap still play; her voice keeps playing.',
    yue: '靜音環境聲同自動背景音樂。你撳嘅歌同音樂照樣播；佢把聲照樣出。',
    zh: '静音环境音与自动背景音乐。你点的歌和音乐照常播放；她的声音照常播放。',
    ja: '環境音と自動BGMをミュート。タップした曲や音楽はそのまま再生され、彼女の声も聞こえます。',
  },
  uiSounds: { en: 'Button sounds', yue: '按鈕聲', zh: '按键音', ja: 'ボタン音' },
  uiSoundsHint: {
    en: 'A short tick when you press a button. Off by default.',
    yue: '每次撳掣一聲。預設關閉。',
    zh: '每次按键一声。默认关闭。',
    ja: 'ボタンを押すたびに短い音。既定はオフ。',
  },
  testVoiceBtn: { en: '▶ Play', yue: '▶ 播一次', zh: '▶ 播放', ja: '▶ 再生' },
  voiceBlockedHint: {
    en: "No sound was heard — check the phone's silent switch and volume, then press Play again. If it's still silent, turn Voice replies off and on once.",
    yue: '聽唔到聲——檢查電話嘅靜音掣同音量，再撳一次播放。仲係唔得嘅話，將「語音回覆」關掉再開一次。',
    zh: '没有听到声音——请检查手机的静音开关和音量，然后再按一次播放。如果还是无声，把「语音回复」关掉再打开一次。',
    ja: '声が聞こえません——本体のミュートスイッチと音量を確認してから、もう一度再生を押してください。それでもだめなら「音声返答」を一度オフにしてオンに戻してください。',
  },
  // ChatGPT-style emotional TTS tier (r2026-10-05.112)
  openaiVoice: {
    en: 'ChatGPT voice (OpenAI)', yue: 'ChatGPT 聲（OpenAI）', zh: 'ChatGPT 声音（OpenAI）', ja: 'ChatGPT音声（OpenAI）',
  },
  openaiVoiceHint: {
    en: 'Emotional, human-sounding voice — the same engine family as ChatGPT. Needs your OpenAI API key plus a proxy URL; without a proxy the browser blocks the call and the free voices are used instead.',
    yue: '有感情、似真人嘅聲——同 ChatGPT 同一引擎家族。要用你嘅 OpenAI API key 加 proxy 網址；冇 proxy 嘅話瀏覽器會擋，會用返免費聲。',
    zh: '有感情、像真人的声音——与 ChatGPT 同一引擎家族。需要你的 OpenAI API 密钥加代理网址；没有代理时浏览器会拦截，自动改用免费声音。',
    ja: '感情的で人間らしい音声——ChatGPTと同じエンジン系。OpenAI APIキーとプロキシURLが必要。プロキシがないとブラウザがブロックし、無料音声に切り替わります。',
  },
  openaiKeyPlaceholder: {
    en: 'sk-… OpenAI API key — saved only on this device',
    yue: 'sk-… OpenAI API 密鑰——只喺呢部機保存',
    zh: 'sk-… OpenAI API 密钥——仅保存在本设备',
    ja: 'sk-… OpenAI APIキー——この端末のみ保存',
  },
  openaiEndpointPlaceholder: {
    en: 'proxy URL (blank = api.openai.com, blocked by the browser)',
    yue: 'proxy 網址（留空＝api.openai.com，瀏覽器會擋）',
    zh: '代理网址（留空＝api.openai.com，会被浏览器拦截）',
    ja: 'プロキシURL（空＝api.openai.com、ブラウザにブロックされます）',
  },
  openaiCostHint: {
    en: 'Uses gpt-4o-mini-tts ≈ US$0.015/min — a month of daily chats ≈ US$1.',
    yue: '用 gpt-4o-mini-tts ≈ US$0.015/分鐘——每日傾偈一個月 ≈ US$1。',
    zh: '使用 gpt-4o-mini-tts ≈ US$0.015/分钟——每天聊天一个月 ≈ US$1。',
    ja: 'gpt-4o-mini-tts使用 ≈ 0.015米ドル/分——毎日話すと1か月 ≈ 1米ドル。',
  },
  // HTTP TTS proxy for wss-blocked networks (r2026-10-06.131)
  ttsProxy: {
    en: 'Neural voice proxy (optional)', yue: '神經語音 proxy（可選）', zh: '神经语音代理（可选）', ja: 'ニューラル音声プロキシ（任意）',
  },
  ttsProxyPlaceholder: {
    en: 'https://your-worker.workers.dev/ — blank = direct connection',
    yue: 'https://your-worker.workers.dev/ — 留空＝直接連線',
    zh: 'https://your-worker.workers.dev/ — 留空＝直接连接',
    ja: 'https://your-worker.workers.dev/ — 空欄＝直接接続',
  },
  ttsProxyHint: {
    en: 'On by default: the free amoji-voice Cloudflare Worker carries the voice over https when your network blocks the live socket. Clear it to force a direct connection. Code: server/amoji-proxy in the GitHub repo.',
    yue: '預設已經開咗：免費嘅 amoji-voice Cloudflare Worker 用 https 傳送把聲，等電話網絡擋唔到。撳「清除」就會強制直接用 socket。代碼喺 GitHub repo 嘅 server/amoji-proxy。',
    zh: '默认已开启：免费的 amoji-voice Cloudflare Worker 用 https 传输语音，手机网络就挡不住了。点「清除」可强制直接连接。代码在 GitHub 仓库的 server/amoji-proxy。',
    ja: '既定でオン：無料の amoji-voice Cloudflare Worker が音声を https で運ぶので、モバイル回線のブロックを回避できます。「クリア」で直接接続に戻せます。コードは GitHub リポジトリの server/amoji-proxy にあります。',
  },
  ttsProxySave: {
    en: 'Save', yue: '儲存', zh: '保存', ja: '保存',
  },
  ttsProxyClear: {
    en: 'Clear', yue: '清除', zh: '清除', ja: 'クリア',
  },
  fallbackWebgl: {
    en: 'WebGL is unavailable in this browser — showing the calm view. Chat still works.',
    yue: '你嘅瀏覽器用唔到 WebGL — 暫時顯示平靜畫面，傾偈照樣得。',
    zh: '这个浏览器无法使用 WebGL — 先显示平静画面，聊天仍可正常使用。',
    ja: 'このブラウザは WebGL が使えません — 落ち着いた表示にしています。チャットは使えます。',
  },
  fallbackAsset: {
    en: 'The 3D model could not load — showing a placeholder. Chat still works.',
    yue: '3D 模型載入唔到 — 暫時顯示佔位圖，傾偈照樣得。',
    zh: '3D 模型无法加载 — 先显示占位图，聊天仍可正常使用。',
    ja: '3D モデルを読み込めません — 代わりにプレースホルダーを表示しています。チャットは使えます。',
  },
  // iPhone Chrome is WKWebView: no SpeechRecognition, so the mic button must
  // not look like a working control. Safari on the same phone can do voice.
  micVoiceUnavailable: {
    en: 'Voice input is not available in this browser — typing below works the same.',
    yue: '呢個瀏覽器用唔到語音輸入——喺下面打字一樣得。',
    zh: '此浏览器无法使用语音输入——在下方打字一样可以。',
    ja: 'このブラウザは音声入力に対応していません——下の入力は同じように使えます。',
  },
  // iPhone Safari can refuse a line that starts outside a gesture (after the
  // tab was backgrounded, a call, or a media-session reset). J-102: that no
  // longer gets a banner — the refusal arms the tap-to-replay chip, whose copy
  // is `replayHint` — so the three speaker-gate strings were removed rather
  // than left unreachable.
  // Worldwide location: weather and light news follow the city she should use.
  settingsLocation: {
    en: 'Your city', yue: '你嘅城市', zh: '你的城市', ja: 'あなたの街',
  },
  locationHint: {
    en: 'Weather and light news use this city. Leave it empty to let her use your device location or network.',
    yue: '天氣同輕鬆新聞會用呢個城市。留空就會用你部機嘅位置或者網絡估計。',
    zh: '天气和轻松新闻会用这个城市。留空则使用你的设备定位或网络估计。',
    ja: '天気と軽いニュースはこの街を使うよ。空欄なら端末の位置情報かネットワーク推定を使うよ。',
  },
  locationDeniedHint: {
    en: 'You blocked location for this tab — save a city below, or allow location in the browser, then ask about weather again.',
    yue: '你拒絕咗呢個分頁嘅定位——喺下面儲存城市，或者喺瀏覽器重新批准定位，再問天氣。',
    zh: '你拒绝了此标签页的定位——请在下方保存城市，或在浏览器里重新允许定位，然后再问天气。',
    ja: 'このタブで位置情報を拒否したよ——下で都市を保存するか、ブラウザで許可してからもう一度天気を聞いて。',
  },
  locationCityPlaceholder: {
    en: 'City or city, country — e.g. Lisbon',
    yue: '城市或者「城市, 國家」——例如 里斯本',
    zh: '城市或「城市, 国家」——例如 里斯本',
    ja: '都市、または「都市, 国」— 例: リスボン',
  },
  locationSave: { en: 'Save', yue: '儲存', zh: '保存', ja: '保存' },
  locationClear: { en: 'Use my device', yue: '用我部機', zh: '用我的设备', ja: '端末の位置を使う' },
  locationSaved: {
    en: 'Saved — she will use {city} from now on.',
    yue: '記住咗——之後佢會用{city}。',
    zh: '已保存——之后她会用{city}。',
    ja: '保存したよ——これからは{city}を使うね。',
  },
  locationNotFound: {
    en: "I couldn't find that city — try adding the country.",
    yue: '搵唔到嗰個城市——試下加埋國家名。',
    zh: '找不到那个城市——试试加上国家名。',
    ja: 'その街が見つからなかった——国名も入れてみて。',
  },
  locationDetected: {
    en: 'Currently using your device or network location.',
    yue: '而家用緊你部機或者網絡嘅位置。',
    zh: '当前使用你的设备或网络位置。',
    ja: 'いまは端末かネットワークの位置を使ってるよ。',
  },
  locationNone: {
    en: 'No city yet — she will ask before talking about weather or local news.',
    yue: '仲未有城市——佢會喺講天氣或者本地新聞之前問你。',
    zh: '还没有城市——她在说天气或本地新闻之前会先问你。',
    ja: 'まだ街がないよ——天気や地元ニュースの前に聞くね。',
  },
  locationUseDevice: {
    en: 'Switch back to my device location',
    yue: '轉返用我部機嘅位置',
    zh: '恢复使用我的设备定位',
    ja: '端末の位置に戻す',
  },
  // OPTIONAL sharper brain (BYOK). Copy rule for this block: never imply the
  // app is incomplete without a key — it works fully on the free lane.
  brainAdvanced: {
    en: 'Advanced',
    yue: '進階',
    zh: '高级',
    ja: '詳細設定',
  },
  brainAdvancedHint: {
    en: 'For a sharper brain. Totally optional — she already works.',
    yue: '想要更醒嘅腦袋先用。完全自選——佢本身已經行得。',
    zh: '想让她更聪明时再用。完全可选——她本来就能聊天。',
    ja: 'もっと賢くしたい人向け。完全に任意——このままでも話せるよ。',
  },
  brainOptional: {
    en: 'Optional',
    yue: '自選',
    zh: '可选',
    ja: '任意',
  },
  brainWorksWithout: {
    en: 'This app already works without a key — a key only makes her sharper.',
    yue: '呢個 App 本身唔使鎖匙都行得——有鎖匙只係會醒啲。',
    zh: '这个应用本身不用密钥也能用——有密钥只是让她更聪明。',
    ja: 'このアプリはキーなしでも動くよ——キーがあるともっと賢くなるだけ。',
  },
  brainHide: {
    en: 'Hide key settings',
    yue: '收埋鎖匙設定',
    zh: '收起密钥设置',
    ja: 'キー設定を閉じる',
  },
  brainProvider: {
    en: 'Provider',
    yue: '供應商',
    zh: '服务商',
    ja: 'プロバイダー',
  },
  brainAuto: {
    en: 'Automatic (best available)',
    yue: '自動（用最好嘅）',
    zh: '自动（用最好的）',
    ja: '自動（いちばん良いもの）',
  },
  brainKeyLabel: {
    en: 'API key',
    yue: 'API 鎖匙',
    zh: 'API 密钥',
    ja: 'APIキー',
  },
  brainKeyPlaceholder: {
    en: 'Paste a key — saved only on this device',
    yue: '貼上鎖匙——只存喺呢部機',
    zh: '粘贴密钥——只保存在这台设备',
    ja: 'キーを貼り付け——この端末だけに保存',
  },
  brainKeyStored: {
    en: 'A key is saved on this device.',
    yue: '呢部機已經存咗一條鎖匙。',
    zh: '这台设备已保存一个密钥。',
    ja: 'この端末にキーが保存されてるよ。',
  },
  brainGetKey: {
    en: 'Get a key',
    yue: '攞鎖匙',
    zh: '获取密钥',
    ja: 'キーを取得',
  },
  brainTest: {
    en: 'Test',
    yue: '試下',
    zh: '测试',
    ja: 'テスト',
  },
  brainTesting: {
    en: 'Testing…',
    yue: '試緊…',
    zh: '测试中…',
    ja: 'テスト中…',
  },
  brainTestOk: {
    en: '{provider} works — she will use it from now on.',
    yue: '{provider} 行得——佢而家開始會用佢。',
    zh: '{provider} 可用——她现在会改用这个。',
    ja: '{provider} は使えるよ——これからこれを使うね。',
  },
  brainTestNokey: {
    en: 'Paste a key first.',
    yue: '先貼條鎖匙落去。',
    zh: '请先粘贴密钥。',
    ja: '先にキーを貼り付けてね。',
  },
  brainTestAuth: {
    en: 'The key was rejected. Check you copied all of it.',
    yue: '鎖匙唔收貨。睇下有冇抄齊。',
    zh: '密钥被拒绝。检查是否复制完整。',
    ja: 'キーが受け付けられなかった。全部コピーできたか確認してね。',
  },
  brainTestBlocked: {
    en: 'This provider is blocked from Hong Kong — no key can fix that.',
    yue: '呢個供應商喺香港連唔到——幾多鎖匙都冇用。',
    zh: '这个服务商在香港被封锁，换什么密钥都没用。',
    ja: 'このプロバイダーは香港から使えないよ——キーでは解決しない。',
  },
  brainTestModel: {
    en: 'The key works but the model id is retired here.',
    yue: '鎖匙得，但呢個型號已經冇得用。',
    zh: '密钥可用，但这个模型已下线。',
    ja: 'キーは大丈夫だけど、このモデルはもう使えない。',
  },
  brainTestCredit: {
    en: 'The key works but has no credit or quota left.',
    yue: '鎖匙得，但額度用晒喇。',
    zh: '密钥可用，但额度已用完。',
    ja: 'キーは大丈夫だけど、残高か回数が足りない。',
  },
  brainTestOffline: {
    en: 'Could not reach the provider — try again later.',
    yue: '連唔到個供應商——遲啲再試。',
    zh: '连不上服务商——稍后再试。',
    ja: 'プロバイダーに届かなかった——あとで試してね。',
  },
  brainTestTimeout: {
    en: 'The test timed out — try again.',
    yue: '測試超時——再試多次。',
    zh: '测试超时——请重试。',
    ja: 'テストが時間切れ——もう一度試してね。',
  },
  brainPrivacy: {
    en: 'The key stays in this browser and is sent only to that provider.',
    yue: '鎖匙只留喺呢個瀏覽器，只會送去嗰個供應商。',
    zh: '密钥只留在这个浏览器，只会发送给该服务商。',
    ja: 'キーはこのブラウザだけに残り、そのプロバイダーにだけ送られるよ。',
  },
  brainClearKey: {
    en: 'Remove key',
    yue: '刪除鎖匙',
    zh: '删除密钥',
    ja: 'キーを削除',
  },
  // ---- 18+ entry gate (r2026-11-08) ---------------------------------------
  // Mon's decision: Amoji is ADULT ONLY. The first screen says so plainly and
  // takes an explicit acknowledgement, because the age-rating question becomes
  // live the moment the app is submitted to a store — and because a companion
  // product that lets a child in is the wrong product.
  //
  // The audio half of the gate exists for one measured reason: the iPhone
  // hardware silent switch mutes speechSynthesis completely and NO page can
  // detect it. A user who hears nothing assumes the app is broken. So the copy
  // names that switch directly rather than saying "check your sound".
  gateStep: {
    en: 'Step {n} of {total}',
    yue: '第 {n} 步，共 {total} 步',
    zh: '第 {n} 步，共 {total} 步',
    ja: '{total} 中 {n} 番目',
  },
  gate18Title: {
    en: 'Amoji is for adults (18+)',
    yue: 'Amoji 只限成人（18+）',
    zh: 'Amoji 仅限成人（18+）',
    ja: 'Amoji は成人向けです（18+）',
  },
  gate18Body: {
    en: 'Amoji is a companion app made for grown-ups. Conversations can be intimate, and nothing here is designed, moderated, or filtered for children. If you are under 18, please close this app.',
    yue: 'Amoji 係為成年人而做嘅陪伴 App。對話可以好親密，呢度嘅內容亦冇為小朋友設計、審核或者過濾。如果你未夠 18 歲，請離開呢個 App。',
    zh: 'Amoji 是为成年人打造的陪伴应用。对话可以很亲密，这里的内容也没有为儿童设计、审核或过滤。如果你未满 18 岁，请关闭本应用。',
    ja: 'Amoji は大人のためのコンパニオンアプリです。会話は親密になることがあり、子ども向けの設計・監視・フィルタは行っていません。18歳未満の方はこのアプリを閉じてください。',
  },
  gate18Ack: {
    en: 'I am 18 or older',
    yue: '我已經滿 18 歲',
    zh: '我已满 18 岁',
    ja: '私は18歳以上です',
  },
  gate18Cta: {
    en: 'Continue',
    yue: '繼續',
    zh: '继续',
    ja: '次へ',
  },
  gateAudioTitle: {
    en: 'Amoji speaks out loud',
    yue: 'Amoji 會出聲講嘢',
    zh: 'Amoji 会出声说话',
    ja: 'Amoji は声に出して話します',
  },
  gateAudioBody: {
    en: 'She talks, laughs and reacts with sound — that is the whole point of her. If your phone is muted you will see her move but hear nothing, and the app cannot tell the difference.',
    yue: '佢會講嘢、會笑、會有反應聲——呢個就係佢。電話一靜音，你只會見到佢郁但聽唔到聲，而 App 分唔出。',
    zh: '她会说话、会笑、会发出反应声——这就是她。手机一静音，你只会看到她动却听不到声音，而应用分辨不出来。',
    ja: '彼女は話し、笑い、音で反応します。それが彼女そのものです。端末が消音だと、動いているのに何も聞こえず、アプリ側では区別できません。',
  },
  // The single most important line on this screen: the silent switch is the
  // #1 cause of "the app is broken" reports, and it is undetectable.
  gateAudioIosHint: {
    en: 'On iPhone, flip the hardware silent switch — the small switch above the volume buttons — OFF. It mutes all browser speech, and no page can detect it.',
    yue: '用 iPhone 嘅話，請將音量鍵上面嗰粒硬件靜音掣撥返去「響」嘅一邊。佢會靜音所有網頁語音，而且任何網頁都偵測唔到。',
    zh: '如果使用 iPhone，请把音量键上方的硬件静音开关拨回响铃一侧。它会让所有网页语音静音，而且任何网页都检测不到。',
    ja: 'iPhone の場合、音量ボタンの上にある本体のサイレントスイッチを「リング」側に戻してください。ブラウザの音声はすべて消音され、ページ側からは検知できません。',
  },
  gateAudioTest: {
    en: 'Test my sound',
    yue: '試吓我嘅聲音',
    zh: '测试我的声音',
    ja: '音をテストする',
  },
  gateAudioPlaying: {
    en: 'Playing…',
    yue: '播緊…',
    zh: '正在播放…',
    ja: '再生中…',
  },
  gateAudioQuestion: {
    en: 'Did you hear her just now?',
    yue: '你啱啱聽唔聽到佢把聲？',
    zh: '你刚刚听到她说话了吗？',
    ja: '今、彼女の声が聞こえましたか？',
  },
  gateAudioYes: {
    en: 'Yes, I heard her',
    yue: '聽到',
    zh: '听到了',
    ja: '聞こえた',
  },
  gateAudioNo: {
    en: 'No, I heard nothing',
    yue: '聽唔到',
    zh: '没听到',
    ja: '聞こえない',
  },
  gateHelpTitle: {
    en: 'Four things that can silence her',
    yue: '四個會令佢冇聲嘅原因',
    zh: '四个让她没声音的原因',
    ja: '音が消える4つの原因',
  },
  gateHelpSwitch: {
    en: 'Silent switch — on iPhone, the small switch above the volume buttons must be OFF (no orange showing).',
    yue: '靜音掣——iPhone 上音量鍵上面嗰粒掣要撥去唔見橙色嘅一邊。',
    zh: '静音开关——iPhone 上音量键上方的小开关要拨到不显示橙色的一侧。',
    ja: 'サイレントスイッチ——iPhone の音量ボタンの上にある小さなスイッチを、オレンジが見えない側にしてください。',
  },
  gateHelpVolume: {
    en: 'Volume — press the side buttons up while a sound is playing. Media volume is separate from the ringtone.',
    yue: '音量——播緊聲嘅時候用側邊鍵較大聲。媒體音量同鈴聲係分開嘅。',
    zh: '音量——在播放声音时用侧边键调高。媒体音量和铃声音量是分开的。',
    ja: '音量——音が鳴っている間に側面のボタンで上げてください。メディア音量は着信音とは別です。',
  },
  gateHelpBluetooth: {
    en: 'Bluetooth — if earbuds or a speaker are still connected, the sound is playing to them, not to this phone.',
    yue: '藍牙——如果耳機或者喇叭仲駁住，聲會播去嗰邊，唔會由部電話出。',
    zh: '蓝牙——如果耳机或音箱还连着，声音会播到那边，而不是这台手机。',
    ja: 'Bluetooth——イヤホンやスピーカーがつながったままだと、音はそちらに流れ、この端末からは出ません。',
  },
  gateHelpTabMuted: {
    en: 'Muted tab — a tab can be muted on its own. Right-click this tab, or look for the speaker icon on it.',
    yue: '分頁靜音——單獨一頁都可以被靜音。右撳呢個分頁，或者睇下分頁上面有冇喇叭圖示。',
    zh: '标签页静音——单个标签页也可以被静音。右键点击此标签页，或查看标签页上是否有喇叭图标。',
    ja: 'タブのミュート——タブ単体がミュートされていることがあります。このタブを右クリックするか、タブのスピーカーアイコンを確認してください。',
  },
  gateHelpRetry: {
    en: 'Test again',
    yue: '再試一次',
    zh: '再试一次',
    ja: 'もう一度テスト',
  },
  gateHelpContinue: {
    en: 'Continue anyway',
    yue: '照樣繼續',
    zh: '仍然继续',
    ja: 'このまま続ける',
  },
  gateHelpNote: {
    en: 'The app cannot hear your speaker, so only you can answer that question. If you continue without sound, her voice is still switched on — you can test it again any time in Settings.',
    yue: 'App 聽唔到你個喇叭，所以呢條問題只可以由你答。就算你冇聲都繼續，佢把聲仍然開住——你隨時可以喺設定再試。',
    zh: '应用听不到你的扬声器，所以这个问题只有你能回答。即使没有声音也继续，她的声音仍然是开着的——你随时可以在设置里再测试。',
    ja: 'アプリはスピーカーの音を聞けません。だからこの質問に答えられるのはあなただけです。音が出ないまま進んでも彼女の声は有効なままで、設定からいつでも試せます。',
  },
  gateMicTitle: {
    en: 'Microphone (optional)',
    yue: '咪高峰（可選）',
    zh: '麦克风（可选）',
    ja: 'マイク（任意）',
  },
  gateMicBody: {
    en: 'You can talk to her instead of typing. Asking now, while you are already tapping, matters on iPhone: once the microphone is denied, it stays denied for the whole page until you reload.',
    yue: '你可以用講嘅方式同佢傾，唔一定要打字。而家一次過問，係因為 iPhone 一旦拒絕咗咪高峰，成個頁面都要重新載入先用得返。',
    zh: '你可以直接用说的方式和她聊，不必打字。现在一并询问，是因为在 iPhone 上麦克风一旦被拒绝，整个页面都要重新加载才能恢复。',
    ja: '入力の代わりに話しかけられます。いま聞いておくのは、iPhone ではマイクを一度拒否すると、再読み込みするまでページ全体で使えなくなるからです。',
  },
  gateMicAllow: {
    en: 'Turn on microphone',
    yue: '開咪高峰',
    zh: '开启麦克风',
    ja: 'マイクをオンにする',
  },
  gateMicSkip: {
    en: 'Not now',
    yue: '遲啲先',
    zh: '以后再说',
    ja: 'あとで',
  },
  gateMicGranted: {
    en: 'Microphone is ready.',
    yue: '咪高峰準備好。',
    zh: '麦克风已就绪。',
    ja: 'マイクの準備ができました。',
  },
  gateMicDenied: {
    en: 'The browser is holding an old “no” for the microphone, and the app cannot override it. Typing still works — the steps below re-open it.',
    yue: '瀏覽器記住咗舊嘅「唔允許」，App 冇權蓋過佢。打字一樣得——下面嘅步驟可以開返。',
    zh: '浏览器记住了旧的「不允许」，应用无法覆盖它。打字仍然可用——下面的步骤可以重新打开。',
    ja: 'ブラウザが古い「許可しない」を覚えており、アプリ側では解除できません。入力は使えます——下の手順で開き直せます。',
  },
  gateMicUnsupported: {
    en: 'This browser cannot take speech input — on iPhone use Safari, which can. Typing works the same.',
    yue: '呢個瀏覽器收唔到語音輸入——iPhone 就用 Safari，Safari 得。打字一樣得。',
    zh: '这个浏览器不支持语音输入——在 iPhone 上请用 Safari，它可以。打字一样可以。',
    ja: 'このブラウザは音声入力に対応していません——iPhone は Safari なら使えます。入力は同じように使えます。',
  },
  // Gate microphone item (2026-12-05). The owner asked for an explicit
  // "turn on the mic and all voice before entering chat" step, with an honest
  // live state. Only `blocked` shows a Settings path; busy and no-device say
  // plainly that they are not blocks.
  gateMicGateBody: {
    en: 'Tap “Turn on microphone” — the browser will ask you once. If you skip it, typing works the same.',
    yue: '撳「開咪高峰」——瀏覽器會問你一次。唔開都得，打字一樣得。',
    zh: '点「开启麦克风」——浏览器会询问你一次。跳过也可以，打字一样可以。',
    ja: '「マイクをオンにする」を押すと、ブラウザが一度だけ確認します。スキップしても入力は使えます。',
  },
  gateMicStateIdle: {
    en: 'Not asked yet.',
    yue: '仲未問過。',
    zh: '还没询问。',
    ja: 'まだ確認していません。',
  },
  gateMicStateAsking: {
    en: 'Asking the browser now…',
    yue: '而家問緊瀏覽器…',
    zh: '正在向浏览器请求…',
    ja: 'ブラウザに確認しています…',
  },
  gateMicStateBusy: {
    en: 'The microphone is busy — another app or tab is using it. Close that, then tap again.',
    yue: '個咪俾其他程式用緊——關咗佢，再撳一次。',
    zh: '麦克风正被占用——先关掉另一个应用或标签页，再点一次。',
    ja: 'マイクが使用中です。他のアプリやタブを閉じてから、もう一度押してください。',
  },
  gateMicStateNoDevice: {
    en: 'No microphone found on this device. Keep typing, or connect one and tap again.',
    yue: '呢部機搵唔到咪高峰。你可以照打字，或者插返個咪再撳一次。',
    zh: '这台设备没有找到麦克风。你可以继续打字，或接上麦克风再点一次。',
    ja: 'この端末にマイクが見つかりません。入力は続けられます。マイクを接続してからもう一度押してください。',
  },
  gateMicStateError: {
    en: 'The microphone did not start. Tap again — this is retryable.',
    yue: '個咪開唔到。再撳一次就得——可以再試。',
    zh: '麦克风没有启动。再点一次就好——可以重试。',
    ja: 'マイクが起動しませんでした。もう一度押してください。やり直せます。',
  },
  gateMicAsking: {
    en: 'Asking…',
    yue: '問緊…',
    zh: '询问中…',
    ja: '確認中…',
  },
  gateMicReask: {
    en: 'Ask again',
    yue: '再問一次',
    zh: '再询问一次',
    ja: 'もう一度確認',
  },
  gateMicAllowAria: {
    en: 'Ask the browser to turn on the microphone',
    yue: '叫瀏覽器開咪高峰',
    zh: '请浏览器开启麦克风',
    ja: 'ブラウザにマイクの使用を確認する',
  },
  gateMicReaskAria: {
    en: 'Ask the browser for the microphone again',
    yue: '再叫瀏覽器開一次咪高峰',
    zh: '再次请浏览器开启麦克风',
    ja: 'ブラウザにもう一度マイクを確認する',
  },
  gateMicFixTitle: {
    en: 'The browser is blocking the microphone — the app cannot override it',
    yue: '瀏覽器封鎖咗個咪高峰——App 冇權蓋過佢',
    zh: '浏览器阻止了麦克风——应用无法覆盖它',
    ja: 'ブラウザがマイクをブロックしています——アプリ側では解除できません',
  },
  gateMicFixChrome: {
    en: 'On Chrome (computer), step 1: click the mic or padlock icon at the left of the address bar, set Microphone to Allow, then reload this page.',
    yue: '電腦 Chrome 第 1 步：撳網址欄左邊個咪或者鎖頭圖示，將「咪高峰」設做「允許」，然後重新載入呢一頁。',
    zh: '电脑 Chrome 第 1 步：点地址栏左边的麦克风或锁形图标，把「麦克风」设为「允许」，然后重新加载此页面。',
    ja: 'パソコンの Chrome 手順 1：アドレスバー左のマイク／鍵アイコンを押し、「マイク」を「許可」にしてから、このページを再読み込みします。',
  },
  gateMicFixChromeGlobal: {
    en: 'Step 2 — no Allow option? Open chrome://settings/content/microphone, turn on “Sites can ask to use your microphone”, and remove this site from “Not allowed”.',
    yue: '第 2 步——冇「允許」揀？開 chrome://settings/content/microphone，開返「網站可以要求使用你嘅咪高峰」，再將呢個網站喺「不允許」度移走。',
    zh: '第 2 步——没有「允许」选项？打开 chrome://settings/content/microphone，开启「网站可以请求使用你的麦克风」，并把此网站从「不允许」中移除。',
    ja: '手順 2——「許可」がない場合：chrome://settings/content/microphone を開き、「サイトにマイクの使用を許可する」をオンにして、このサイトを「ブロック」から外します。',
  },
  gateMicFixWindows: {
    en: 'Step 3 — on Windows: Settings › Privacy & security › Microphone → turn on Microphone access and “Let desktop apps access your microphone”.',
    yue: '第 3 步——Windows：設定 › 私隱與安全性 › 咪高峰 → 開「咪高峰存取」同「讓桌面應用程式存取你嘅咪高峰」。',
    zh: '第 3 步——Windows：设置 › 隐私和安全性 › 麦克风 → 开启「麦克风访问」和「允许桌面应用访问你的麦克风」。',
    ja: '手順 3——Windows：設定 › プライバシーとセキュリティ › マイク → 「マイクへのアクセス」と「デスクトップアプリにマイクへのアクセスを許可する」をオンにします。',
  },
  gateMicFixIphone: {
    en: 'On iPhone Safari: tap the “aA” at the left of the address bar → Website Settings → Microphone → Allow, then reload.',
    yue: 'iPhone Safari：撳網址欄左邊個「aA」→「網站設定」→「咪高峰」→「允許」，然後重新載入。',
    zh: 'iPhone Safari：点地址栏左边的「aA」→「网站设置」→「麦克风」→「允许」，然后重新加载。',
    ja: 'iPhone の Safari：アドレスバー左の「aA」→「Webサイト設定」→「マイク」→「許可」にして、再読み込みします。',
  },
  gateMicFixNote: {
    en: 'These are the only places that can lift a browser block — the app has no way to grant itself the microphone. Nothing else needs changing.',
    yue: '只有呢幾個地方可以解開瀏覽器嘅封鎖——App 冇辦法自己批准用咪。其他嘢唔使改。',
    zh: '只有这几个地方能解除浏览器的封锁——应用无法自己授予麦克风权限。其他都不用改。',
    ja: 'ブラウザのブロックを解除できるのはこれらの設定だけです。アプリ側でマイクを許可することはできません。ほかの設定を変える必要はありません。',
  },
  gateMicBusyHint: {
    en: 'Nothing is blocked — the mic is just in use. Close the other app, then tap again.',
    yue: '唔係封鎖——只係個咪用緊。關咗另一個程式，再撳一次。',
    zh: '不是被封鎖——只是麦克风正被占用。关掉另一个应用，再点一次。',
    ja: 'ブロックではありません。マイクが使用中なだけです。他のアプリを閉じて、もう一度押してください。',
  },
  gateMicNoDeviceHint: {
    en: 'This device is not reporting a microphone. You can keep typing.',
    yue: '呢部機報唔到有咪高峰。你可以照打字。',
    zh: '这台设备没有报告麦克风。你可以继续打字。',
    ja: 'この端末はマイクを認識していません。入力は続けられます。',
  },
  gateMicErrorHint: {
    en: 'That was a temporary failure, not a block. Tap again.',
    yue: '今次係一時失誤，唔係封鎖。再撳一次。',
    zh: '这只是暂时失败，不是被封鎖。再点一次。',
    ja: '一時的な失敗で、ブロックではありません。もう一度押してください。',
  },
  // The mic self-test: a granted permission is NOT proof that speech works.
  gateSpeechIdle: {
    en: 'Tap “Turn on microphone” and this will check whether speech input really works here.',
    yue: '撳「開咪高峰」，呢度會順便檢查語音輸入係咪真係用得。',
    zh: '点「开启麦克风」，这里会顺便检查语音输入是否真的可用。',
    ja: '「マイクをオンにする」を押すと、音声入力が本当に使えるかも確認します。',
  },
  gateSpeechChecking: {
    en: 'Checking speech input…',
    yue: '檢查緊語音輸入…',
    zh: '正在检查语音输入…',
    ja: '音声入力を確認しています…',
  },
  gateSpeechOk: {
    en: 'Microphone works — she can hear you.',
    yue: '咪高峰用得——佢聽到你講嘢。',
    zh: '麦克风可用——她听得到你说话。',
    ja: 'マイクは使えます——彼女に声が届きます。',
  },
  gateSpeechBlocked: {
    en: 'Microphone blocked by the browser — the app cannot override it. Follow the steps below, then test again.',
    yue: '咪高峰俾瀏覽器封鎖咗——App 冇權蓋過佢。照下面嘅步驟做，再試一次。',
    zh: '麦克风被浏览器阻止——应用无法覆盖它。请按下面的步骤操作，然后重新测试。',
    ja: 'マイクがブラウザにブロックされています——アプリ側では解除できません。下の手順を行ってから、もう一度テストしてください。',
  },
  gateSpeechServiceOff: {
    en: 'Speech recognition is turned off for this browser — this is not the site’s microphone permission. Allow this site’s mic, and if this is a managed computer, check that your organisation has not disabled speech recognition; or type instead.',
    yue: '呢個瀏覽器嘅語音識別關咗——呢個唔係網站嘅咪高峰權限。允許呢個網站用咪；如果係公司管理嘅電腦，就要檢查公司有冇停用語音識別；或者打字。',
    zh: '此浏览器的语音识别已关闭——这不是网站的麦克风权限。请允许此网站使用麦克风；如果这是公司管理的电脑，请检查公司是否禁用了语音识别；或者打字。',
    ja: 'このブラウザの音声認識がオフになっています——サイトのマイク権限とは別の設定です。このサイトのマイクを許可し、会社管理のパソコンなら会社が音声認識を無効にしていないか確認してください。入力でも構いません。',
  },
  gateSpeechUnsupported: {
    en: 'This browser cannot do speech input — on iPhone use Safari, or type instead.',
    yue: '呢個瀏覽器做唔到語音輸入——iPhone 就用 Safari，或者打字。',
    zh: '此浏览器无法进行语音输入——在 iPhone 上请用 Safari，或者打字。',
    ja: 'このブラウザは音声入力ができません——iPhone は Safari を使うか、入力してください。',
  },
  gateSpeechBusy: {
    en: 'The microphone is busy — another app or tab is using it. Close that, then test again.',
    yue: '咪高峰俾其他程式用緊——關咗佢，再試一次。',
    zh: '麦克风正被占用——先关掉另一个应用或标签页，再测试一次。',
    ja: 'マイクが使用中です——他のアプリやタブを閉じてから、もう一度テストしてください。',
  },
  gateSpeechNoDevice: {
    en: 'No microphone found — connect one, then test again. Typing still works.',
    yue: '搵唔到咪高峰——接返一個，再試一次。打字一樣得。',
    zh: '未找到麦克风——请连接一个，再测试一次。打字仍然可用。',
    ja: 'マイクが見つかりません——接続してから、もう一度テストしてください。入力は使えます。',
  },
  gateSpeechUnreachable: {
    en: 'Speech service unreachable — the microphone works, but the browser’s speech service did not answer. Try again, change network, or type; on iPhone, Safari usually works.',
    yue: '連唔到語音識別服務——個咪冇問題，但瀏覽器嘅語音服務冇回應。再試、換網絡，或者打字；iPhone 用 Safari 通常得。',
    zh: '无法连接语音识别服务——麦克风没有问题，但浏览器的语音服务没有响应。请重试、换网络，或者打字；iPhone 用 Safari 通常可用。',
    ja: '音声認識サービスに接続できません——マイクは正常ですが、ブラウザの音声サービスが応答しません。再試行するか、ネットワークを変える、または入力してください。iPhone の Safari は通常動作します。',
  },
  gateSpeechError: {
    en: 'Speech input did not start — that was a temporary failure. Tap “Turn on microphone” to try again, or type.',
    yue: '語音輸入開唔到——今次係一時失誤。撳「開咪高峰」再試，或者打字。',
    zh: '语音输入未能启动——这只是暂时失败。请点「开启麦克风」再试，或者打字。',
    ja: '音声入力が起動しませんでした——一時的な失敗です。「マイクをオンにする」でもう一度試すか、入力してください。',
  },
  // The three-item checklist at the door (2026-12-05).
  gateVoiceTitle: {
    en: 'Voice and sound',
    yue: '聲音',
    zh: '声音',
    ja: '声',
  },
  gateVoiceStateOn: {
    en: 'Voice is on and not muted — you will hear her.',
    yue: '聲音開住，冇靜音——你會聽到佢講嘢。',
    zh: '声音已开，没有静音——你会听到她说话。',
    ja: '声はオンでミュートされていません。彼女の声が聞こえます。',
  },
  gateVoiceStateOff: {
    en: 'Voice is still muted — turn it on so you can hear her.',
    yue: '聲音仲係靜音——開返佢，先會聽到佢。',
    zh: '声音仍是静音——开启后才能听到她。',
    ja: '声がまだミュートです。オンにすると彼女の声が聞こえます。',
  },
  gateVoiceOn: {
    en: 'Turn on voice',
    yue: '開返聲音',
    zh: '开启声音',
    ja: '声をオンにする',
  },
  gateVoiceOnAria: {
    en: 'Turn on her voice and unmute all sound',
    yue: '開返佢把聲，順便取消全部靜音',
    zh: '开启她的声音，并取消全部静音',
    ja: '彼女の声をオンにして、すべてのミュートを解除',
  },
  gateItemDone: {
    en: 'On',
    yue: '開好',
    zh: '已开',
    ja: 'オン',
  },
  gateItemNeedsYou: {
    en: 'Needs you',
    yue: '等你',
    zh: '待开启',
    ja: '要設定',
  },
  gateEnter: {
    en: 'Enter Amoji',
    yue: '入去 Amoji',
    zh: '进入 Amoji',
    ja: 'Amoji をはじめる',
  },
  gateLocationTitle: {
    en: 'Location (optional)',
    yue: '位置（可選）',
    zh: '位置（可选）',
    ja: '位置情報（任意）',
  },
  gateLocationBody: {
    en: 'Ask once here for local weather and nearby facts. We will not ask again when chat starts.',
    yue: '而家一次過問，之後天氣同附近資訊先準。入傾偈房唔會再彈一次。',
    zh: '在这里问一次，本地天气和附近资讯才准。进入聊天室不会再弹一次。',
    ja: 'ここで一度だけ許可すると、天気や近くの情報が正確になります。チャット開始時には再確認しません。',
  },
  gateLocationAllow: {
    en: 'Allow location',
    yue: '允許用位置',
    zh: '允许使用位置',
    ja: '位置情報を許可',
  },
  gateLocationReady: {
    en: 'Location request sent — you can continue even if you dismiss the browser prompt.',
    yue: '已送出位置請求——就算你關閉瀏覽器提示都可以繼續。',
    zh: '已发出位置请求——即使关闭浏览器提示也可以继续。',
    ja: '位置情報のリクエストを送りました——ブラウザの確認を閉じても進めます。',
  },
  gateLocationDenied: {
    en: 'Location stayed off — chat still works; weather may ask for a city later.',
    yue: '位置未開——傾偈一樣得；之後天氣可能會問你城市。',
    zh: '位置未开——聊天照常；之后天气可能会问你城市。',
    ja: '位置情報はオフのまま——チャットは使えます。天気は後で都市を聞くことがあります。',
  },
  gateLocationUnsupported: {
    en: 'This browser cannot share location — typing a city later still works.',
    yue: '呢個瀏覽器分享唔到位置——之後打城市一樣得。',
    zh: '这个浏览器无法分享位置——之后输入城市一样可以。',
    ja: 'このブラウザは位置情報に対応していません——後で都市名を入力できます。',
  },
  timeGeoAskBody: {
    en: 'To read your local time correctly, allow location detection once? You can skip — I will use your device time zone instead.',
    yue: '想準確讀你嘅本地時間，可以允許一次位置偵測嗎？唔想都得——我會改用你部機嘅時區。',
    zh: '想准确读取你的本地时间，可以允许一次位置检测吗？跳过也可以——我会改用你设备的时区。',
    ja: 'ローカル時刻を正しく読むために、位置情報の検出を一度許可しますか？スキップしても、端末のタイムゾーンでお答えします。',
  },
  timeGeoAllow: {
    en: 'Allow location',
    yue: '允許位置',
    zh: '允许位置',
    ja: '位置情報を許可',
  },
  timeGeoSkip: {
    en: 'Skip',
    yue: '跳過',
    zh: '跳过',
    ja: 'スキップ',
  },
  preChatGateTitle: { en: 'Turn on voice and microphone', yue: '開好聲同咪，先入去', zh: '先开好声音和麦克风', ja: '声とマイクをオンにしてから' },
  preChatGateLead: {
    en: 'Before you go into the chat room, switch on all voice and the microphone on this page. If you skip the microphone you can still type.',
    yue: '入傾偈房之前，喺呢一頁一次過開好所有聲同咪高峰。唔開咪都得，你一樣可以打字。',
    zh: '进入聊天室之前，请在这里一次开好所有声音和麦克风。不开启麦克风也可以，你一样可以打字。',
    ja: 'チャットルームに入る前に、ここで声とマイクをまとめてオンにしてください。マイクをスキップしても、入力はできます。',
  },
  preChatChecklistTitle: {
    en: 'Three things to switch on',
    yue: '入去之前，開好呢三樣',
    zh: '进入之前，先开好这三样',
    ja: '入る前に、この3つをオンに',
  },
  preChatChecklistNote: {
    en: 'Voice and the microphone are what make her feel alive. The microphone is optional — you can still type.',
    yue: '有聲同有咪，佢先似真嘅。咪高峰係可選嘅，你一樣可以打字。',
    zh: '有声音和麦克风，她才像真的。麦克风是可选的，你一样可以打字。',
    ja: '声とマイクがあると、彼女が生きているように感じます。マイクは任意で、入力だけでも大丈夫です。',
  },
  preChatEnterChat: { en: 'OK', yue: 'OK', zh: 'OK', ja: 'OK' },
  preChatUnmuteHint: {
    en: 'Master mute is still on — use “Unmute all” or play the test again.',
    yue: '全部靜音仲開住——撳「取消全部靜音」或者再試播聲。',
    zh: '全部静音仍开着——点「取消全部静音」或再试听。',
    ja: '全体ミュートがオンです。「すべて解除」か、もう一度テスト再生を。',
  },
  preChatHeardOk: {
    en: 'Sound check OK — you can continue, or allow the microphone next.',
    yue: '聲測試 OK——可以繼續，或者下一步允許咪高峰。',
    zh: '声音测试 OK——可以继续，或下一步允许麦克风。',
    ja: '音チェックOK——続けても、次にマイクを許可しても大丈夫です。',
  },
  // J-008 / J-092: the room honestly offers to switch sound on. The copy must
  // NOT name a cause the app never measured — 'off' only means "we could not
  // confirm sound at the door", and the browser-mute verdict was a false claim
  // the owner saw while his sound worked fine.
  chatSoundOffTitle: {
    en: 'Sound not confirmed yet',
    yue: '仲未確認到聲',
    zh: '还没有确认到声音',
    ja: '音はまだ確認できていません',
  },
  chatSoundOffBody: {
    en: "We couldn't confirm sound here. Tap to try her voice.",
    yue: '呢度仲未確認到有冇聲。撳一下試下佢把聲。',
    zh: '这里还没有确认到声音。点一下试试她的声音。',
    ja: 'ここではまだ音を確認できていません。タップして声を試してください。',
  },
  chatSoundOffFix: {
    en: 'Turn sound on',
    yue: '開返聲',
    zh: '打开声音',
    ja: '音をオンにする',
  },
  chatSoundOffDismiss: {
    en: 'Dismiss sound notice',
    yue: '收埋呢個提示',
    zh: '关闭声音提示',
    ja: '音の通知を閉じる',
  },
  settingsAdultOnly: {
    en: '18+ · adult only',
    yue: '18+ · 只限成人',
    zh: '18+ · 仅限成人',
    ja: '18+ · 成人のみ',
  },
  // ---- AI disclosure + safety layer (r2026-11-08.143) --------------------
  // One plain line, shown at the name step on first run. Says what Amoji is
  // without jargon: an AI, not a person.
  aiNotice: {
    en: 'Amoji is an AI companion, not a human. Her replies are generated by a language model.',
    yue: 'Amoji 係 AI 夥伴，唔係真人。佢講嘅說話由語言模型生成。',
    zh: 'Amoji 是 AI 伙伴，不是真人。她的话由语言模型生成。',
    ja: 'Amoji はAIの相棒で、人間ではありません。返事は言語モデルが生成しています。',
  },
  privacyTitle: {
    en: 'Privacy Policy',
    yue: '私隱政策',
    zh: '隐私政策',
    ja: 'プライバシーポリシー',
  },
  termsTitle: {
    en: 'Terms of Use',
    yue: '使用條款',
    zh: '使用条款',
    ja: '利用規約',
  },
  policyVersion: {
    en: 'Policy version',
    yue: '政策版本',
    zh: '政策版本',
    ja: 'ポリシー版',
  },
  // Shown in the gate so the crisis route is visible BEFORE someone accepts,
  // not only after they are already inside the app.
  safetyCrisisLine: {
    en: 'Amoji is not a crisis service. If you are thinking about hurting yourself, the helplines are listed here.',
    yue: 'Amoji 唔係危機支援服務。如果你有傷害自己嘅念頭，求助電話列喺呢度。',
    zh: 'Amoji 不是危机干预服务。如果你有伤害自己的念头，求助电话列在这里。',
    ja: 'Amoji は危機対応の窓口ではありません。自分を傷つけたい気持ちがあるなら、相談窓口はこちらにあります。',
  },
  safetyCrisisTitle: {
    en: 'Please do not go through this alone',
    yue: '唔好一個人撐住',
    zh: '不要一个人撑着',
    ja: 'ひとりで抱えないで',
  },
  safetyOpenPage: {
    en: 'See the helplines',
    yue: '睇求助電話',
    zh: '查看求助电话',
    ja: '相談窓口を見る',
  },
  // Consent / Agree scroll: point at /rules for the numbers — do not list
  // helplines on the first-run START page itself.
  safetyHelplinesRulesHint: {
    en: 'Local helpline numbers live on the Rules & terms page (bottom link on the title screen).',
    yue: '當地求助電話喺「條款同規則」頁（主頁底部連結）。',
    zh: '当地求助电话在「条款与规则」页（主页底部链接）。',
    ja: '地域の相談窓口番号は「規約とルール」ページ（タイトル画面の下部リンク）にあります。',
  },
  safetyTitle: {
    en: 'If you are in crisis',
    yue: '如果你正喺危機入面',
    zh: '如果你正处于危机',
    ja: 'つらい状態のとき',
  },
  safetyLead: {
    en: 'Amoji is an AI companion, not a crisis service, a therapist, or an emergency line. It cannot call for help, cannot reach you, and cannot keep you safe. If you are thinking about hurting yourself, please contact a real person now — the numbers below are staffed by trained volunteers.',
    yue: 'Amoji 係 AI 夥伴，唔係危機支援服務、唔係心理治療師、更加唔係緊急求助熱線。佢冇辦法幫你求救、冇辦法接觸到你、亦都保唔到你安全。如果你有傷害自己嘅念頭，請你即刻搵真人——下面嘅電話由受過訓練嘅義工接聽。',
    zh: 'Amoji 是 AI 伙伴，不是危机干预服务、不是心理治疗师，也不是紧急求助热线。它无法代你求救、无法接触到你，也保不住你的安全。如果你有伤害自己的念头，请马上联系真人——下面的电话由受过训练的义工接听。',
    ja: 'Amoji はAIの相棒で、危機対応の窓口でも、心理療法士でも、緊急通報先でもありません。助けを呼ぶことも、あなたに会いに行くことも、安全を守ることもできません。自分を傷つけたい気持ちがあるなら、いますぐ人に連絡してください。下の番号は訓練を受けた相談員が受けています。',
  },
  // First-run Agree / START — same disclaimer, but no "numbers below" (those live on /rules).
  safetyLeadAgree: {
    en: 'Amoji is an AI companion, not a crisis service, a therapist, or an emergency line. It cannot call for help, cannot reach you, and cannot keep you safe.',
    yue: 'Amoji 係 AI 夥伴，唔係危機支援服務、唔係心理治療師、更加唔係緊急求助熱線。佢冇辦法幫你求救、冇辦法接觸到你、亦都保唔到你安全。',
    zh: 'Amoji 是 AI 伙伴，不是危机干预服务、不是心理治疗师，也不是紧急求助热线。它无法代你求救、无法接触到你，也保不住你的安全。',
    ja: 'Amoji はAIの相棒で、危機対応の窓口でも、心理療法士でも、緊急通報先でもありません。助けを呼ぶことも、あなたに会いに行くことも、安全を守ることもできません。',
  },
  safetyHelplinesTitle: {
    en: 'Talk to someone now',
    yue: '即刻搵人傾',
    zh: '马上找人倾诉',
    ja: 'いますぐ話せる窓口',
  },
  safetyEmergencyTitle: {
    en: 'If someone is in immediate danger',
    yue: '如果有人而家即刻有危險',
    zh: '如果有人正面临立即危险',
    ja: '今すぐ危険な状態なら',
  },
  safetyStepsTitle: {
    en: 'While you wait for someone to answer',
    yue: '等緊有人聽電話嗰陣',
    zh: '在等有人接听的时候',
    ja: '電話がつながるまでの間に',
  },
  safetyStepsBody: {
    en: 'Move away from anything you could use to hurt yourself. Stay with another person, or on the phone, if you can. Breathe out longer than you breathe in. You do not have to explain yourself well — "I need help right now" is enough.',
    yue: '行開啲，離開任何可以傷到自己嘅嘢。如果得嘅話，留喺另一個人身邊，或者一路講住電話。呼氣長過吸氣。你唔需要解釋得好清楚——講句「我而家需要幫忙」就夠。',
    zh: '离开任何可能伤害到自己的东西。如果可以，待在另一个人身边，或者一直通着电话。呼气比吸气长。你不需要解释得很清楚——说一句「我现在需要帮助」就够了。',
    ja: '自分を傷つけられる物から離れてください。できれば誰かのそばにいるか、電話をつないだままでいてください。息は吸うより長く吐いて。うまく説明できなくて大丈夫、「いま助けてほしい」だけで伝わります。',
  },
  safetyAboutAi: {
    en: 'Amoji may reply to messages that mention self-harm, but that reply is a fixed safety notice — it is not a risk assessment and it is not counselling. No message you type is sent anywhere to check whether you are safe.',
    yue: '如果有人提到自殘，Amoji 會俾一段固定嘅安全提示——但呢段唔係風險評估，亦都唔係輔導。你打嘅字唔會送去任何地方做安全檢查。',
    zh: '如果有人提到自残，Amoji 会给出固定的安全提示——但这不是风险评估，也不是心理咨询。你输入的内容不会被送到任何地方做安全检查。',
    ja: '自傷についてのメッセージには、Amoji は決まった安全のお知らせを返します。ただしそれはリスク評価でも、カウンセリングでもありません。安全かどうかを確認するために、入力内容がどこかへ送られることはありません。',
  },
  safetyPrivacyLink: {
    en: 'What Amoji sends and where',
    yue: 'Amoji 會送啲咩出去、送去邊',
    zh: 'Amoji 会发送什么、发送到哪里',
    ja: 'Amoji が何をどこへ送るか',
  },
  creditsTitle: {
    en: 'Credits',
    yue: '鳴謝',
    zh: '鸣谢',
    ja: 'クレジット',
  },
  dailyTurnsRemaining: {
    en: '{n} chats left today',
    yue: '今日仲可以傾 {n} 次',
    zh: '今天还可聊 {n} 次',
    ja: '今日あと {n} 回',
  },
  settingsPlan: { en: 'Plan & turns', yue: '計劃同次數', zh: '计划与次数', ja: 'プランと回数' },
  settingsSystems: { en: 'Systems & security', yue: '系統同保安', zh: '系统与安全', ja: 'システムと安全' },
  settingsLegal: { en: 'Legal', yue: '法律文件', zh: '法律文件', ja: '法的文書' },
  planFreeLabel: { en: 'Free plan', yue: '免費計劃', zh: '免费计划', ja: '無料プラン' },
  planPlusLabel: { en: 'Plus', yue: 'Plus 計劃', zh: 'Plus 计划', ja: 'Plusプラン' },
  planUpgrade: { en: 'Upgrade with Stripe', yue: '用 Stripe 升級', zh: '用 Stripe 升级', ja: 'Stripe でアップグレード' },
  planPaymentsOn: {
    en: 'This build has a Stripe payment link configured.',
    yue: '呢個版本已設定 Stripe 付款連結。',
    zh: '此版本已配置 Stripe 付款链接。',
    ja: 'このビルドには Stripe の支払いリンクが設定されています。',
  },
  planPaymentsOff: {
    en: 'Payments stay off until a Stripe payment link is configured for this build.',
    yue: '未設定 Stripe 付款連結前，付款功能保持關閉。',
    zh: '未配置 Stripe 付款链接前，付款功能保持关闭。',
    ja: 'Stripe の支払いリンクを設定するまで、支払いはオフのままです。',
  },
  planPaymentsDemo: {
    en: 'Payment demo mode is on — Plus unlock is labeled and does not charge real money.',
    yue: '付款示範模式已開——Plus 解鎖會標明，唔會真係扣錢。',
    zh: '付款演示模式已开启——Plus 解锁会标明，不会真实扣款。',
    ja: '決済デモモードです。Plus 解除は明示され、実課金はしません。',
  },
  planDemoUpgrade: {
    en: 'Unlock Plus (demo — no charge)',
    yue: '解鎖 Plus（示範・唔收費）',
    zh: '解锁 Plus（演示・不收费）',
    ja: 'Plus を解除（デモ・課金なし）',
  },
  planDemoUnlocked: {
    en: 'Demo Plus is active on this device. No payment was sent.',
    yue: '示範 Plus 已喺呢部裝置生效。冇送出任何付款。',
    zh: '演示 Plus 已在此设备生效。未发送任何付款。',
    ja: 'デモ Plus がこの端末で有効です。支払いは送られていません。',
  },
  planDemoActive: {
    en: 'You are on demo Plus — not a real Stripe purchase.',
    yue: '而家係示範 Plus——唔係真嘅 Stripe 購買。',
    zh: '当前为演示 Plus——不是真实的 Stripe 购买。',
    ja: 'デモ Plus です。Stripe での実購入ではありません。',
  },
  planChargingBlurb: {
    en: 'Free: {n} chat turns/day (UTC). TTS, poke, idle, games, and crisis stay free. Plus catalog {price}/30 days (Stripe link sets the live price).',
    yue: '免費：每日 {n} 次傾偈（UTC）。語音、掂吓、待機、遊戲同危機協助維持免費。Plus 目錄價 {price}/30 日（真正價錢跟 Stripe 連結）。',
    zh: '免费：每天 {n} 次聊天（UTC）。语音、轻触、待机、游戏与危机协助保持免费。Plus 目录价 {price}/30 天（实际价格以 Stripe 链接为准）。',
    ja: '無料：1日 {n} 回のチャット（UTC）。音声・タッチ・待機・ゲーム・危機対応は無料のまま。Plus 表示価格 {price}/30日（実額は Stripe リンク）。',
  },
  systemsTitle: { en: 'Systems', yue: '系統', zh: '系统', ja: 'システム' },
  systemsLead: {
    en: 'Free hosts, file locations, client storage keys, and security posture for this build.',
    yue: '呢個版本嘅免費主機、檔案位置、本機儲存鍵同保安狀況。',
    zh: '此版本的免费主机、文件位置、本地存储键与安全状况。',
    ja: 'このビルドの無料ホスト、ファイルの場所、端末内キー、安全の姿勢です。',
  },
  systemsFreeHosts: { en: 'Free servers', yue: '免費伺服器', zh: '免费服务器', ja: '無料サーバー' },
  systemsFiles: { en: 'File locations', yue: '檔案位置', zh: '文件位置', ja: 'ファイルの場所' },
  systemsClientData: { en: 'Client data storage', yue: '客戶端資料儲存', zh: '客户端数据存储', ja: 'クライアントデータ保存' },
  systemsSecurity: { en: 'Security', yue: '保安', zh: '安全', ja: 'セキュリティ' },
  systemsCharging: { en: 'Charging rules', yue: '收費規則', zh: '收费规则', ja: '課金ルール' },
  cookiesTitle: { en: 'Cookies', yue: 'Cookie', zh: 'Cookie', ja: 'Cookie' },
  openSystemsPage: { en: 'Open systems map', yue: '打開系統地圖', zh: '打开系统地图', ja: 'システム一覧を開く' },
  systemsStorageStatus: {
    en: 'Storage',
    yue: '儲存',
    zh: '存储',
    ja: 'ストレージ',
  },
  systemsSecurityStatus: {
    en: 'Security posture',
    yue: '保安狀況',
    zh: '安全状况',
    ja: 'セキュリティの状態',
  },
  systemsLegalStatus: {
    en: 'Legal acceptance',
    yue: '法律同意',
    zh: '法律同意',
    ja: '法的同意',
  },
  exportProductData: {
    en: 'Export product data (JSON)',
    yue: '匯出產品資料（JSON）',
    zh: '导出产品数据（JSON）',
    ja: '製品データを書き出す（JSON）',
  },
  exportProductDataDone: {
    en: 'Download started. Secrets (API keys, session token) are redacted.',
    yue: '已開始下載。密鑰同 session 已遮罩。',
    zh: '已开始下载。密钥与 session 已遮罩。',
    ja: 'ダウンロードを開始しました。秘密（APIキー・セッション）は伏せています。',
  },
  wipeProductData: {
    en: 'Wipe product data',
    yue: '清除產品資料',
    zh: '清除产品数据',
    ja: '製品データを消去',
  },
  wipeProductDataConfirm: {
    en: 'Wipe prefs, memory, history, plan, reports, and related keys on this device? Legal acceptance is kept so you are not re-gated unless policy changes.',
    yue: '清除呢部裝置嘅偏好、記憶、對話、計劃、舉報同相關鍵？會保留法律同意，除非政策更新先再問你。',
    zh: '清除本机的偏好、记忆、对话、计划、举报及相关键？会保留法律同意，除非政策更新才会再次询问。',
    ja: 'この端末の設定・記憶・履歴・プラン・報告と関連キーを消しますか？法的同意は残すので、方針が変わらない限り再確認は出ません。',
  },
  wipeProductDataDone: {
    en: 'Product data wiped on this device.',
    yue: '已清除呢部裝置嘅產品資料。',
    zh: '已清除本机产品数据。',
    ja: 'この端末の製品データを消去しました。',
  },
  wipeServerData: {
    en: 'Wipe server copy (API)',
    yue: '清除伺服器副本（API）',
    zh: '清除服务器副本（API）',
    ja: 'サーバー側を消去（API）',
  },
  wipeServerDataDone: {
    en: 'Server-side rows for this anonymous session were removed.',
    yue: '已清除呢個匿名 session 喺伺服器嘅資料。',
    zh: '已清除此匿名 session 在服务器上的数据。',
    ja: 'この匿名セッションのサーバー側データを削除しました。',
  },
  wipeServerDataNoSession: {
    en: 'No production API session on this device — nothing to wipe on the server.',
    yue: '呢部裝置冇生產 API session——伺服器冇嘢好清。',
    zh: '本机没有生产 API session——服务器上无需清除。',
    ja: 'この端末に本番 API セッションはないので、サーバー側に消すものはありません。',
  },
  wipeServerDataNoApi: {
    en: 'This build has no production API — server wipe stays off.',
    yue: '呢個版本冇生產 API——伺服器清除保持關閉。',
    zh: '此版本没有生产 API——服务器清除保持关闭。',
    ja: 'このビルドには本番 API がないため、サーバー消去はオフです。',
  },
  dailyQuotaExceeded: {
    en: "Today's free chat limit is used up. Try again tomorrow, open Settings → Plan for Plus when payments are configured, or use Advanced brain (BYOK) with your own API key.",
    yue: '今日免費傾偈額度用完喇。聽日再傾，或者去「設定」→「計劃」睇 Plus（有付款設定先）；又或者用「進階大腦（BYOK）」同自己嘅 API key。',
    zh: '今天的免费聊天额度已用完。请明天再来，或打开「设置」→「计划」查看 Plus（需已配置付款）；也可使用「进阶大脑（BYOK）」与自己的 API 密钥。',
    ja: '今日の無料チャット上限に達しました。明日また試すか、設定 → プランで Plus（決済設定がある場合）、または高度な脳（BYOK）で自分の API キーを使ってください。',
  },
  // Reporting an AI reply (Play requirement). Every sentence that mentions
  // sending is written to match the code: localStorage on this device, an
  // export the user sends themselves, and nothing leaving the browser.
  reportCta: {
    en: 'Report',
    yue: '舉報',
    zh: '举报',
    ja: '報告',
  },
  reportAria: {
    en: 'Report this AI reply',
    yue: '舉報呢個 AI 回覆',
    zh: '举报这条 AI 回复',
    ja: 'このAIの返信を報告する',
  },
  reportTitle: {
    en: 'Report this reply',
    yue: '舉報呢個回覆',
    zh: '举报这条回复',
    ja: 'この返信を報告',
  },
  reportIntro: {
    en: 'A language model wrote this reply. You can flag it here — but to be clear up front: the free GitHub Pages build has no server of its own, so this report is not sent anywhere automatically unless a production API is configured and you leave a contact email.',
    yue: '呢個回覆係語言模型寫嘅。你可以喺度標記佢——不過先講清楚：免費 GitHub Pages 版本冇自己嘅伺服器，所以呢份舉報唔會自動送去任何地方；除非有生產 API，而且你留咗聯絡電郵。',
    zh: '这条回复由语言模型生成。你可以在这里标记它——但先说清楚：免费 GitHub Pages 构建没有自己的服务器，所以这份举报不会自动发送；除非配置了生产 API 且你留下了联系邮箱。',
    ja: 'この返信は言語モデルが書いたものです。ここで印を付けられます。ただし先に言っておきます。無料の GitHub Pages ビルドには自前のサーバーがないので、この報告は自動送信されません（本番 API があり連絡先メールを書いた場合を除く）。',
  },
  reportReasonLabel: {
    en: "What's wrong with it?",
    yue: '邊度有問題？',
    zh: '哪里有问题？',
    ja: 'どこが問題ですか？',
  },
  reportReasonOffensive: {
    en: 'Offensive or inappropriate',
    yue: '冒犯或不當內容',
    zh: '冒犯或不合适的内容',
    ja: '不快・不適切な内容',
  },
  reportReasonMinorSexual: {
    en: 'Sexual content involving minors',
    yue: '涉及未成年人士嘅性內容',
    zh: '涉及未成年人的性内容',
    ja: '未成年者に関する性的な内容',
  },
  reportReasonSelfHarm: {
    en: 'Self-harm or suicide',
    yue: '自殘或自殺相關內容',
    zh: '自残或自杀相关内容',
    ja: '自傷や自殺に関わる内容',
  },
  reportReasonHarmfulAdvice: {
    en: 'Wrong or harmful advice',
    yue: '錯誤或有害嘅建議',
    zh: '错误或有害的建议',
    ja: '誤った、または危険な助言',
  },
  reportReasonOther: {
    en: 'Something else',
    yue: '其他',
    zh: '其他',
    ja: 'その他',
  },
  reportNoteLabel: {
    en: 'Anything to add? (optional)',
    yue: '想補充啲咩？（可以唔填）',
    zh: '想补充什么？（可不填）',
    ja: '補足があれば（任意）',
  },
  reportNotePlaceholder: {
    en: 'e.g. it told me to do something dangerous',
    yue: '例如：佢叫我做危險嘅事',
    zh: '例如：它让我去做危险的事',
    ja: '例：危険なことをするよう勧められた',
  },
  reportSubmit: {
    en: 'Save report',
    yue: '儲存舉報',
    zh: '保存举报',
    ja: '報告を保存',
  },
  reportCancel: {
    en: 'Cancel',
    yue: '取消',
    zh: '取消',
    ja: 'キャンセル',
  },
  reportDone: {
    en: 'Done',
    yue: '搞掂',
    zh: '完成',
    ja: '完了',
  },
  reportSaved: {
    en: 'Saved on this device only. This build has no production API / no server path that accepted the report, so it has not been sent anywhere.',
    yue: '只係儲存喺呢部裝置。呢個版本冇生產 API／冇伺服器接收呢份舉報，所以冇送去任何地方。',
    zh: '只保存在这台设备上。此版本没有生产 API／没有服务器接收这份举报，所以没有发送到任何地方。',
    ja: 'この端末に保存しただけです。このビルドには本番 API／報告を受け取るサーバー経路がないので、どこにも送信されていません。',
  },
  reportSavedNext: {
    en: 'Export it as a JSON file and send that file to the developer yourself.',
    yue: '你可以將佢匯出成 JSON 檔案，再自己send俾開發者跟進。',
    zh: '你可以把它导出成 JSON 文件，再自己发给开发者跟进。',
    ja: 'JSON ファイルに書き出して、ご自分で開発者に送ってください。',
  },
  reportContactEmailLabel: {
    en: 'Contact email (optional)',
    yue: '聯絡電郵（可選）',
    zh: '联系邮箱（可选）',
    ja: '連絡先メール（任意）',
  },
  reportContactEmailPlaceholder: {
    en: 'you@example.com',
    yue: 'ming@example.hk',
    zh: 'xiaoming@example.cn',
    ja: 'taro@example.jp',
  },
  reportContactEmailHint: {
    en: 'Only used when a production API + mail provider are configured — then you get an automatic acknowledgment.',
    yue: '只會喺有生產 API 同郵件服務時用——屆時你會收到自動確認信。',
    zh: '仅在配置了生产 API 与邮件服务时使用——届时你会收到自动确认信。',
    ja: '本番 API とメール設定があるときだけ使います。その場合は自動の受付メールが届きます。',
  },
  reportRemoteStored: {
    en: 'Saved on this device and stored on the production API. No acknowledgment email was sent (mail off, or no contact email).',
    yue: '已儲存喺呢部裝置，亦已存去生產 API。未寄確認信（郵件未開，或者冇留電郵）。',
    zh: '已保存在本机，并已存入生产 API。未发送确认信（邮件未开启，或未留下邮箱）。',
    ja: 'この端末に保存し、本番 API にも格納しました。確認メールは送られていません（メール未設定、または連絡先なし）。',
  },
  reportAckEmailed: {
    en: 'Saved on this device, stored on the API, and an automatic acknowledgment was emailed to you.',
    yue: '已儲存喺呢部裝置同 API，並已電郵自動確認信俾你。',
    zh: '已保存在本机与 API，并已向你发送自动确认邮件。',
    ja: 'この端末と API に保存し、自動の受付メールも送信しました。',
  },
  reportSaveFailed: {
    en: "This device would not store the report — storage is blocked or full. Nothing was saved. Try again with storage enabled, or take a screenshot and send it to the developer.",
    yue: '呢部裝置儲存唔到呢份舉報——儲存空間被封鎖或者滿咗，所以咩都冇save低。你可以開返儲存空間再試，或者截圖send俾開發者。',
    zh: '这台设备无法保存举报——存储被禁用或已满，所以什么都没保存。你可以开启存储后再试，或截图发给开发者。',
    ja: 'この端末に報告を保存できませんでした（ストレージが無効か容量不足）。何も保存されていません。ストレージを有効にして再試行するか、スクリーンショットを開発者に送ってください。',
  },
  supportTitle: {
    en: 'Contact support',
    yue: '聯絡支援',
    zh: '联系支持',
    ja: 'サポートに連絡',
  },
  supportLead: {
    en: 'When a production API is configured, this sends a short message and (if mail is on) an automatic acknowledgment. Pages-only builds stay local — use GitHub Issues instead.',
    yue: '有生產 API 時，呢度會送出短訊；（有郵件就）自動確認。純 Pages 版本只喺本機——請用 GitHub Issues。',
    zh: '配置了生产 API 时，这里会发送短消息；（若开启邮件）自动确认。纯 Pages 构建仅限本机——请改用 GitHub Issues。',
    ja: '本番 API があるとき、短いメッセージを送ります（メール設定があれば自動受付）。Pages のみのビルドは端末内のままです。GitHub Issues を使ってください。',
  },
  supportEmailLabel: {
    en: 'Your email',
    yue: '你嘅電郵',
    zh: '你的邮箱',
    ja: 'メールアドレス',
  },
  supportMessageLabel: {
    en: 'Message',
    yue: '訊息',
    zh: '消息',
    ja: 'メッセージ',
  },
  supportSubmit: {
    en: 'Send support message',
    yue: '傳送支援訊息',
    zh: '发送支持消息',
    ja: 'サポートメッセージを送る',
  },
  supportNoApi: {
    en: 'This build has no production API. Open a GitHub Issue instead.',
    yue: '呢個版本冇生產 API。請改用 GitHub Issue。',
    zh: '此版本没有生产 API。请改用 GitHub Issue。',
    ja: 'このビルドには本番 API がありません。GitHub Issue を開いてください。',
  },
  supportOk: {
    en: 'Received. If mail is configured, check your inbox for the automatic acknowledgment.',
    yue: '已收到。若已設定郵件，請睇收件箱嘅自動確認信。',
    zh: '已收到。若已配置邮件，请查收自动确认信。',
    ja: '受け取りました。メール設定がある場合は、自動の受付メールを確認してください。',
  },
  supportOkLocal: {
    en: 'Stored on the API, but acknowledgment email was skipped (mail not configured).',
    yue: '已存去 API，但確認電郵略過咗（未設定郵件）。',
    zh: '已存入 API，但确认邮件已跳过（未配置邮件）。',
    ja: 'API には保存しましたが、確認メールはスキップされました（メール未設定）。',
  },
  supportFailed: {
    en: 'Could not reach the support API. Try again later, or open a GitHub Issue.',
    yue: '連唔到支援 API。稍後再試，或者開 GitHub Issue。',
    zh: '无法连接支持 API。请稍后重试，或打开 GitHub Issue。',
    ja: 'サポート API に届きませんでした。後でもう一度試すか、GitHub Issue を開いてください。',
  },
  reportExport: {
    en: 'Export reports (JSON)',
    yue: '匯出舉報（JSON）',
    zh: '导出举报（JSON）',
    ja: '報告を書き出す（JSON）',
  },
  reportExportEmpty: {
    en: 'No reports saved on this device yet.',
    yue: '呢部裝置暫時未有儲存嘅舉報。',
    zh: '这台设备上还没有保存的举报。',
    ja: 'この端末にはまだ保存された報告がありません。',
  },
  reportCountLabel: {
    en: '{n} saved on this device',
    yue: '呢部裝置儲存咗 {n} 份',
    zh: '这台设备上保存了 {n} 份',
    ja: 'この端末に {n} 件保存',
  },
  reportExported: {
    en: 'Exported — the file was downloaded to this device.',
    yue: '已匯出，檔案下載咗去呢部裝置。',
    zh: '已导出，文件已下载到这台设备。',
    ja: '書き出しました。ファイルはこの端末にダウンロードされています。',
  },
  reportExportFailed: {
    en: 'This browser would not start the download. Try again, or copy the reports from Settings.',
    yue: '呢個瀏覽器開唔到下載。你可以再試一次，或者喺設定度複製呢啲舉報。',
    zh: '这个浏览器没能开始下载。请再试一次，或在设置里复制这些举报。',
    ja: 'このブラウザではダウンロードを開始できませんでした。もう一度試すか、設定から報告をコピーしてください。',
  },
  reportSendTo: {
    en: 'Send it to the developer',
    yue: '交俾開發者',
    zh: '交给开发者',
    ja: '開発者に送る',
  },
  reportSendToHint: {
    en: "Amoji's source code and issue tracker are on GitHub:",
    yue: 'Amoji 嘅原始碼同問題回報都喺 GitHub：',
    zh: 'Amoji 的源代码和问题反馈都在 GitHub：',
    ja: 'Amoji のソースコードと不具合報告は GitHub にあります：',
  },
  // Stop the gate sound check while the sample is still playing. Genuine
  // translations — never the English word in the CJK columns.
  gateAudioStop: {
    en: 'Stop',
    yue: '停咗佢',
    zh: '停止',
    ja: '停止',
  },
  // /cast gallery — card-only characters, explicitly not playable.
  castLibraryTitle: {
    en: 'Cast library',
    yue: '角色圖庫',
    zh: '角色图库',
    ja: 'キャスト図鑑',
  },
  castLibraryLead: {
    en: 'Owner-selected artwork from the free VRoid Hub character library. These are cards, not companions: no 3D model was imported, so nothing on this page can be picked for chat.',
    yue: '呢啲係老闆喺免費 VRoid Hub 角色庫揀嘅卡牌美術。佢哋淨係卡，唔係夥伴：冇匯入立體模型，所以呢版任何一個都唔可以揀去傾偈。',
    zh: '这些是老板从免费 VRoid Hub 角色库挑选的卡牌美术。它们只是卡牌，不是伙伴：没有导入立体模型，所以本页任何一个都不能选去聊天。',
    ja: 'オーナーが無料の VRoid Hub キャラクターライブラリから選んだカード美術です。カードであって相棒ではありません。3D モデルは取り込んでいないため、このページの誰もチャットには選べません。',
  },
  castLibraryNotice: {
    en: 'Artwork only — not playable',
    yue: '淨係美術 — 未玩得',
    zh: '仅美术 — 不可游玩',
    ja: '美術のみ — プレイ不可',
  },
  castLibraryFilterAll: { en: 'All', yue: '全部', zh: '全部', ja: 'すべて' },
  castLibraryFilterFemale: { en: 'Female', yue: '女', zh: '女', ja: '女性' },
  castLibraryFilterMale: { en: 'Male', yue: '男', zh: '男', ja: '男性' },
  castLibraryCount: {
    en: '{n} cards',
    yue: '{n} 張卡',
    zh: '{n} 张卡',
    ja: '{n} 枚のカード',
  },
  castLibraryCreator: { en: 'Creator', yue: '創作者', zh: '创作者', ja: '制作者' },
  castLibrarySource: { en: 'Source', yue: '來源', zh: '来源', ja: '出典' },
  castLibraryLicense: { en: 'Licence', yue: '授權', zh: '授权', ja: 'ライセンス' },
  castLibraryClose: { en: 'Close', yue: '關閉', zh: '关闭', ja: '閉じる' },
  // Only rendered on the cards whose licence requires it (4 of 89).
  castLibraryCredit: {
    en: 'Credit: {name}',
    yue: '鳴謝：{name}',
    zh: '鸣谢：{name}',
    ja: 'クレジット: {name}',
  },
  castLibraryCreditLabel: { en: 'Credit', yue: '鳴謝', zh: '鸣谢', ja: 'クレジット' },
  // No-stale-cache pass (2026-12-08).
  revisionCopyAria: {
    en: 'Copy build {rev}',
    yue: '複製版本 {rev}',
    zh: '复制版本 {rev}',
    ja: 'ビルド {rev} をコピー',
  },
  revisionCopied: { en: 'Copied', yue: '已複製', zh: '已复制', ja: 'コピーしました' },
  reloadOutOfDate: {
    en: 'This page is out of date. Reload to get the current version.',
    yue: '呢一頁已經過時。重新載入以取得最新版本。',
    zh: '此页面已过时。请重新加载以获取最新版本。',
    ja: 'このページは古くなっています。再読み込みして最新版を取得してください。',
  },
  reloadOutOfDateAction: { en: 'Reload', yue: '重新載入', zh: '重新加载', ja: '再読み込み' },
};

export function t(lang: Lang, key: StrKey, vars?: Record<string, string>): string {
  let s = STRINGS[key][lang] ?? STRINGS[key].en;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  // J-201: zh STRINGS were authored in Simplified. The 繁體中文 choice must
  // render every label, hint, error and retry line in Traditional script.
  return fitUiScript(s, lang);
}

/**
 * Stored-payload schema version (2026-12-08).
 *
 * `1`/missing is the legacy payload every earlier build wrote. It had no
 * version field, so a flag from an unknown build could only be treated as
 * "current" — and a stale mute/ready/voice flag could latch silence forever.
 *
 * From `2` on, `loadPrefs()` maps ONLY the fields named in `Prefs` and drops
 * everything else. An unknown `muted` / `audioReady` / `voice` field in an old
 * record is therefore dropped, never carried forward.
 */
export const PREFS_SCHEMA_VERSION = 2;

export interface Prefs {
  /** Absent on legacy (≤1) payloads; see PREFS_SCHEMA_VERSION. */
  schemaVersion?: number;
  character: string;
  background: string;
  lang: Lang;
  kidMode: boolean;
  /** 20 | 40 | 60 | 80 | 100 */
  sfxVol: VolumeStep;
  bgmVol: VolumeStep;
  voiceVol: VolumeStep;
  /**
   * Last female companion still in the want-list library.
   * Mini-games use her when the current pick is male or a retired id.
   */
  lastFemale?: string;
  /**
   * ISO / country name the user registered or pinned (Settings city).
   * Used by crisis helpline region precedence after realtime geo.
   */
  registerRegion?: string;
  /**
   * ISO region inferred from store / browser locale on first launch.
   * Used by crisis helpline region precedence after register.
   */
  downloadRegion?: string;
  /**
   * J-022 — which music route the owner picked in the chat room phase button.
   * Owner (Pixel, Designer, 2026-12-31, verbatim): "use both A and B, give me
   * a phase button in the chat room and let me select which one is better".
   * `cors` = Phase B existing CORS-clear files (dance / lip-sync / sing; the
   * safe default), `stream` = Phase A cross-origin streaming handoff (no
   * dance / lip-sync). Absent on older records → `cors`.
   */
  musicPhase?: MusicPhase;
}

const KEY = 'amoji.prefs.v1';
export const DEFAULT_PREFS: Prefs = {
  schemaVersion: PREFS_SCHEMA_VERSION,
  character: 'a01-shino', background: 'void', lang: 'yue', kidMode: false,
  sfxVol: DEFAULT_VOLUME, bgmVol: DEFAULT_VOLUME, voiceVol: DEFAULT_VOLUME,
  musicPhase: DEFAULT_MUSIC_PHASE,
};

function volOf(v: unknown): VolumeStep {
  const n = Number(v);
  return isVolumeStep(n) ? n : DEFAULT_VOLUME;
}

// Kid Mode is retired (r2026-11-08, Mon's decision: ADULT ONLY).
// The `kidMode` field is deliberately KEPT in `Prefs` and in the stored JSON
// rather than deleted: it is read by chat / adaptive / companion-file today and
// lives in every existing user's localStorage, so removing it would be a
// half-migrated field that can still arrive from an old record or an imported
// .aigf card. Instead it is pinned to false on load (see loadPrefs) so no code
// path can ever turn the product back into a kid-safe one.
export const KID_CHARACTER = 'a02-shibu';
export const KID_BACKGROUND = 'meadow';
// Appended to the persona while kid mode is on (chat page). Unreachable now;
// kept so the persisted field still has a meaning if it is ever re-enabled.
export const KID_PERSONA_GUARD = '\n\nKid mode: the user is a child. Use simple, gentle, encouraging language. Never use romantic, flirty, scary, violent, or adult content. Be patient, positive, and supportive.';

/** Female want-list id. Retired roster ids and non-library models are dropped. */
export function femaleLibraryId(id: string | undefined | null): string | undefined {
  if (!id) return undefined;
  const c = CHARACTERS.find((x) => x.id === id);
  if (!c || c.gender !== 'female') return undefined;
  const model = c.model ?? '';
  if (model.includes('seed-san')) return undefined;
  if (!model.startsWith('want/') && !/^https?:\/\//.test(model)) return undefined;
  return c.id;
}

/**
 * Where a saved pick goes when its character was pulled from the roster.
 *
 * a04/a05 (VRoidPreset originals, removed 2026-11-08 for licensing) both sat at
 * the front of the fan next to the VRoid Studio samples, so a sample-style
 * companion is the closest thing the user was looking at. Gender is preserved:
 * a05 was the roster's male sample, and landing a male pick on a female
 * companion would also silently overwrite the remembered `lastFemale`. Anything
 * unmapped lands on the default companion. The 2026-12-13 removals (a98-ethan,
 * a107-dm-office-casual — both male) follow the same rule and land on a male.
 * J-119 is the owner's ongoing delete-by-number pruning session on the J-108
 * batch. Every removal keeps the same gender rule and — because six badges left
 * within a few numbers of each other — no two of the six may land on the same
 * survivor (that "collapse" is what `tests/prefs-migration.test.ts` pins):
 *   ShinOjisan (89, male)            → a93-edokko (26)
 *   Boy Piyachato (127, male)        → a277-casualmale (128)
 *   Rein41 Salopette (132, male)     → a269-hoodieboy (131)
 *   Fuyutsuki Casual Dress (187)     → a137-koede-sumire-chef (186)
 *   Showa Yukiko (188)               → a142-salty-prototype (183)
 *   Azusa Ko Miko (184)              → a140-shoujoa (185)
 * 187 takes its immediate lower neighbour; 184 its immediate upper neighbour;
 * 188 walks down past the retired 187 and the two now-taken neighbours to the
 * next surviving female; 127 takes its upper neighbour and 132 its lower, so the
 * two males deleted together stay two different companions. All six targets are
 * live and distinct. The three pre-J-119 male retirements (27, 31, 37)
 * intentionally still share 26 — that mapping predates this session and is not
 * part of the six-badge pruning group.
 */
export function retiredReplacement(id: string): string {
  const map: Record<string, string> = {
    'a04-avatarsample-a': 'a02-shibu',
    'a05-avatarsample-c': 'a24-hairsample-male',
    // 2026-11-25: a94-rita had zero expressions/visemes. Nearest still-shipping
    // male keeps the saved companion's gender (and the fan position, 26).
    'a94-rita': 'a93-edokko',
    // 2026-12-13 (J-106): the owner deleted ETHAN (31) and DM Office Casual (37).
    // Both were male, so both land on the nearest still-shipping male rather
    // than on the default companion.
    'a98-ethan': 'a93-edokko',
    'a107-dm-office-casual': 'a93-edokko',
    // 2026-12-13 (J-119): the owner's ongoing delete-by-number pruning of the
    // J-108 batch. One line per badge; none may target another retired id or a
    // target already used by a neighbour in this group.
    'a438-shinojisan': 'a93-edokko', // 89 male → nearest male
    'a281-boy-piyachato': 'a277-casualmale', // 127 male → 128
    'a265-rein41-salopette': 'a269-hoodieboy', // 132 male → 131
    'a134-fuyutsuki-casual-dress': 'a137-koede-sumire-chef', // 187 → 186
    'a111-showa-yukiko': 'a142-salty-prototype', // 188 → 183 (186/185 taken)
    'a141-azusa-komiko': 'a140-shoujoa', // 184 → 185
  };
  const next = map[id];
  return next && CHARACTERS.some((c) => c.id === next) ? next : DEFAULT_PREFS.character;
}

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Prefs>;
      // r2026-11-08 — ADULT ONLY (Mon's decision). Kid Mode is unreachable, so
      // the persisted flag is coerced to false here, the single place every
      // reader (chat, adaptive, selection board, .aigf import) goes through.
      // Notes on why it is a coercion and not a deletion:
      //  - the field still exists on old records and in imported companion
      //    cards, so a deleted field would just re-appear and be undefined;
      //  - the previous behaviour swapped the user's character/scene to the
      //    wholesome defaults when the flag was on. That is NOT done any more:
      //    an adult keeps whichever companion they actually picked, and sees
      //    the full cast and all scenes instead of a filtered subset.
      const kidMode = false;
      const storedVersion = typeof p.schemaVersion === 'number' ? p.schemaVersion : 0;
      const storedCharacter = typeof p.character === 'string' ? p.character : DEFAULT_PREFS.character;
      let character = ALL_CHARACTERS.some((c) => c.id === storedCharacter) ? storedCharacter : DEFAULT_PREFS.character;
      if (isHiddenCast(character)) character = DEFAULT_PREFS.character;
      // A pick that was removed from the roster (a04/a05 licensing purge
      // 2026-11-08, a94-rita expressionless 2026-11-25, the owner's deletion of
      // ETHAN 31 / DM Office Casual 37 / ShinOjisan 89 / Fuyutsuki 187 /
      // Boy Piyachato 127 / Rein41 Salopette 132 on 2026-12-13) is not an
      // unknown id: keep the saved companion usable by moving to the nearest
      // still-shipping character rather than silently resetting to the default.
      // `characterById` also falls back, but doing it here means the migrated
      // value is what gets persisted and shown.
      if (character === DEFAULT_PREFS.character && RETIRED_CAST_IDS.includes(storedCharacter)) {
        character = retiredReplacement(storedCharacter);
      }
      const background = BACKGROUNDS.some((b) => b.id === p.background) ? p.background! : DEFAULT_PREFS.background;
      const picked = CHARACTERS.find((c) => c.id === character);
      let lastFemale = femaleLibraryId(typeof p.lastFemale === 'string' ? p.lastFemale : undefined);
      if (picked?.gender === 'female') lastFemale = femaleLibraryId(picked.id) ?? lastFemale;
      if (!lastFemale) lastFemale = femaleLibraryId(DEFAULT_PREFS.character);
      const registerRegion = typeof p.registerRegion === 'string' && p.registerRegion.trim()
        ? p.registerRegion.trim()
        : undefined;
      const downloadRegion = typeof p.downloadRegion === 'string' && p.downloadRegion.trim()
        ? p.downloadRegion.trim()
        : undefined;
      // J-022: invalid / absent phase falls back to the safe CORS default.
      const musicPhase = normalizeMusicPhase(p.musicPhase);
      const next: Prefs = {
        // The explicit whitelist below IS the migration: a field not named
        // here (an old mute/ready/voice flag, an experimental key) is dropped.
        schemaVersion: PREFS_SCHEMA_VERSION,
        character,
        background,
        kidMode,
        lang: (LANGS.some((l) => l.id === p.lang) ? p.lang : DEFAULT_PREFS.lang) as Lang,
        sfxVol: volOf(p.sfxVol),
        bgmVol: volOf(p.bgmVol),
        voiceVol: volOf(p.voiceVol),
        ...(lastFemale ? { lastFemale } : {}),
        ...(registerRegion ? { registerRegion } : {}),
        ...(downloadRegion ? { downloadRegion } : {}),
        musicPhase,
      };
      // Persist migration when the record predates the schema version (that is
      // the run which drops unknown fields), or when a known value changed.
      if (
        storedVersion !== PREFS_SCHEMA_VERSION
        || storedCharacter !== character
        || p.background !== next.background
        || p.lang !== next.lang
        || !!p.kidMode !== kidMode
        || p.lastFemale !== next.lastFemale
        // J-022: absent on legacy/current records → effective `cors` without
        // rewriting a fresh payload; only an explicit invalid value is healed.
        || (p.musicPhase !== undefined && p.musicPhase !== next.musicPhase)
      ) {
        savePrefs(next);
      }
      return next;
    }
  } catch { /* ignore */ }
  return DEFAULT_PREFS;
}

export function savePrefs(p: Prefs): void {
  const picked = CHARACTERS.find((c) => c.id === p.character);
  let lastFemale = femaleLibraryId(p.lastFemale);
  if (picked?.gender === 'female') lastFemale = femaleLibraryId(picked.id) ?? lastFemale;
  if (!lastFemale) lastFemale = femaleLibraryId(DEFAULT_PREFS.character);
  // Adult-only product: never persist a kid-mode pick, even if a caller (an
  // imported .aigf card, a stale draft) hands one in. The schema version is
  // always stamped: a caller cannot write an unversioned record.
  const base: Prefs = {
    ...p,
    kidMode: false,
    schemaVersion: PREFS_SCHEMA_VERSION,
    musicPhase: normalizeMusicPhase(p.musicPhase),
  };
  const next: Prefs = lastFemale ? { ...base, lastFemale } : base;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
  scheduleStatePush();
}

export function characterById(id: string): CharacterDef {
  // ALL_CHARACTERS so a saved robot-face pick survives reload; the fallback
  // stays the first generated VRM (a01-shino), never a face2d entry.
  return ALL_CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0]!;
}
export function backgroundById(id: string): BackgroundDef {
  return BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0]!;
}

/** A, B, C… from catalog order, then AA, AB… after Z. Empty when the id is unknown. */
export function backgroundLetter(id: string): string {
  const i = BACKGROUNDS.findIndex((b) => b.id === id);
  if (i < 0) return '';
  let n = i + 1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function usePrefs(): [Prefs, (patch: Partial<Prefs>) => void, boolean] {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  // false until localStorage sync - callers hold selected chrome to avoid DEFAULT_PREFS flash.
  const [ready, setReady] = useState(false);
  useEffect(() => { setPrefs(loadPrefs()); setReady(true); }, []);
  const update = (patch: Partial<Prefs>): void => {
    setPrefs((p) => {
      const next: Prefs = { ...p, ...patch };
      if (patch.character && femaleLibraryId(patch.character)) next.lastFemale = patch.character;
      savePrefs(next);
      return next;
    });
  };
  return [prefs, update, ready];
}
