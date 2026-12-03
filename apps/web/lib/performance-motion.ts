// Performance body motion map (t725-729 + measured BPM + lib_C* wiring).
// Pure data — no audio, no DOM.
//
// Beat match: mixer timeScale = clamp(trackBpm / clipBpm, 0.65, 1.45).
// Track BPM prefers measuredBpm(clipId) from scripts/estimate-audio-bpm.py;
// falls back to STYLE_BPM when confidence was too low.
// Authored reference BPMs: Dance VRMA ~100, Sing ~90, GentleSway (C112) ~72.
// Plant-feet shortlist (local VRMA as lib_C### when converted; interim Mixamo-
// class remotes in CompanionCanvas for C03/C61/C62/C110):
//   Sing/perform: C116 HypeMan, C117 DJ, C128 DJ02
//   Dance: C112 GentleSway, C113 DancingMedium, C114 DancingParty, C110 Twist,
//          C118 ClubDancer01, C03 Dance_Loop; also C111 Robot, C119/C124,
//          C60-62 Jazz/HipHop/Salsa, C09 KayKit
//   Shapeweld genre bodies (r2026-12-02.355): C156 Samba ~120,
//          C157 WaveDance ~104, C158 Uprock ~112, C159 Breakdance ~132
// Soft/ballad → C112 (+ mic); upbeat/party → C114/C118; DJ → C117/C128/C116;
// twist → C110; robot → C111; jazz/hiphop/salsa → C60/61/62; generic → C03/C113.
// Genre asks the old router could not reach: samba/latin → C156, mid-tempo /
// synthwave / wave → C157, breakbeat/uprock → C158, breakdance/hype → C159.
// C160 ShapeweldBashful is a quiet planted STAND, not a dance — it is routed by
// chat-auto-idle's shy bucket, never by this song→dance map.
// Deliberately NOT auto-selected (r2026-12-02.361): C144 sitting club dance,
// C115/C145 drink-in-hand looks, C129 Bouncer02. They ship as catalogue rows
// (#175-#178) so the owner can pin them, but their prop/sitting pose is
// look-specific — mapping a soft ballad to a drink clip would read wrong.
// See public/models/anims/DEFERRED_DANCE_VRMA.md for FBX→VRMA remaining IDs.

import { measuredBpm } from './measured-bpm';

export type MotionFamily = 'sing' | 'dance';

export type MotionTag =
  | 'C112' | 'C113' | 'C114' | 'C110' | 'C118'
  | 'C117' | 'C128' | 'C116' | 'C111'
  | 'C03' | 'C60' | 'C61' | 'C62' | 'C09' | 'C119' | 'C124'
  | 'C125' | 'C126' | 'C127'
  | 'C156' | 'C157' | 'C158' | 'C159'
  | 'generic-sing' | 'generic-dance';

export interface PerfMotionProfile {
  tag: MotionTag;
  label: string;
  /** track BPM (measured when available, else style default) */
  bpm: number;
  /** true when bpm came from measured-bpm map */
  bpmMeasured: boolean;
  /** authored loop BPM for the body clip currently assumed (fallback Dance/Sing) */
  clipBpm: number;
  /** authored BPM for preferred lib_C* when that clip is the one playing */
  preferredClipBpm: number;
  /** mixer timeScale vs fallback clipBpm (canvas recomputes if preferred loads) */
  timeScale: number;
  /** preferred VRMA ids when shipped / interim-loaded under models/anims or remote */
  preferredClipIds: readonly string[];
  /** mixer clip names already loaded today */
  fallbackClipIds: readonly string[];
}

/** Style → estimated BPM (sensible defaults; used when measured BPM missing). */
export const STYLE_BPM: Readonly<Record<string, number>> = {
  'soft ballad': 72,
  chill: 84,
  'cute bounce': 108,
  'cute tease': 100,
  'cheerful pop': 118,
  'upbeat dance': 126,
  'opera aria': 76,
  'opera ensemble': 80,
  'opera toast': 112,
  'folk choral': 88,
  // MusicStyleId priors for stream beds whose audio never reaches WebAudio
  // (CORS / hotlink rules). These are style estimates, never claimed as a
  // measured tempo or an onset lock.
  pop: 112,
  jazz: 90,
  hiphop: 96,
  electronic: 124,
  lofi: 76,
  dance: 126,
  cute: 108,
  rock: 118,
  ballad: 68,
  cantopop: 104,
  jpop: 128,
  uspop: 112,
  // Shapeweld genre asks (r2026-12-02.355). These are honest style tempos for
  // the *track*, so mixer timeScale lands near 1 on each clip's authored rate:
  // samba is genuinely fast (counted ~100–120 in 2/4), breakdance is the
  // fastest floor work here, uprock/wave are mid-tempo.
  'latin samba': 120,
  'mid-tempo wave': 104,
  'breakbeat street': 112,
  'hype breakdance': 132,
};

export const PERF_MOTION_TAG_LABELS: Record<MotionTag, string> = {
  C112: 'GentleSway',
  C113: 'DancingMedium',
  C114: 'DancingParty',
  C110: 'DoTheTwist',
  C118: 'ClubDancer01',
  C117: 'DJ',
  C128: 'DJ02',
  C116: 'HypeMan',
  C111: 'DoTheRobot',
  C03: 'Dance_Loop',
  C60: 'JazzDancing',
  C61: 'HipHopDancing',
  C62: 'SalsaDancing',
  C09: 'KayKit',
  C119: 'ClubDancer02',
  C124: 'ClubDancer05',
  C125: 'BreakdanceFootwork1',
  C126: 'BreakdanceFootwork2',
  C127: 'RumbaDancing',
  C156: 'ShapeweldSamba',
  C157: 'ShapeweldWaveDance',
  C158: 'ShapeweldUprock',
  C159: 'ShapeweldBreakdance',
  'generic-sing': 'Sing',
  'generic-dance': 'Dance',
};

export const PERF_MOTION_TAGS = Object.keys(PERF_MOTION_TAG_LABELS) as MotionTag[];

/** Authored BPM for the preferred shortlist tag (when that VRMA is used). */
const TAG_CLIP_BPM: Partial<Record<MotionTag, number>> = {
  C112: 72,
  C113: 100,
  C114: 120,
  C110: 110,
  C118: 124,
  C117: 120,
  C128: 120,
  C116: 118,
  C111: 100,
  C03: 100,
  C60: 96,
  C61: 108,
  C62: 100,
  C09: 100,
  C119: 118,
  C124: 118,
  C125: 112,
  C126: 112,
  C127: 96,
  // Shapeweld genre bodies: authored loop rates (Samba is fast, Breakdance the
  // fastest — do not inherit the ~100 Dance VRMA default).
  C156: 120,
  C157: 104,
  C158: 112,
  C159: 132,
  'generic-sing': 90,
  'generic-dance': 100,
};

const PREFERRED: Partial<Record<MotionTag, readonly string[]>> = {
  C112: ['lib_C112', 'Sing'],
  // Prefer clips that carry real hip+leg keys so feet free with the beat.
  C113: ['lib_C61', 'lib_C03', 'lib_C113', 'Dance'],
  C114: ['lib_C03', 'lib_C61', 'lib_C114', 'lib_C118', 'Dance'],
  C110: ['lib_C110', 'Dance'],
  C118: ['lib_C118', 'lib_C114', 'lib_C03', 'Dance'],
  C117: ['lib_C117', 'lib_C128', 'lib_C116', 'Sing'],
  C128: ['lib_C128', 'lib_C117', 'lib_C116', 'Sing'],
  C116: ['lib_C116', 'lib_C117', 'lib_C128', 'Sing'],
  C111: ['lib_C111', 'Dance'],
  C03: ['lib_C03', 'lib_C61', 'lib_C113', 'Dance'],
  C60: ['lib_C60', 'Dance'],
  C61: ['lib_C61', 'lib_C03', 'lib_C125', 'Dance'],
  C62: ['lib_C62', 'lib_C127', 'Dance'],
  C09: ['lib_C09', 'Dance'],
  C119: ['lib_C119', 'lib_C118', 'Dance'],
  C124: ['lib_C124', 'lib_C118', 'Dance'],
  C125: ['lib_C125', 'lib_C61', 'Dance'],
  C126: ['lib_C126', 'lib_C125', 'Dance'],
  C127: ['lib_C127', 'lib_C62', 'Dance'],
  // Shapeweld genre bodies lead their own bucket so they are reachable; each
  // chain then falls back to the proven leggy clips, never to a plant-only id.
  C156: ['lib_C156', 'lib_C62', 'lib_C127', 'Dance'],
  C157: ['lib_C157', 'lib_C112', 'lib_C03', 'Dance'],
  C158: ['lib_C158', 'lib_C61', 'lib_C03', 'Dance'],
  C159: ['lib_C159', 'lib_C125', 'lib_C61', 'Dance'],
  // Always have a real singing / dancing body clip in the preferred chain.
  'generic-sing': ['Sing', 'lib_C116', 'lib_C112', 'lib_C117'],
  'generic-dance': ['Dance', 'lib_C61', 'lib_C03', 'lib_C113'],
};

export function estimateBpm(style: string, _clipId?: string): number {
  const s = style.trim().toLowerCase();
  if (STYLE_BPM[s] != null) return STYLE_BPM[s]!;
  const keys = Object.keys(STYLE_BPM).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (s.includes(k)) return STYLE_BPM[k]!;
  }
  return 100;
}

/** Prefer measured track BPM; else style default. */
export function trackBpmFor(style: string, clipId?: string): { bpm: number; measured: boolean } {
  if (clipId) {
    const m = measuredBpm(clipId);
    if (m != null) return { bpm: m, measured: true };
  }
  return { bpm: estimateBpm(style, clipId), measured: false };
}

export function motionTagFor(
  style: string,
  kind: 'song' | 'dance',
  clipId?: string,
): MotionTag {
  const s = style.trim().toLowerCase();
  const cid = (clipId ?? '').toLowerCase();

  if (cid.includes('8bit-disco') || cid.includes('8-bit-disco')) return 'C116';
  if (cid.includes('disco')) return 'C128';
  if (/\bdj\b/.test(cid) || cid.includes('-dj') || cid.startsWith('dj')) return 'C117';
  if (cid.includes('twist')) return 'C110';
  if (cid.includes('robot')) return 'C111';
  if (cid.includes('jazz')) return 'C60';
  if (cid.includes('hiphop') || cid.includes('hip-hop')) return 'C61';
  // Shapeweld bodies lead their own genre before the generic Latin / footwork
  // catch-alls (C62 salsa family, C125 breakdance-footwork).
  if (cid.includes('samba')) return 'C156';
  if (cid.includes('wavedance') || cid.includes('wave-dance') || cid.includes('wave_dance')) return 'C157';
  if (cid.includes('uprock') || cid.includes('breakbeat') || cid.includes('break-beat')) return 'C158';
  // Footwork ids are the older C125/C126 breakdance-footwork bodies.
  if (cid.includes('footwork')) return 'C125';
  if (cid.includes('breakdance')) return 'C159';
  if (cid.includes('salsa') || cid.includes('rumba')) return 'C62';
  if (cid.includes('kaykit')) return 'C09';
  if (cid.includes('club')) return 'C118';

  if (s.includes('soft ballad') || s === 'ballad') return 'C112';
  // Party / club stays C114; generic upbeat prefers hip-hop legs (C61).
  if (s.includes('club') || s.includes('party')) return 'C118';
  if (s.includes('upbeat dance') || s.includes('upbeat')) return 'C114';
  if (s.includes('cheerful pop')) return 'C61';
  if (s.includes('cute bounce') || s.includes('cute tease')) return 'C113';
  if (s.includes('chill')) return 'C112';
  if (s.includes('twist')) return 'C110';
  if (s.includes('robot')) return 'C111';
  if (s.includes('jazz')) return 'C60';
  if (s.includes('hiphop') || s.includes('hip-hop')) return 'C61';
  // Shapeweld genre buckets (r2026-12-02.355). chat-auto-idle asks for these
  // explicit style strings; order matters — samba before the salsa family and
  // breakdance before the loose 'break' → C125 footwork catch below.
  if (s.includes('samba') || s.includes('森巴') || s.includes('桑巴') || s.includes('latin')) return 'C156';
  if (s.includes('uprock') || s.includes('breakbeat') || s.includes('street dance')) return 'C158';
  // Footwork styles keep the older C125 body; only bare breakdance → C159.
  if (s.includes('footwork')) return 'C125';
  if (s.includes('breakdance') || s.includes('b-boy') || s.includes('hype')) return 'C159';
  if (
    s.includes('wave dance') || s.includes('wavedance')
    || s.includes('mid-tempo') || s.includes('midtempo') || s.includes('synthwave')
  ) return 'C157';
  if (s.includes('salsa') || s.includes('rumba')) return 'C62';
  if (s.includes('break')) return 'C125';
  if (s.includes('kaykit')) return 'C09';
  if (s.includes('opera') || s.includes('folk choral')) {
    return kind === 'song' ? 'C116' : 'C113';
  }

  if (kind === 'song') return 'generic-sing';
  // Default dance: hip-hop with real leg motion (BPM-scaled in canvas).
  return 'C61';
}

export function timeScaleForBpm(bpm: number, clipBpm: number): number {
  const denom = clipBpm > 0 ? clipBpm : 100;
  const raw = bpm / denom;
  const clamped = Math.min(1.45, Math.max(0.65, raw));
  return Math.round(clamped * 1000) / 1000;
}

/**
 * Resolve motion for a performance clip.
 * Until Rokoko VRMAs ship, mixer often uses Dance/Sing; interim Mixamo-class
 * remotes may fill lib_C03 / lib_C61 / lib_C62 / lib_C110. timeScale uses
 * fallback clip BPM; CompanionCanvas recomputes when a preferred clip plays.
 */
export interface ResolvePerfMotionOpts {
  /** Owner-enabled / pinned dance VRMA ids — win over style tag mapping. */
  ownerDanceClips?: readonly string[];
  /** Owner-enabled / pinned sing VRMA ids — win over style tag mapping. */
  ownerSingClips?: readonly string[];
}

function mergeOwnerDanceClips(
  base: readonly string[],
  owner?: readonly string[],
): readonly string[] {
  if (!owner?.length) return base;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of owner) {
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  for (const id of base) {
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function resolvePerfMotion(
  clip: {
    id: string;
    kind: 'song' | 'dance';
    style: string;
  },
  opts?: ResolvePerfMotionOpts,
): PerfMotionProfile {
  const tag = motionTagFor(clip.style, clip.kind, clip.id);
  const { bpm, measured } = trackBpmFor(clip.style, clip.id);
  const clipBpm = clip.kind === 'dance' ? 100 : 90;
  const preferredClipBpm = clipBpmForTag(tag);
  const timeScale = timeScaleForBpm(bpm, clipBpm);
  let preferredClipIds = PREFERRED[tag] ?? (tag.startsWith('C') ? [`lib_${tag}`] : []);
  // Fallbacks always include the classic Sing/Dance VRMAs plus a leggy lib_C*
  // so a missing preferred file never leaves the body in idle/T-pose.
  let fallbackClipIds: readonly string[] = clip.kind === 'song'
    ? ['Sing', 'lib_C116', 'lib_C112', 'Dance']
    : ['Dance', 'lib_C61', 'lib_C03', 'lib_C113'];
  if (clip.kind === 'dance' && opts?.ownerDanceClips?.length) {
    preferredClipIds = mergeOwnerDanceClips(preferredClipIds, opts.ownerDanceClips);
    fallbackClipIds = mergeOwnerDanceClips(fallbackClipIds, opts.ownerDanceClips);
  }
  if (clip.kind === 'song' && opts?.ownerSingClips?.length) {
    preferredClipIds = mergeOwnerDanceClips(preferredClipIds, opts.ownerSingClips);
    fallbackClipIds = mergeOwnerDanceClips(fallbackClipIds, opts.ownerSingClips);
  }
  return {
    tag,
    label: PERF_MOTION_TAG_LABELS[tag] ?? tag,
    bpm,
    bpmMeasured: measured,
    clipBpm,
    preferredClipBpm,
    timeScale,
    preferredClipIds,
    fallbackClipIds,
  };
}

/** Documented tag→clip BPM (for tests / when preferred VRMAs load). */
export function clipBpmForTag(tag: MotionTag): number {
  return TAG_CLIP_BPM[tag] ?? (tag === 'generic-sing' ? 90 : 100);
}

/** Recompute mixer timeScale for the clip that actually played. */
export function timeScaleForProfile(
  profile: PerfMotionProfile,
  playingClipId: string,
): number {
  const usePreferred =
    playingClipId.startsWith('lib_') ||
    profile.preferredClipIds.includes(playingClipId);
  const clipBpm = usePreferred ? profile.preferredClipBpm : profile.clipBpm;
  return timeScaleForBpm(profile.bpm, clipBpm);
}

/**
 * Looping sing/dance VRMA start time (seconds) locked to the live library bed.
 * `timeScale` is the mixer rate already matched to track BPM (see timeScaleForBpm).
 */
export function beatAlignedVrmaTime(
  bedPlaybackSec: number,
  clipDurationSec: number,
  timeScale: number,
): number {
  if (!Number.isFinite(bedPlaybackSec) || bedPlaybackSec < 0) return 0;
  if (!Number.isFinite(clipDurationSec) || clipDurationSec <= 0) return 0;
  const scale = Number.isFinite(timeScale) && timeScale > 0 ? timeScale : 1;
  const raw = (bedPlaybackSec * scale) % clipDurationSec;
  return raw < 0 ? raw + clipDurationSec : raw;
}
