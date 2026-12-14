// What the voice picker is allowed to offer.
//
// The picker used to render 58 "Edge neural" buttons per language plus a grid
// of engines that were never bundled. Every one of those buttons played the
// SAME audio: the Edge read-aloud endpoint refuses this app's client token, so
// each tap fell through to the Google Translate MP3 tier, which accepts only a
// language code (`tl`) and has no voice-id parameter at all. Ten buttons, one
// sound — exactly what got reported.
//
// So this module answers one question honestly: which engines can produce a
// DIFFERENT sound on this device today? Nothing is listed here on faith; each
// verdict below names the check that produced it.
//
// The one live free engine is Google Translate's `translate_tts` endpoint. It
// has no voice parameter, but it DOES have genuinely different voices behind
// different `tl` codes — different speakers, not just a different rate. Those
// are the only real choices left, so they are the only buttons.
//
// GENDER TRUTH (owner 2026-11-23): every one of those Google speakers is
// FEMALE. The app used to ship "male" buttons over the same female MP3 with
// preservesPitch=false and playbackRate=0.64. That is not a male voice; it is
// a pitched-down woman, and it is what the owner reported. There are no male
// gTTS choices any more, and no pitch reshaping. A real male option needs a
// real source — which now exists: Edge neural voices through the TTS relay
// (RELAY_MALE_SEEDS below, a different engine, never a label on this one).

import type { StrKey } from './prefs';
import {
  VOICE_CATALOG,
  isFemaleNeuralVoice,
  // J-127's taste hold-back (Cantonese female 2 kept but never a default) must
  // survive J-128's widening: the library appends speakers, it never
  // re-defaults a held-back one.
  isHeldBackEdgeVoice,
  isMaleNeuralVoice,
  type VoiceLocale,
} from './voice-catalog';
import type { GttsPitchTier } from './gtts-timbre';
import { edgeEndpointsDead, getTtsProxy } from './edge-tts';
import {
  addNextVoiceExtra,
  extraVoiceById,
  loadVoiceExtras,
  remainingVoiceAddCount,
  type ExtraRoom,
} from './voice-extras';
import { VOICE_PICKER_PER_GENDER } from './voice-picker-policy';
import { VOICE_LIBRARY } from './voice-library';

/**
 * Selectable pitch personas. The free tier no longer reshapes pitch (owner
 * directive 2026-11-23: original TTS audio only), so there is exactly one
 * persona. The type keeps `deep|bright` for legacy pins and the future Edge
 * tier, but no shipping button claims them any more.
 */
export const VOICE_PITCH_TIERS: readonly GttsPitchTier[] = ['mid'];

export function voiceChoiceId(
  tl: string,
  gender: 'female' | 'male',
  pitchTier: GttsPitchTier,
): string {
  return `gtts:${tl}:${gender === 'male' ? 'm' : 'f'}:${pitchTier}`;
}

export type EngineStatus =
  /** Reachable now and produces its own voice. */
  | 'works'
  /** Endpoint refuses this app, so picking it silently yields a fallback. */
  | 'dead'
  /** Catalogued but no weights/runtime in this repo — nothing can play. */
  | 'not-bundled'
  /** speechSynthesis: real OS voices on desktop, muted by the iOS silent switch. */
  | 'browser'
  /** Works, but only after the user supplies their own key/URL in Settings. */
  | 'gated';

export interface EngineVerdict {
  engine: string;
  status: EngineStatus;
  /** How this was established, so the next reader does not have to re-probe. */
  evidence: string;
  /** Which languages it could speak. */
  locales: readonly VoiceLocale[];
}

export const ALL_LOCALES: readonly VoiceLocale[] = ['yue', 'zh', 'ja', 'en'];

/**
 * The picker ceiling: three distinct speakers per gender per language. See
 * lib/voice-picker-policy.ts for the owner's words and the catalogue ceiling.
 * Re-exported here because this module owns the shipping grid.
 */
export { VOICE_PICKER_PER_GENDER };

/**
 * The audit. `probe-voices` and `probe-edge` under `scripts/` re-run the two
 * network checks; everything else is decided by what is committed here.
 */
export const ENGINE_VERDICTS: readonly EngineVerdict[] = [
  {
    engine: 'gtts',
    status: 'works',
    locales: ALL_LOCALES,
    evidence:
      'GET translate.google.com/translate_tts with client=tw-ob answers 200 audio/mpeg. Voice is chosen by `tl` only; voice/name/speaker params return byte-identical audio. CAVEAT (measured in a browser 2026-11-23): the SAME url returns 404 text/html as soon as a `Referer` is present, identically for yue/zh-CN/zh-HK/ja/en-US, so every browser that sends one with a media load (desktop Chrome/Edge/Firefox, Android Chrome) gets MediaError 4. The audition path therefore must end in the device voice (lib/voice-audition.ts); gTTS stays the first hop for Safari and for a user-supplied proxy.',
  },
  {
    engine: 'edge',
    status: 'dead',
    locales: ALL_LOCALES,
    evidence:
      'readaloud WSS upgrade answers 403 with the published client token and Sec-MS-GEC, 401 without it. voices/list still 200s, so only synthesis is refused. 58 catalog buttons all collapsed here.',
  },
  {
    engine: 'speech',
    status: 'browser',
    locales: ALL_LOCALES,
    evidence:
      'speechSynthesis: distinct installed OS voices on desktop; muted by the iOS hardware silent switch and empty on some devices, which is why it is the last hop.',
  },
  {
    engine: 'openai',
    status: 'gated',
    locales: ALL_LOCALES,
    evidence:
      'gpt-4o-mini-tts with coral/marin/shimmer/ash/alloy/echo. Needs a user key plus a relay (api.openai.com refuses browser CORS). Off by default.',
  },
  {
    engine: 'kokoro',
    status: 'not-bundled',
    locales: ['en', 'zh'],
    evidence:
      'Apache-2.0 weights and a runtime are not in this repo. No keyless CORS-reachable yue endpoint; HF inference needs a key and is not browser-CORS for live TTS.',
  },
  {
    engine: 'piper',
    status: 'not-bundled',
    locales: ['en', 'zh', 'ja'],
    evidence:
      'ONNX voices are not in this repo and nothing downloads them. Piper has no verified free keyless Cantonese (yue) voice reachable from the browser without a host.',
  },
  {
    engine: 'melotts',
    status: 'not-bundled',
    locales: ['en', 'zh', 'ja'],
    evidence: 'No weights, no Python runtime in the web bundle.',
  },
  {
    engine: 'bark',
    status: 'not-bundled',
    locales: ['en'],
    evidence: 'Too slow for live use even when hosted; not in this repo.',
  },
  {
    engine: 'canto-nano',
    status: 'not-bundled',
    locales: ['yue'],
    evidence: 'cantoNanoAvailable() is hard-coded false; speakCantoNano() rejects.',
  },
  {
    engine: 'silencio2',
    status: 'not-bundled',
    locales: ['en'],
    evidence: 'EN-only CPU sidecar stub for /en-sfx-ab. Not bundled, flag default off.',
  },
  {
    engine: 'chatterbox-turbo',
    status: 'not-bundled',
    locales: ['en'],
    evidence: 'EN-only CPU sidecar stub for /en-sfx-ab. Not bundled, flag default off.',
  },
  {
    engine: 'vui-nano',
    status: 'not-bundled',
    locales: ['en'],
    evidence: 'EN-only CPU sidecar stub for /en-sfx-ab. Not bundled, flag default off.',
  },
  {
    engine: 'lure-tts',
    status: 'not-bundled',
    locales: ['en'],
    evidence: 'EN-only optional sidecar stub. Not bundled; may SKIP even when hosted.',
  },
];

const BY_ENGINE = new Map(ENGINE_VERDICTS.map((v) => [v.engine, v]));

export function engineStatus(engine: string): EngineStatus | null {
  return BY_ENGINE.get(engine)?.status ?? null;
}

/** Engines that may be offered as a button right now. */
export function engineIsOffered(engine: string): boolean {
  return engineStatus(engine) === 'works';
}

/**
 * Engines that are catalogued but cannot be a button. Exported so the UI can
 * say why the list is short instead of just showing fewer things.
 */
export function hiddenEngines(): readonly EngineVerdict[] {
  return ENGINE_VERDICTS.filter((v) => v.status !== 'works');
}

// ---------------------------------------------------------------------------
// Real, audibly distinct voices.
// ---------------------------------------------------------------------------

export interface VoiceChoice {
  /** Stable pin/picker id (`gtts:<tl>:<f|m>:<deep|mid|bright>` or `edge:<short name>`). */
  id: string;
  locale: VoiceLocale;
  /**
   * `gtts` = Google Translate MP3 (one speaker per `tl`, all female).
   * `edge` = Microsoft Edge neural synthesis carried by the TTS relay; the
   * speaker is named by `edgeVoiceId`, not by `tl`.
   */
  engine: 'gtts' | 'edge';
  /**
   * Google Translate `tl` — the ONLY handle on a gTTS voice: the endpoint has
   * no voice-id parameter, so the region code IS the speaker. For an `edge`
   * choice this is the language default, used only if a caller needs a gTTS
   * fallback (a male button must never take that fallback).
   */
  tl: string;
  /**
   * Edge neural short name this button ALSO stands for, e.g.
   * `zh-HK-WanLungNeural`.
   *
   * Every button carries one, gTTS buttons included. The hosted Edge tier is
   * the audible tier on desktop (Google's MP3 answers 404 to a Referer), so a
   * button whose Edge id is missing would resolve through `edgeVoiceIdForTier`
   * — one id per (locale, gender) — and every button in that language would
   * sound identical. That is the owner's "many buttons, one voice" report.
   * One button → one Edge id, always. Verified through the relay on 2026-11-29.
   */
  edgeVoiceId?: string;
  /**
   * ACTUAL gender of the speaker behind `tl`, not a delivery style.
   *
   * Google Translate's `translate_tts` endpoint has one fixed speaker per
   * language code and every code this app ships is female. So every shipping
   * choice here is `female`. The field stays because the UI label and the
   * gender-truth audit (tests/voice-gender-truth.test.ts) need to compare the
   * label against the source; it must never be set to `male` unless a
   * genuinely male source is wired up.
   */
  deliveryGender: 'female' | 'male';
  /**
   * Pitch persona. Only `mid` ships now — the MP3 is played unprocessed, so
   * deep/bright buttons would be three identical buttons with different
   * labels. Kept for legacy pin resolution.
   */
  pitchTier: GttsPitchTier;
  /** Localized region label, e.g. "UK English". */
  labelKey: StrKey;
  /**
   * Speaker name (a proper noun, never translated) when the localized region
   * label cannot tell two buttons apart. The 2026-12-13 library widening adds
   * many same-region speakers (six US English women, for example), so the rail
   * and the picker print `label` when it is present and fall back to
   * `labelKey` otherwise. The NUMBER is still the primary handle.
   */
  label?: string;
  /** 1-based position inside the language. */
  n: number;
}

interface VoiceSeed {
  locale: VoiceLocale;
  tl: string;
  /** Source gender. Every gTTS `tl` this app ships is female — see below. */
  deliveryGender: 'female';
  labelKey: StrKey;
  /**
   * The Edge voice this one button also names. Distinct per button inside a
   * locale (see {@link VoiceChoice.edgeVoiceId}); the hosted Edge tier uses it
   * verbatim, so two buttons can never collapse onto one neural speaker.
   */
  edgeVoiceId: string;
}

/**
 * Distinct Google `tl` speakers, measured with four sentences:
 *
 *   en  → {en-US, en-PH, en-CA} {en-GB, en-IE, en-ZA, en-SG, en-HK,
 *          en-KE, en-TZ} {en-AU, en-NZ} {en-IN} {en-NG}
 *   zh  → {zh-CN, zh-HK} {zh-TW}   (zh-HK is the zh-CN MP3 — see below)
 *   ja  → {ja, ja-JP}
 *   yue → {yue} and the Mandarin buckets, which mispronounce Cantonese
 *
 * zh-HK IS NOT A THIRD MANDARIN SPEAKER — measured 2026-12-01, re-measured
 * 2026-12-01 before this change. Fetching the same sentence at tl=zh-CN and
 * tl=zh-HK returns the SAME MP3 (19008 B, md5 5E7BAF4BA011…), while tl=zh-TW
 * is a genuinely different take (18240 B, md5 48C18F796972…). Repeated runs
 * show the endpoint itself re-encodes the same speaker on a fresh request
 * (two zh-CN fetches can differ byte-wise), but in every run zh-HK matched one
 * of the zh-CN takes and zh-TW never did. `tl=zh` was NOT stable across four
 * sentences and repeated runs either, so it is not a verified distinct tier
 * and is not offered. Mandarin therefore ships TWO distinct females on gTTS:
 * zh-CN and zh-TW. Do not re-add zh-HK as a Mandarin female: it is a
 * Cantonese region tag, and the owner heard two buttons with one sound.
 *
 * Every one of those speakers is FEMALE. The endpoint has no voice-id
 * parameter, so a "male" seed here was the same woman with
 * preservesPitch=false and playbackRate=0.64 — which is exactly the
 * "male voice is female" report the owner raised. There are no male gTTS
 * seeds; the relay male list below is a different ENGINE (Edge), not a gender
 * label on these Google speakers.
 *
 * ONE SEED PER DISTINCT BUTTON — owner decision 2026-12-01: "trim: A, but no
 * repeat the same voice please." Three per gender per language, pairwise
 * distinct by resolved neural id (see VOICE_PICKER_PER_GENDER). Three female
 * buttons per language where the pool has three, otherwise the pool's real
 * ceiling:
 *
 *   yue  HiuMaan  Cantonese, calmer register   (yue)
 *        HiuGaai  Cantonese, brighter register  (yue-HK tag)
 *   zh   Xiaoxiao Mainland standard  (zh-CN)
 *        HsiaoChen Taiwan             (zh-TW)
 *   ja   Nanami   the only Japanese female the free read-aloud pool serves
 *   en   Jenny    US
 *        Sonia    UK
 *        Natasha  Australia
 *
 * 2026-12-02 (reachability): Cantonese was down to ONE reachable female because
 * the picker's second Edge id had been removed with the second button. The
 * catalogue always had HiuGaai; the picker did not, so every yue female tap
 * resolved to HiuMaan. HiuGaai is restored as a shipping id and is a genuinely
 * different speaker on the neural tier (probed 2026-12-02 through the voice
 * proxy: 28 944 vs 34 272 bytes, different hashes). Japanese stays at ONE
 * female because the pool REFUSES a second: `ja-JP-AoiNeural` and
 * `ja-JP-MayuNeural` answer `upstream closed 1007: Unsupported voice` (502)
 * while Nanami and Keita answer 200 in the same run. Shipping them would be a
 * second label over Nanami's audio — the exact bug this file exists to stop.
 * The invariant is unchanged: one button = one Edge id, and a tap applies to
 * the NEXT reply (the utterance pin), never mid-line.
 *
 * The gTTS fallback caveat is honest and unavoidable: `tl=yue` and `tl=yue-HK`
 * return the same MP3. The two Cantonese voices differ on the Edge/relay tier,
 * which is the audible tier on desktop and Android. On the Google tier alone
 * those buttons collapse; that is a limit of the free MP3 endpoint, not of the
 * picker.
 */
const VOICE_SEEDS: readonly VoiceSeed[] = [
  // One seed = one button = one Edge id. Every id below is a shipping Edge
  // voice (see voice-catalog.ts) so `resolveEdgeVoice` pins it verbatim.
  //
  // Cantonese: the two Edge females are two real speakers even though the
  // Google fallback for `yue` and `yue-HK` is one woman. Keeping HiuGaai is
  // what makes a female pick audible on the neural tier; deleting it was the
  // "all female voices sound the same" bug.
  { locale: 'yue', tl: 'yue', deliveryGender: 'female', labelKey: 'voiceRegionCantonese', edgeVoiceId: 'zh-HK-HiuMaanNeural' },
  { locale: 'yue', tl: 'yue-HK', deliveryGender: 'female', labelKey: 'voiceRegionCantoneseBright', edgeVoiceId: 'zh-HK-HiuGaaiNeural' },

  // TWO Mandarin females, because gTTS really has two: zh-CN and zh-TW.
  // zh-HK was here as "Hong Kong Mandarin" and is the SAME speaker as zh-CN on
  // this endpoint (measured above) — the owner's "all female voices sound the
  // same in Mandarin". It is also Cantonese, not a third Mandarin speaker.
  { locale: 'zh', tl: 'zh-CN', deliveryGender: 'female', labelKey: 'voiceRegionMandarin', edgeVoiceId: 'zh-CN-XiaoxiaoNeural' },
  { locale: 'zh', tl: 'zh-TW', deliveryGender: 'female', labelKey: 'voiceRegionTaiwan', edgeVoiceId: 'zh-TW-HsiaoChenNeural' },

  // Japanese: ONE Google `tl` and ONE reachable Edge female. Aoi/Mayu answer
  // 502 "Unsupported voice" on the free read-aloud pool (probed 2026-12-02;
  // Nanami/Keita answered 200 in the same run), so they are not buttons.
  { locale: 'ja', tl: 'ja', deliveryGender: 'female', labelKey: 'voiceRegionJapanese', edgeVoiceId: 'ja-JP-NanamiNeural' },

  { locale: 'en', tl: 'en-US', deliveryGender: 'female', labelKey: 'voiceRegionUs', edgeVoiceId: 'en-US-JennyNeural' },
  { locale: 'en', tl: 'en-GB', deliveryGender: 'female', labelKey: 'voiceRegionUk', edgeVoiceId: 'en-GB-SoniaNeural' },
  { locale: 'en', tl: 'en-AU', deliveryGender: 'female', labelKey: 'voiceRegionAu', edgeVoiceId: 'en-AU-NatashaNeural' },
];

function expandSeeds(seeds: readonly VoiceSeed[]): VoiceChoice[] {
  const counts: Partial<Record<VoiceLocale, number>> = {};
  const out: VoiceChoice[] = [];
  for (const seed of seeds) {
    for (const pitchTier of VOICE_PITCH_TIERS) {
      const n = (counts[seed.locale] ?? 0) + 1;
      counts[seed.locale] = n;
      out.push({
        id: voiceChoiceId(seed.tl, seed.deliveryGender, pitchTier),
        locale: seed.locale,
        engine: 'gtts',
        tl: seed.tl,
        edgeVoiceId: seed.edgeVoiceId,
        deliveryGender: seed.deliveryGender,
        pitchTier,
        labelKey: seed.labelKey,
        n,
      });
    }
  }
  return out;
}

export const VOICE_CHOICES: readonly VoiceChoice[] = expandSeeds(VOICE_SEEDS);

/**
 * HELD BACK — kept in the library, not used by default (owner 2026-12-13, J-127).
 *
 *   「I find out cantonese female voice 2 is sound too old, better not use it.
 *     keep it in library. we only use cantonese female voice 1 for now.」
 *
 * This is the ONE predicate for that decision, keyed on the Edge speaker so
 * every id that names a held-back voice is covered (the picker choice
 * `gtts:yue-HK:f:mid`, a stored pin, an explicit greeting id). A held-back
 * choice still RESOLVES and stays in the library; it is simply never a
 * default, and a stored pin on it is dropped rather than spoken
 * (`lib/voice-picks.ts`).
 */
export function voiceChoiceIsHeldBack(id: string | null | undefined): boolean {
  if (!id) return false;
  const resolved = resolveVoiceChoiceId(id);
  if (!resolved) return false;
  return isHeldBackEdgeVoice(VOICE_CHOICES.find((c) => c.id === resolved)?.edgeVoiceId);
}

// ---------------------------------------------------------------------------
// Edge neural MALE voices, carried by the TTS relay (restored 2026-11-25).
// ---------------------------------------------------------------------------
// Owner report 2026-11-25: "the male voice button are all gone."
//
// They were deleted on purpose in 5989fce0, and at the time that was right:
// the only "male" option was a Google MP3 with preservesPitch=false and
// playbackRate 0.64 — a pitched-down woman, not a man.
//
// What changed is the transport, not the label. The Cloudflare relay
// (server/amoji-proxy, DEFAULT_TTS_PROXY in lib/edge-tts.ts) now returns real
// neural audio, and these four ids were verified HTTP 200 audio/mpeg through
// it. So the male option comes back as what it actually is — a DIFFERENT
// ENGINE (Edge) — never as a relabelled Google speaker. All four are the
// 'mid' tier: one button per real male voice, no pitch clones.
//
// Owner's priority is WanLung, the Cantonese male, so he is first.

export interface RelayMaleSeed {
  locale: VoiceLocale;
  /** Real Edge neural short name, verified through the relay. */
  edgeVoiceId: string;
  labelKey: StrKey;
}

/** Fallback `tl` per language. Declared here because the male seeds below use it. */
const DEFAULT_TL: Record<VoiceLocale, string> = {
  yue: 'yue',
  zh: 'zh-CN',
  ja: 'ja',
  en: 'en-US',
};

// ---------------------------------------------------------------------------
// Edge neural FEMALE voices, carried by the TTS relay (2026-12-07).
// ---------------------------------------------------------------------------
// Why only one, and why here rather than in VOICE_SEEDS below:
//
// Mandarin already has TWO Google `tl` speakers — zh-CN and zh-TW — and those
// are the only two the MP3 endpoint really serves (zh-HK is the zh-CN MP3).
// Xiaoyi therefore cannot be a gTTS seed: `voiceChoiceId(tl, …)` would collide
// with Xiaoxiao's id, and a second label over `tl=zh-CN` is exactly the
// duplicate the owner heard three times (Bible rule 3).
//
// She IS a distinct EDGE speaker, verified through the relay on 2026-12-07:
// 21888 bytes / 3.648 s, 0.670 audibly apart from the zh-CN MP3 render in the
// committed fingerprint fixture. So she is modelled the same way the male relay
// voices already are: an `edge:` choice with her own id, not a Google row. The
// picker ceiling (3 per gender) has exactly one slot left in Mandarin because
// the gTTS grid stops at two.

export interface RelayFemaleSeed {
  locale: VoiceLocale;
  /** Real Edge neural short name, verified through the relay. */
  edgeVoiceId: string;
  labelKey: StrKey;
}

/**
 * Every FEMALE Edge voice the picker adds on the relay as a PRIMARY button,
 * per locale.
 *
 * HISTORY (kept): the 2026-12-07 audit found 41 relay-reachable ids with no
 * button and added only Xiaoyi, because the 3-per-gender trim was in force and
 * Mandarin 2F → 3F was the only gap. The three provincial/peer Mandarin women
 * (`zh-TW-HsiaoYuNeural`, `zh-CN-liaoning-XiaobeiNeural`,
 * `zh-CN-shaanxi-XiaoniNeural`) were declined then.
 *
 * AMENDED 2026-12-13 (J-128), owner verbatim: "yes, I would Like more choices,
 * please try to use the voices in our library first, we found alot in our
 * library". The 3-per-gender trim is no longer a cap: every real, servable
 * speaker in `VOICE_CATALOG` is offered, appended as a LIBRARY button (see
 * `relayLibrarySeeds` below). This primary list stays the six original seeds
 * (five male + Xiaoyi) so their numbers never move; the library appends after
 * them. The Rule-3 duplicate guard is unchanged and still binding.
 */
export const RELAY_FEMALE_SEEDS: readonly RelayFemaleSeed[] = [
  { locale: 'zh', edgeVoiceId: 'zh-CN-XiaoyiNeural', labelKey: 'voiceNeuralXiaoyi' },
];

/** Highest `#n` the shipping gTTS grid uses per language (numbering base). */
function shippingNumberMax(): Partial<Record<VoiceLocale, number>> {
  const counts: Partial<Record<VoiceLocale, number>> = {};
  for (const c of VOICE_CHOICES) {
    if (c.n > (counts[c.locale] ?? 0)) counts[c.locale] = c.n;
  }
  return counts;
}

/**
 * Relay female buttons, shaped like the male ones: numbered after that
 * language's gTTS females so `#3` in Mandarin is Xiaoyi, not a second copy of
 * `#1`. Gated on the CONFIGURED relay (not the breaker) for the same reason as
 * the males: a pin must keep its identity through a cooldown, and the chain
 * decides whether the speaker can be heard right now (Edge only — never gTTS).
 */
export function allRelayFemaleChoices(): readonly VoiceChoice[] {
  if (!edgeRelayConfigured()) return [];
  const counts = shippingNumberMax();
  return RELAY_FEMALE_SEEDS.map((seed) => {
    const n = (counts[seed.locale] ?? 0) + 1;
    counts[seed.locale] = n;
    return {
      id: edgeChoiceId(seed.edgeVoiceId),
      locale: seed.locale,
      engine: 'edge' as const,
      // Handle only; an edge choice is never spoken by the Google speaker.
      tl: DEFAULT_TL[seed.locale],
      edgeVoiceId: seed.edgeVoiceId,
      deliveryGender: 'female' as const,
      pitchTier: 'mid' as const,
      labelKey: seed.labelKey,
      n,
    };
  });
}

export function relayFemaleChoicesFor(locale: VoiceLocale): readonly VoiceChoice[] {
  return allRelayFemaleChoices().filter((c) => c.locale === locale);
}

export function relayFemaleChoiceById(id: string | null | undefined): VoiceChoice | undefined {
  if (!id) return undefined;
  return allRelayFemaleChoices().find((c) => c.id === id);
}

/** How many relay female buttons this language currently offers (0 when gated). */
export function relayFemaleCount(locale: VoiceLocale): number {
  return relayFemaleChoicesFor(locale).length;
}

/**
 * Every MALE Edge voice the free read-aloud pool serves, per locale — the
 * three-per-gender trim of owner 2026-12-01.
 *
 * SUPERSEDED IN PART, J-128 (owner 2026-12-13: "more choices … use the voices in
 * our library first"). These seeds stay the PRIMARY male buttons and keep their
 * numbers; the remaining servable male Edge rows are appended after them by
 * `relayLibrarySeeds()` below. Nothing here is removed or renumbered.
 *
 * The first seed of a locale is its default male (that is what
 * `maleEdgeVoiceIdFor` returns), so order is behaviour. The survivor rule is
 * one per accent/region, matching the female grid:
 *
 *   yue  WanLung      the only Cantonese male in the pool
 *   zh   Yunjian      sports/news energy
 *        Yunxi        warm conversational
 *        Yunyang      broadcast news
 *   ja   Keita        the only Japanese male in the pool
 *   en   Guy          US
 *        Ryan         UK
 *        William      Australia
 *
 * Limits stated plainly: Cantonese has exactly one male (WanLung) and
 * Japanese exactly one (Keita) — the pool lists no other synthesisable MALE
 * ids for those languages. zh-TW-YunJhe, ja-JP-Mayu/Aoi/Daichi/Naoki and the
 * *Multilingual* near-duplicates answer 502, so they are not seeds.
 * `voice-one-button-one-voice.test.ts` pins that refusal. (Aoi/Mayu are also
 * non-shipping FEMALE ids for the same reason — see the 2026-12-02 probe in
 * VOICE_SEEDS above.)
 */
export const RELAY_MALE_SEEDS: readonly RelayMaleSeed[] = [
  { locale: 'yue', edgeVoiceId: 'zh-HK-WanLungNeural', labelKey: 'voiceNeuralWanLung' },
  { locale: 'zh', edgeVoiceId: 'zh-CN-YunjianNeural', labelKey: 'voiceNeuralYunjian' },
  { locale: 'zh', edgeVoiceId: 'zh-CN-YunxiNeural', labelKey: 'voiceNeuralYunxi' },
  { locale: 'zh', edgeVoiceId: 'zh-CN-YunyangNeural', labelKey: 'voiceNeuralYunyang' },
  { locale: 'ja', edgeVoiceId: 'ja-JP-KeitaNeural', labelKey: 'voiceNeuralKeita' },
  { locale: 'en', edgeVoiceId: 'en-US-GuyNeural', labelKey: 'voiceNeuralGuy' },
  { locale: 'en', edgeVoiceId: 'en-GB-RyanNeural', labelKey: 'voiceNeuralRyan' },
  { locale: 'en', edgeVoiceId: 'en-AU-WilliamMultilingualNeural', labelKey: 'voiceRegionAu' },
];

/** Stable picker/pin id for an Edge neural voice. */
export function edgeChoiceId(edgeVoiceId: string): string {
  return `edge:${edgeVoiceId}`;
}

/**
 * True when an Edge relay can actually carry a neural voice: a proxy URL is
 * configured (built-in worker, a saved URL, or NEXT_PUBLIC_TTS_PROXY) AND the
 * endpoint breaker is not open. This is the SAME gate the player uses
 * (`getTtsProxy` / `edgeEndpointsDead` in lib/edge-tts.ts) — not a second,
 * invented notion of availability.
 *
 * A stored empty value is an explicit opt-out (it does not resurrect the
 * default). The direct read-aloud socket 403s this app, so with no relay there
 * is no Edge audio at all. When this is false the male seeds are still
 * RESOLVABLE (so a pin keeps its identity through a breaker cooldown) but the
 * picker gates the button on `maleChoiceUnavailableReason` — a male choice must
 * name the relay or a real device male voice, never a woman's Google speaker.
 */
export function edgeRelayAvailable(): boolean {
  try {
    if (edgeEndpointsDead()) return false;
    return edgeRelayConfigured();
  } catch {
    return false;
  }
}

/**
 * The relay is CONFIGURED — a proxy URL exists — regardless of the endpoint
 * breaker. Identity (which voice a choice names) must survive a 5-minute
 * breaker cooldown: gating `voiceChoiceById` on the breaker made a male pin
 * resolve to `undefined` mid-session, which (a) flipped the pin to the
 * companion's gender in `deliveryGenderForChoice`, and (b)
 * `voice-picks.sanitize` then deleted the pin from localStorage.
 *
 * UI availability still uses `edgeRelayAvailable()` (with the breaker); this
 * is only for "does this id name a real voice?".
 */
export function edgeRelayConfigured(): boolean {
  try {
    return getTtsProxy() !== null;
  } catch {
    return false;
  }
}

/**
 * Male buttons, numbered after that language's gTTS speakers so `#2` in
 * Cantonese is WanLung rather than a second copy of `#1`. Gate on the
 * CONFIGURED relay (not the breaker): the button is still a real voice during
 * a cooldown, and `maleChoiceUnavailableReason` decides whether it can speak
 * right now.
 */
export function allRelayMaleChoices(): readonly VoiceChoice[] {
  if (!edgeRelayConfigured()) return [];
  // Numbering continues after the gTTS grid AND the relay female button, so
  // `#n` stays unique inside a language (Mandarin: #1 #2 female, #3 Xiaoyi,
  // #4–#6 male).
  const counts = shippingNumberMax();
  for (const c of allRelayFemaleChoices()) {
    counts[c.locale] = Math.max(counts[c.locale] ?? 0, c.n);
  }
  return RELAY_MALE_SEEDS.map((seed) => {
    const n = (counts[seed.locale] ?? 0) + 1;
    counts[seed.locale] = n;
    return {
      id: edgeChoiceId(seed.edgeVoiceId),
      locale: seed.locale,
      engine: 'edge' as const,
      // Fallback handle only; a male button must never be spoken by gTTS.
      tl: DEFAULT_TL[seed.locale],
      edgeVoiceId: seed.edgeVoiceId,
      deliveryGender: 'male' as const,
      pitchTier: 'mid' as const,
      labelKey: seed.labelKey,
      n,
    };
  });
}

export function relayMaleChoicesFor(locale: VoiceLocale): readonly VoiceChoice[] {
  return allRelayMaleChoices().filter((c) => c.locale === locale);
}

export function relayMaleChoiceById(id: string | null | undefined): VoiceChoice | undefined {
  if (!id) return undefined;
  return allRelayMaleChoices().find((c) => c.id === id);
}

/** How many relay male buttons this language currently offers (0 when gated). */
export function relayMaleCount(locale: VoiceLocale): number {
  return relayMaleChoicesFor(locale).length;
}

// ---------------------------------------------------------------------------
// LIBRARY voices — every remaining servable Edge speaker in VOICE_CATALOG.
// ---------------------------------------------------------------------------
// Owner, 2026-12-13 (J-128), verbatim:
//
//   "yes, I would Like more choices, please try to use the voices in our library
//    first, we found alot in our library"
//
// So the picker no longer stops at the three-per-gender trim. Every catalog
// row that is `engine: 'edge'` and `shipping: true` is a real, servable neural
// speaker; the ones the grid and the two relay seed lists already name are
// primary buttons, and every remaining one is appended here as a LIBRARY
// button. Nothing is invented: the ids come from the catalog itself, and a
// `shipping: false` row stays out for the reason its note gives (the free pool
// refuses it — 502/1007 — or it is a Multilingual near-duplicate of a voice we
// already offer).
//
// NUMBERING: the numbers live in `lib/voice-library.ts` (`VOICE_LIBRARY`) and
// are FROZEN there — append-only, never renumbered, never reused. They were
// chosen to continue after each language's primary buttons, so no existing `#n`
// moved: zh #7 HsiaoYu/#8 Xiaobei/#9 Xiaoni/#10 Yunxia; en #7..#25 the extra
// women and #26..#42 the extra men; yue and ja have no row because the free
// pool serves no further speaker in those languages.
//
// These buttons are relay-only speakers, like Xiaoyi: their identity IS the
// Edge id, and a device fallback would be a different person. Without a relay
// configured they do not exist (no dead chips); while the breaker is open they
// render disabled with `needs the neural relay`, never borrowed from another
// speaker.

export interface RelayLibrarySeed {
  locale: VoiceLocale;
  edgeVoiceId: string;
  gender: 'female' | 'male';
}

/**
 * Every library speaker, as seeds. Static (does not read the relay), so the
 * inventory and the free-tier count agree with the buttons on any device.
 */
export function relayLibrarySeeds(): readonly RelayLibrarySeed[] {
  return VOICE_LIBRARY.map((voice) => ({
    locale: voice.locale,
    edgeVoiceId: voice.edgeVoiceId,
    gender: voice.gender,
  }));
}

/**
 * Library buttons as choices, carrying the frozen number and the speaker's own
 * name (the region label alone cannot tell two US women apart). Empty when no
 * relay is CONFIGURED (same identity gate as the male/female seeds: a pin keeps
 * its id through a breaker cooldown, but a build with no relay cannot speak any
 * of them).
 */
export function allRelayLibraryChoices(): readonly VoiceChoice[] {
  if (!edgeRelayConfigured()) return [];
  return VOICE_LIBRARY.map((voice) => ({
    id: edgeChoiceId(voice.edgeVoiceId),
    locale: voice.locale,
    engine: 'edge' as const,
    // Handle only; an edge choice is never spoken by the Google speaker.
    tl: DEFAULT_TL[voice.locale],
    edgeVoiceId: voice.edgeVoiceId,
    deliveryGender: voice.gender,
    pitchTier: 'mid' as const,
    labelKey: voice.labelKey,
    label: voice.name,
    n: voice.n,
  }));
}

export function relayLibraryChoicesFor(locale: VoiceLocale): readonly VoiceChoice[] {
  return allRelayLibraryChoices().filter((c) => c.locale === locale);
}

export function relayLibraryChoiceById(id: string | null | undefined): VoiceChoice | undefined {
  if (!id) return undefined;
  return allRelayLibraryChoices().find((c) => c.id === id);
}

/** How many library buttons this language currently offers (0 when gated). */
export function relayLibraryCount(locale: VoiceLocale): number {
  return relayLibraryChoicesFor(locale).length;
}

/**
 * What the FREE tier can offer a language, per gender, plus the label that
 * names it. Counted from the shipping grid and the male seed list themselves,
 * so a note built from this can never disagree with the buttons above it.
 *
 * 2026-12-02: yue is no longer a one-female language — HiuGaai ships, so the
 * female grid reaches 2. Japanese stays at 1: the pool refuses Aoi/Mayu with
 * 1007 "Unsupported voice". The note still explains a short MALE row (one
 * Cantonese / one Japanese man) and the short Japanese female row.
 */
export interface FreeTierCeiling {
  female: number;
  male: number;
  /** Existing region label naming the language (no new language names). */
  languageKey: StrKey;
}

const CEILING_LANGUAGE_KEY: Record<VoiceLocale, StrKey> = {
  yue: 'voiceRegionCantonese',
  zh: 'voiceRegionMandarin',
  ja: 'voiceRegionJapanese',
  en: 'voiceRegionUs',
};

export function freeTierCeiling(locale: VoiceLocale): FreeTierCeiling {
  const library = relayLibrarySeeds();
  return {
    female: VOICE_CHOICES.filter(
      (c) => c.locale === locale && c.deliveryGender === 'female',
    ).length
      + RELAY_FEMALE_SEEDS.filter((s) => s.locale === locale).length
      + library.filter((s) => s.locale === locale && s.gender === 'female').length,
    // Static identity, so the note is the same whether or not this device has
    // a relay right now: it describes the tier, not the current session.
    male: RELAY_MALE_SEEDS.filter((s) => s.locale === locale).length
      + library.filter((s) => s.locale === locale && s.gender === 'male').length,
    languageKey: CEILING_LANGUAGE_KEY[locale],
  };
}

/**
 * True when the free tier cannot fill the three-per-gender picker for this
 * language, so the picker must say why the row is short instead of looking
 * broken. Currently yue (2F/1M) and ja (1F/1M); false for zh and en, which
 * reach 3+3. Mandarin reaches three females through TWO Google speakers plus
 * Xiaoyi on the relay (2026-12-07) — not by padding a duplicate — and Japanese
 * stays short because the pool refuses Aoi/Mayu (502 "Unsupported voice").
 */
export function showsFreeTierLimitNote(locale: VoiceLocale): boolean {
  const ceiling = freeTierCeiling(locale);
  return ceiling.female < VOICE_PICKER_PER_GENDER || ceiling.male < VOICE_PICKER_PER_GENDER;
}

/**
 * Source gender of the Google Translate speaker behind a `tl`. Measured: the
 * endpoint has one fixed speaker per code and every shipped code is female
 * (Cantonese `yue`, Mandarin `zh-CN`/`zh-TW`, Japanese `ja`, all English
 * regions). There is no parameter that selects a male speaker, which is why
 * the picker must not offer a male gTTS button.
 */
export function gttsSpeakerGender(_tl: string): 'female' {
  return 'female';
}

/** Every form an older pin could take, normalised onto today's one button. */
const LEGACY_CHOICE_ID = /^gtts:(.+?)(?::([fm])(?::(deep|mid|bright))?)?$/;

/**
 * Maps older pins onto the truthful shipping/extras id:
 *   gtts:<tl>            → gtts:<tl>:f:mid
 *   gtts:<tl>:<f|m>      → gtts:<tl>:f:mid   (male ids were a female source)
 *   gtts:<tl>:<f|m>:<t>  → gtts:<tl>:f:mid   (tiers no longer reshape)
 * Unknown non-gtts ids are returned unchanged so callers can still reject them.
 */
export function resolveVoiceChoiceId(id: string | null | undefined): string | undefined {
  if (!id) return undefined;
  const m = LEGACY_CHOICE_ID.exec(id);
  if (!m) return id;
  return voiceChoiceId(m[1]!, 'female', 'mid');
}

export function isVoiceLocale(v: string): v is VoiceLocale {
  return v === 'yue' || v === 'zh' || v === 'ja' || v === 'en';
}

/** Ids that always ship — extras must not collide with these. */
export const SHIPPING_VOICE_IDS: ReadonlySet<string> = new Set(VOICE_CHOICES.map((c) => c.id));

/**
 * How many Add-pool buttons each language may still show.
 *
 * The rule is `VOICE_PICKER_PER_GENDER − shipping female buttons`, so a
 * language that already shows its three speakers has room for none. This is
 * what stops an old "Add" pin from bringing a fourth English female back after
 * the owner asked for three: `sanitize` drops the stored extra instead of
 * rendering it.
 */
function extraRoom(): ExtraRoom {
  const room: ExtraRoom = {};
  const library = relayLibrarySeeds();
  for (const locale of ALL_LOCALES) {
    const female = VOICE_CHOICES.filter(
      (c) => c.locale === locale && c.deliveryGender === 'female',
    ).length
      + RELAY_FEMALE_SEEDS.filter((s) => s.locale === locale).length
      + library.filter((s) => s.locale === locale && s.gender === 'female').length;
    room[locale] = Math.max(0, VOICE_PICKER_PER_GENDER - female);
  }
  return room;
}

export function allVoiceChoices(): readonly VoiceChoice[] {
  return [...VOICE_CHOICES, ...loadVoiceExtras(SHIPPING_VOICE_IDS, extraRoom())];
}

export function voiceChoicesFor(locale: VoiceLocale): readonly VoiceChoice[] {
  return allVoiceChoices().filter((c) => c.locale === locale);
}

/** Shipping-only choices (no user-added extras). */
export function shippingVoiceChoicesFor(locale: VoiceLocale): readonly VoiceChoice[] {
  return VOICE_CHOICES.filter((c) => c.locale === locale);
}

export function voiceChoiceById(id: string | null | undefined): VoiceChoice | undefined {
  const resolved = resolveVoiceChoiceId(id);
  if (!resolved) return undefined;
  return VOICE_CHOICES.find((c) => c.id === resolved)
    ?? extraVoiceById(resolved, SHIPPING_VOICE_IDS, extraRoom())
    ?? relayFemaleChoiceById(resolved)
    ?? relayMaleChoiceById(resolved)
    ?? relayLibraryChoiceById(resolved);
}

/**
 * The Edge voice a pinned/tapped button must be spoken by — or undefined when
 * the id names no Edge voice.
 *
 * This is the ONE place callers should ask "which neural speaker did the user
 * pick?". Before it existed, chat/greeting/preview each fell back to
 * `edgeVoiceIdForTier(locale, gender, tier)`; with a single `mid` tier that is
 * one id per (locale, gender), so every female button in a language played the
 * same neural voice and every male button played another single one. That is
 * the reported bug. `edgeVoiceIdForTier` stays as the no-pin fallback.
 *
 * `gender` is the delivery gender the line must keep (#406/#410/#413): an id
 * that reads as the OPPOSITE gender is refused here, so an explicit pick can
 * narrow within a gender but can never flip it. An id whose name says nothing
 * is allowed through — the catalog is curated and it is still a real voice.
 */
export function edgeVoiceIdForChoice(
  choiceId: string | null | undefined,
  gender?: 'female' | 'male',
): string | undefined {
  const id = voiceChoiceById(choiceId)?.edgeVoiceId;
  if (!id) return undefined;
  if (gender === 'male' && isFemaleNeuralVoice(id)) return undefined;
  if (gender === 'female' && isMaleNeuralVoice(id)) return undefined;
  return id;
}

/** How many Add-pool voices are still available for this language. */
export function voiceAddRemaining(locale: VoiceLocale): number {
  return remainingVoiceAddCount(locale, SHIPPING_VOICE_IDS, extraRoom());
}

/** Append the next test voice from the Add pool. Null when exhausted. */
export function addVoiceOption(locale: VoiceLocale): VoiceChoice | null {
  // Relay female + male buttons occupy #n slots too, so the extra must continue
  // after them instead of duplicating a number the picker already shows.
  return addNextVoiceExtra(
    locale,
    SHIPPING_VOICE_IDS,
    shippingVoiceChoicesFor(locale).length + relayFemaleCount(locale) + relayMaleCount(locale),
    extraRoom(),
  );
}

/**
 * Gender of the speaker a pinned/tapped choice will actually play.
 *
 * A pin always wins, and every shipping pin is female because the Google
 * speaker is female. So this returns `female` for any real gTTS choice: we
 * will not report "male" for a woman's voice again. `fallback` is only used
 * when there is no usable pin (e.g. a language with no catalog entry).
 *
 * A relay male id is recognised even when the relay is NOT configured: the id
 * names a real male voice, so it must keep its gender instead of falling to
 * the companion's (owner report: "male button, woman's voice"). Whether it can
 * be heard is decided at play time by `male-voice-route`, not by lying here.
 */
export function deliveryGenderForChoice(
  locale: VoiceLocale,
  choiceId?: string | null,
  fallback: 'female' | 'male' = 'female',
): 'female' | 'male' {
  const pinned = voiceChoiceById(choiceId);
  if (pinned && pinned.locale === locale) return pinned.deliveryGender;
  if (choiceId && RELAY_MALE_SEEDS.some((seed) => seed.locale === locale && edgeChoiceId(seed.edgeVoiceId) === choiceId)) {
    return 'male';
  }
  return fallback === 'male' || fallback === 'female' ? fallback : 'female';
}

/**
 * Preferred shipping button for a companion gender.
 *
 * There is no male gTTS source, so a male companion gets the language's
 * female default rather than a falsely-labelled male button. A real male
 * timbre requires a real source — Edge neural (currently 403) or a device
 * speechSynthesis male voice, which stays a separate OS-voice path.
 */
export function preferredVoiceChoiceForGender(
  locale: VoiceLocale,
  gender: 'female' | 'male',
): VoiceChoice {
  // A held-back voice (owner taste decision, 2026-12-13, J-127) is never the
  // default: "we only use cantonese female voice 1 for now". The full list is
  // the last resort so a catalogue that somehow held every row still resolves
  // to a real id instead of throwing.
  const offered = voiceChoicesFor(locale).filter((c) => !voiceChoiceIsHeldBack(c.id));
  const choices = offered.length ? offered : voiceChoicesFor(locale);
  return choices.find((c) => c.deliveryGender === gender && c.pitchTier === 'mid')
    ?? choices.find((c) => c.deliveryGender === gender)
    ?? choices[0]
    ?? VOICE_CHOICES[0]!;
}

/** The default button for a language (first female mid when present). */
export function defaultVoiceChoice(locale: VoiceLocale): VoiceChoice {
  return preferredVoiceChoiceForGender(locale, 'female');
}

/** Pitch persona on a pinned/tapped voice button, if any. */
export function pitchTierForChoice(id?: string | null): GttsPitchTier | undefined {
  return voiceChoiceById(id)?.pitchTier;
}

/** Localized label key for a pitch persona button. */
export function pitchTierLabelKey(tier: GttsPitchTier): StrKey {
  if (tier === 'deep') return 'voicePitchDeep';
  if (tier === 'bright') return 'voicePitchBright';
  return 'voicePitchMid';
}

/**
 * `tl` to actually request. An unknown/unpinned id falls back to that
 * language's default rather than to a different language's voice.
 */
export function tlForChoice(locale: VoiceLocale, id?: string | null): string {
  const hit = voiceChoiceById(id);
  if (hit && hit.locale === locale) return hit.tl;
  return DEFAULT_TL[locale];
}

/** How many shipping free voices this language lists (excludes user Add extras). */
export function distinctVoiceCount(locale: VoiceLocale): number {
  return shippingVoiceChoicesFor(locale).length;
}

/** How many distinct Google `tl` speakers this language ships (ignores pitch). */
export function distinctSpeakerCount(locale: VoiceLocale): number {
  return new Set(shippingVoiceChoicesFor(locale).map((c) => c.tl)).size;
}

/** Shipping gTTS buttons that pass the engine audit (`works` only). */
export function playableShippingChoicesFor(locale: VoiceLocale): readonly VoiceChoice[] {
  return shippingVoiceChoicesFor(locale).filter((c) => engineIsOffered(c.engine));
}

export interface LocalePlayableGenderCounts {
  locale: VoiceLocale;
  female: number;
  male: number;
}

/** Distinct playable picker buttons per delivery gender (all pitch tiers). */
export function localePlayableGenderCounts(locale: VoiceLocale): LocalePlayableGenderCounts {
  const playable = playableShippingChoicesFor(locale);
  return {
    locale,
    female: playable.filter((c) => c.deliveryGender === 'female').length,
    male: playable.filter((c) => c.deliveryGender === 'male').length,
  };
}

export function localeHasPlayableBothGenders(locale: VoiceLocale): boolean {
  const row = localePlayableGenderCounts(locale);
  return row.female > 0 && row.male > 0;
}

// ---------------------------------------------------------------------------
// OS voices: a SECOND source, when the device really has more speakers.
// ---------------------------------------------------------------------------

/**
 * The gtts list above is the only HOSTED engine that works, and it tops out at
 * one or two speakers per language. speechSynthesis is the other live source,
 * and on Windows/macOS it exposes genuinely different installed voices — three
 * or more per gender for some languages.
 *
 * So it is declared here as a supplementary source rather than folded into
 * VOICE_CHOICES: those ids are Google `tl` codes, and an OS voice is not one.
 * `lib/browser-voices.ts` enumerates what this device actually has and infers
 * each voice's gender from its name; this block only states the policy, so the
 * picker can ask "is it worth showing OS voices at all?" without importing the
 * enumeration.
 */

export interface OsSourceVerdict {
  /** Can be a button when the device reports usable voices. */
  status: 'browser';
  /** Why it is not a button today, in the same shape as the audit above. */
  evidence: string;
  /**
   * Usable voices per inferred gender a language must reach before the picker
   * offers this source instead of just explaining its absence.
   */
  minPerGender: number;
}

export const OS_VOICE_SOURCE: OsSourceVerdict = {
  status: 'browser',
  minPerGender: 2,
  evidence:
    'speechSynthesis.getVoices(): installed OS voices, verified as 15 local voices in Chrome, Edge and bundled Chromium on Windows 11 (zh-HK Danny male + Tracy female; ja-JP Ayumi/Haruka/Sayaka female + Ichiro male). SpeechSynthesisVoice has no gender field, so gender is inferred from the name by lib/browser-voices.ts. Muted entirely by the iOS silent switch; on iOS and Android only one voice per language actually plays.',
};

/**
 * Should the picker show OS voices for this language as real choices?
 *
 * `usablePerGender` is the count from browser-voices.ts, which already excludes
 * voices the platform will silently swap out. The bar is `minPerGender` in BOTH
 * genders: one lonely extra voice is not worth a row that implies a choice.
 */
export function osVoicesAreChoosable(usablePerGender: { female: number; male: number }): boolean {
  return usablePerGender.female >= OS_VOICE_SOURCE.minPerGender
    && usablePerGender.male >= OS_VOICE_SOURCE.minPerGender;
}
