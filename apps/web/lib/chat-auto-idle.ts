// Content-driven idle pick for /chat — no manual rail pins.
// Uses lightweight keyword buckets + content mood hints (lexicon / felt-mood),
// never LLM [emotion:{…}] tags. Dance / music / sing only on explicit USER intent.
// Weather / news / story talk stays calm look/breathe — never dance.

import { idleClipById } from './idle-clips';
import type { IdleCuratedCategory } from './idle-curated-rail';
import { listEnabledIdleClipIds } from './idle-enabled';
import { FAREWELL_WAVE_CLIP_ID, isFarewellText } from './idle-farewell';
import { isHonorableIdleClip } from './idle-owner-migrate';
import { idlePickFor } from './idle-pick';
import {
  isUnderseaBackground,
  pickHappyIdle,
  pickRankedNormalIdle,
  pickRelaxedIdle,
  pickUnderseaIdle,
} from './idle-rail-poses';
import { DEFAULT_IDLE_CLIP_ID } from './idle-retired';
import type { MoodId } from './companion';
import { loadPrefs } from './prefs';
import { detectMusicStyle, STYLE_CLIP_HINTS } from './music-catalog';
import { resolvePerfMotion } from './performance-motion';
import { ownerIdleClipDeleted } from './owner-picker-decisions';
import { ownerDanceBodyPrefs, ownerSingBodyPrefs } from './owner-perf-body';

const BREATHING_CLIPS = [
  DEFAULT_IDLE_CLIP_ID,
] as const;

/** Opening greet / light chit-chat — never the wave gesture. */
const CHITCHAT_CLIPS = [
  DEFAULT_IDLE_CLIP_ID,
  'Thinking',
] as const;

/** Calm defaults for ordinary Q&A — upright planted stands only (no LookAround thrash). */
const NEUTRAL_CHAT_CLIPS = [
  DEFAULT_IDLE_CLIP_ID,
  'Thinking',
] as const;

/** Weather / news / story / fun-fact talk — calm stands only. */
const TALK_CALM_CLIPS = [
  DEFAULT_IDLE_CLIP_ID,
  'Thinking',
] as const;

const SING_INTENT =
  /(唱歌|唱首歌|唱首歌仔|唱隻歌|唱只歌|唱支歌|唱一首|唱番首|唱番隻|唱k|一齊唱|一齐唱|唱吓|唱吓歌|\bsing(?:ing)?\b|\bkaraoke\b|カラオケ|歌を歌)/i;

const TALK_CALM_PATTERNS: readonly RegExp[] = [
  /\b(weather|forecast|temperature|raining|rainy|sunny|cloudy|snowy|umbrella)\b/i,
  /天氣|天气|落雨|下雨|幾多度|多少度|氣溫|气温|預報|预报|天気|気温|予報/,
  /\b(news|headlines|what's happening|what is happening)\b/i,
  /新聞|新闻|頭條|头条|ニュース|見出し/,
  /\b(story|fun\s*facts?|once upon|bedtime story)\b/i,
  /故事|小故事|講故|讲故|趣聞|趣闻|豆知識|豆知识|物語|むかしばなし/,
];

type BucketCategory =
  | IdleCuratedCategory
  | 'greet'
  | 'scared'
  | 'shy'
  | 'music'
  | 'talk';

type Bucket = { category: BucketCategory; patterns: RegExp[] };

/** Explicit-intent buckets only — no loose "party" / "jazz" / joy→dance fallthrough. */
const KEYWORD_BUCKETS: readonly Bucket[] = [
  {
    category: 'greet',
    patterns: [
      /\b(hi|hello|hey|good\s+(morning|evening)|welcome)\b/i,
      /你好|您好|哈囉|嗨|早晨|歡迎|欢迎/,
      /こんにちは|おはよう|やあ|いらっしゃい/,
    ],
  },
  {
    category: 'think',
    patterns: [
      /\b(let me think|hmm+|thinking|wonder|maybe|perhaps)\b/i,
      /諗下|想想|思考|或許|或许|可能|嗯+/,
      /考え|思う|かな|うーん/,
    ],
  },
  {
    category: 'sing',
    patterns: [SING_INTENT],
  },
  {
    category: 'dance',
    patterns: [
      /\b(danc(?:e|ing)|let(?:'s| us)\s+dance|dance\s+with)\b/i,
      /(跳舞|跳隻舞|跳只舞|跳個舞|跳个舞|跳支舞|跳番隻舞|跳返隻舞|跳番支舞|跳下舞|跳吓舞|跳陣舞|跳阵舞|跳一支舞|舞一段|來跳舞|来跳舞)/,
      /ダンス|踊って|踊ろう/,
    ],
  },
  {
    category: 'music',
    patterns: [
      /\b(music|concert|playlist|listen(?:ing)?\s+to\s+(?:music|a\s+song)|put\s+on\s+(?:some\s+)?music)\b/i,
      /音樂|音乐|音樂會|音乐会|演唱會|演唱会|聽歌|听歌|播音樂|播音乐|放音樂|放音乐/,
      /音楽|ライブ|コンサート|聴いて/,
    ],
  },
  {
    category: 'martial',
    patterns: [
      /\b(tai\s?chi|kung\s?fu|martial\s+arts)\b/i,
      /太極|太极|功夫|武打/,
      /太極拳|カンフー/,
    ],
  },
  {
    // Quiet bashful stand (Shapeweld C160). Placed BEFORE `scared` so 怕醜
    // ("shy") is not eaten by the /怕/ (afraid) pattern. Emotion-only, never a
    // dance: it is a planted idle for the shy / embarrassed moment.
    category: 'shy',
    patterns: [
      /\b(shy|bashful|embarrass(?:ed|ing)?|flustered)\b/i,
      /害羞|怕醜|怕羞|尷尬|尴尬|不好意思|臉紅|脸红/,
      /恥ずかし|照れ|はにか/,
    ],
  },
  {
    category: 'scared',
    patterns: [
      /\b(scared|afraid|frighten|spooky|creepy|yikes)\b/i,
      /害怕|驚|怕|恐怖|嚇|吓/,
      /怖い|こわい|びっくり/,
    ],
  },
  {
    category: 'react',
    patterns: [
      /\b(wow|yay|hurray|awesome|great job|congrat)/i,
      /太好了|好棒|厲害|厉害|恭喜/,
      /すごい|やった/,
    ],
  },
];

/** Category → curated clip id (first playable match). HelloWave is farewell-only. */
const CATEGORY_CLIP: Record<BucketCategory | 'breathe' | 'look' | 'stretch' | 'sing', string> = {
  greet: 'lib_C25',
  think: 'Thinking',
  // Hip-hop / dance-loop with real leg keys (feet free while music plays).
  dance: 'lib_C61',
  // J-230 (owner 2026-12-29): listening to music DANCES with his dance picks;
  // the old static lib_C41 listening idle is no longer the music pose.
  music: 'lib_C113',
  martial: 'lib_C121',
  scared: 'lib_C146',
  // Bashful stand (Shapeweld C160) — a calm planted idle, not a dance.
  shy: 'lib_C160',
  react: 'Cheer',
  breathe: DEFAULT_IDLE_CLIP_ID,
  look: DEFAULT_IDLE_CLIP_ID,
  stretch: 'Relax',
  sing: 'IdleMixamoHappy',
  talk: DEFAULT_IDLE_CLIP_ID,
};

/** Music / concert talk without a full dance ask — his dance poses with the beat. */
const MUSIC_POSE_CLIPS = [
  'lib_C112', // GentleSway (legs free)
  'lib_C61', // HipHopDancing
  'lib_C03', // Dance_Loop
  'lib_C113', // DancingMedium
  'lib_C114', // DancingParty
  'lib_C110', // Twist
  'IdleMixamoHappy',
] as const;

/** User must ask — assistant mere mention / offer must not start a show. */
const USER_INTENT_CATEGORIES = new Set<BucketCategory>(['dance', 'music', 'martial', 'sing']);

function pickFromPool(seed: string, pool: readonly string[]): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  const playable = pool.filter((id) => idleClipById(id));
  if (!playable.length) return DEFAULT_IDLE_CLIP_ID;
  const idx = Math.abs(h) % playable.length;
  return playable[idx]!;
}

// ─── Owner role idle by rail number (2026-12-07) ────────────────────────────
//
// Owner, verbatim: "Keep idle pose 7, use it when she is happy. … Keep idle 12,
// use this when flowing under the sea. Use this only at the under sea
// background. … Keep 19, super relax idle pose, shoulder down."
//
// Reuses the EXISTING mood signal — `feltMood()`'s text tag (`happy`) is what
// `content-motion` passes as `mood`, and `dominantMood()`'s MoodId (`joy`) is
// accepted too. A bare `emotionHints.joy` score deliberately does NOT trigger
// the happy idle: `tests/chat-auto-idle.test.ts` pins that a generic joy hint
// must not hijack idle selection. No second mood system is introduced, and this
// runs only on the calm paths, after explicit
// dance/sing/music/martial/greet/think buckets, so it cannot fight an existing
// performance or the poke/laugh overrides.
export const HAPPY_MOOD_ID: MoodId = 'joy';
/** Felt-mood (text) tag that means the same thing. */
export const HAPPY_FELT_MOOD = 'happy';

export function isHappyMood(mood?: string | null): boolean {
  return mood === HAPPY_MOOD_ID || mood === HAPPY_FELT_MOOD;
}

/** Injected background wins; otherwise the live pref. Never invents a scene. */
function activeBackgroundId(input: { backgroundId?: string | null }): string | null {
  if (input.backgroundId !== undefined) return input.backgroundId;
  try {
    return loadPrefs().background;
  } catch {
    return null;
  }
}

/**
 * Calm idle with the owner's roles applied.
 *   happy mood  → rail 7
 *   under sea   → rail 12 (only when the background is the under-sea id)
 *   otherwise   → an EXPLICIT per-character owner pick, then the ranked normal
 *                 idle (first = today's default, then rail 10, then rail 17),
 *                 then the legacy "first enabled clip" calm pin
 */
export function pickOwnerRoleIdle(
  input: {
    /** `dominantMood()` MoodId or `feltMood()`'s text tag. */
    mood?: string | null;
    emotionHints?: Record<string, number>;
    backgroundId?: string | null;
    characterId?: string | null;
  },
  seed = 'idle',
): string {
  if (isHappyMood(input.mood)) {
    const happy = pickHappyIdle();
    if (happy) return happy;
  }
  if (isUnderseaBackground(activeBackgroundId(input))) {
    const sea = pickUnderseaIdle();
    if (sea) return sea;
  }
  // An explicit per-character pick is more specific than the shared ranking.
  const explicit = explicitCalmIdlePin(input.characterId);
  if (explicit) return explicit;
  // The owner's ranked normal idle. This is what makes his order authoritative
  // for calm neutral idle; `ownerCalmIdleClip` below is only a legacy fallback
  // (it returns "first enabled rail clip", which is no longer the ranking).
  const ranked = pickRankedNormalIdle();
  if (ranked) return ranked;
  const pinned = ownerCalmIdleClip(input.characterId);
  if (pinned) return pinned;
  return pickNeutralChatIdle(seed, input.characterId);
}

/**
 * Explicit per-character owner pick only — NOT the legacy "first enabled rail
 * clip" fallback that `ownerCalmIdleClip` also applies.
 */
export function explicitCalmIdlePin(characterId?: string | null): string | null {
  if (!characterId) return null;
  const pin = idlePickFor(characterId);
  if (pin && idleClipById(pin) && isHonorableIdleClip(pin) && !ownerIdleClipDeleted(pin)) return pin;
  return null;
}

/**
 * Owner pin → first non-default enabled rail clip → null.
 * Fresh Quaternius-only enable list returns null so chat-auto pools can still
 * vary (Quaternius / Thinking). Migrated owner enables (e.g. IdleRpmFStanding001)
 * win over #430 Quaternius default.
 */
export function ownerCalmIdleClip(characterId?: string | null): string | null {
  const pin = explicitCalmIdlePin(characterId);
  if (pin) return pin;
  const enabled = listEnabledIdleClipIds().filter(
    (id) => idleClipById(id) && isHonorableIdleClip(id) && !ownerIdleClipDeleted(id),
  );
  if (!enabled.length) return null;
  // Stock fresh default alone — do not collapse chit-chat/neutral pools.
  const stockOnly =
    enabled.length === 1
    && (enabled[0] === DEFAULT_IDLE_CLIP_ID || enabled[0] === 'IdleInnersceneSam');
  if (stockOnly) return null;
  return enabled[0]!;
}

function pickBreathingDefault(seed: string, characterId?: string | null): string {
  return ownerCalmIdleClip(characterId) ?? pickFromPool(seed, BREATHING_CLIPS);
}

function pickChitchatDefault(seed: string, characterId?: string | null): string {
  return ownerCalmIdleClip(characterId) ?? pickFromPool(seed, CHITCHAT_CLIPS);
}

function pickNeutralChatIdle(seed: string, characterId?: string | null): string {
  return ownerCalmIdleClip(characterId) ?? pickFromPool(seed, NEUTRAL_CHAT_CLIPS);
}

function pickTalkCalmIdle(seed: string, characterId?: string | null): string {
  return ownerCalmIdleClip(characterId) ?? pickFromPool(seed, TALK_CALM_CLIPS);
}

function firstPlayable(ids: readonly string[]): string | null {
  for (const id of ids) {
    if (idleClipById(id)) return id;
  }
  return null;
}

/** Map chat text → performance-motion style string (soft ballad / upbeat dance…). */
function perfStyleHint(text: string, fallback: string): string {
  const id = detectMusicStyle(text);
  if (!id || id === 'default') return fallback;
  const hints = STYLE_CLIP_HINTS[id];
  return hints?.[0] ?? fallback;
}

/** Prefer plant-feet performance shortlist clips from performance-motion. */
function preferredPerfIdle(
  kind: 'song' | 'dance',
  text: string,
  fallbackStyle: string,
  characterId?: string | null,
): string | null {
  return preferredPerfIdleStyle(kind, perfStyleHint(text, fallbackStyle), characterId);
}

/**
 * Same shortlist, but with an explicit style — used by genre asks (samba,
 * uprock, breakdance, wave) where the text alone would map to a generic hint.
 */
function preferredPerfIdleStyle(
  kind: 'song' | 'dance',
  style: string,
  characterId?: string | null,
): string | null {
  const profile = resolvePerfMotion(
    {
      id: `chat-auto-${kind}`,
      kind,
      style,
    },
    kind === 'dance'
      ? { ownerDanceClips: ownerDanceBodyPrefs(characterId) }
      : { ownerSingClips: ownerSingBodyPrefs(characterId) },
  );
  return firstPlayable(profile.preferredClipIds);
}

function pickDanceClip(text: string, characterId?: string | null): string {
  const owner = firstPlayable(ownerDanceBodyPrefs(characterId));
  if (owner) return owner;
  const t = text.toLowerCase();
  // Shapeweld genre asks resolve BEFORE the generic hint. `preferredPerfIdle`
  // with 'cheerful pop' always lands on lib_C61, which is why every genre
  // branch below it was dead code — these must run first to actually play.
  if (/samba|森巴|桑巴|latin|拉丁/.test(t)) {
    return preferredPerfIdleStyle('dance', 'latin samba', characterId)
      ?? (idleClipById('lib_C156') ? 'lib_C156' : idleClipById('lib_C62') ? 'lib_C62' : 'lib_C61');
  }
  if (/uprock|break[- ]?beat|b[- ]?boy|摇摆舞|搖擺舞/.test(t)) {
    return preferredPerfIdleStyle('dance', 'breakbeat street', characterId)
      ?? (idleClipById('lib_C158') ? 'lib_C158' : idleClipById('lib_C61') ? 'lib_C61' : 'lib_C03');
  }
  if (/break[- ]?dance|breakdancing|battle|hype|尬舞|霹靂舞|霹雳舞/.test(t)) {
    return preferredPerfIdleStyle('dance', 'hype breakdance', characterId)
      ?? (idleClipById('lib_C159') ? 'lib_C159' : idleClipById('lib_C125') ? 'lib_C125' : 'lib_C61');
  }
  if (/\bwave\b|waack|synthwave|mid[- ]?tempo|中板|慢搖|慢摇/.test(t)) {
    return preferredPerfIdleStyle('dance', 'mid-tempo wave', characterId)
      ?? (idleClipById('lib_C157') ? 'lib_C157' : idleClipById('lib_C112') ? 'lib_C112' : 'lib_C03');
  }
  const preferred = preferredPerfIdle('dance', text, 'cheerful pop', characterId);
  if (preferred) return preferred;
  if (/jazz|爵士/.test(t)) return idleClipById('lib_C60') ? 'lib_C60' : 'lib_C112';
  if (/robot|機器人|机器人/.test(t)) return idleClipById('lib_C111') ? 'lib_C111' : 'lib_C113';
  if (/party|派對|派对|club|夜店/.test(t)) return idleClipById('lib_C114') ? 'lib_C114' : 'lib_C61';
  if (/salsa|samba|rumba|騷莎|萨尔萨/.test(t)) return idleClipById('lib_C62') ? 'lib_C62' : 'lib_C127';
  if (/twist|扭/.test(t)) return idleClipById('lib_C110') ? 'lib_C110' : 'lib_C61';
  if (/break|footwork|腳步|脚步/.test(t)) return idleClipById('lib_C125') ? 'lib_C125' : 'lib_C61';
  if (/hip[- ]?hop|嘻哈/.test(t)) return idleClipById('lib_C61') ? 'lib_C61' : 'lib_C03';
  return idleClipById('lib_C61') ? 'lib_C61' : idleClipById('lib_C03') ? 'lib_C03' : pickBreathingDefault(text);
}

function pickMusicClip(text: string, characterId?: string | null): string {
  const owner = firstPlayable(ownerDanceBodyPrefs(characterId));
  if (owner) return owner;
  const t = text.toLowerCase();
  // Genre cues share the dance shortlist so talk about music still moves.
  if (/jazz|爵士|lofi|lofí|chill|ballad|抒情/.test(t)) {
    const soft = preferredPerfIdle('dance', text, 'soft ballad', characterId);
    if (soft) return soft;
    return idleClipById('lib_C112') ? 'lib_C112' : pickFromPool(text, MUSIC_POSE_CLIPS);
  }
  if (/party|派對|派对|club|夜店|edm|disco/.test(t)) {
    const up = preferredPerfIdle('dance', text, 'upbeat dance', characterId);
    if (up) return up;
    return idleClipById('lib_C114') ? 'lib_C114' : pickFromPool(text, MUSIC_POSE_CLIPS);
  }
  if (/hip[- ]?hop|嘻哈|upbeat|快歌/.test(t)) {
    const hip = preferredPerfIdle('dance', text, 'upbeat dance', characterId);
    if (hip) return hip;
    return idleClipById('lib_C61') ? 'lib_C61' : idleClipById('lib_C03') ? 'lib_C03' : pickFromPool(text, MUSIC_POSE_CLIPS);
  }
  if (/listen|聽歌|听歌|播歌|concert|演唱會|演唱会|音樂會|音乐会/.test(t)) {
    // J-230 (owner 2026-12-29): listening to music DANCES with his
    // owner-selected dance moves (per-character pin → enabled rails/採用 →
    // shortlist), never the static lib_C41 listening idle.
    const perf = preferredPerfIdle('dance', text, 'chill', characterId);
    if (perf) return perf;
    return idleClipById('lib_C113') ? 'lib_C113' : idleClipById('lib_C112') ? 'lib_C112' : pickFromPool(text, MUSIC_POSE_CLIPS);
  }
  const preferred = preferredPerfIdle('dance', text, 'chill', characterId);
  if (preferred) return preferred;
  return pickFromPool(text, MUSIC_POSE_CLIPS);
}

function pickSingClip(text: string, characterId?: string | null): string {
  const owner = firstPlayable(ownerSingBodyPrefs(characterId));
  if (owner) return owner;
  const preferred = preferredPerfIdle('song', text, 'soft ballad', characterId);
  if (preferred) return preferred;
  return idleClipById('IdleMixamoHappy') ? 'IdleMixamoHappy' : pickBreathingDefault(text);
}

function topEmotionCategory(
  hints: Record<string, number> | undefined,
  corpus: string,
): IdleCuratedCategory | null {
  if (!hints) return null;
  let best: { key: string; v: number } | null = null;
  for (const [key, v] of Object.entries(hints)) {
    if (v <= 0.5) continue;
    if (!best || v > best.v) best = { key, v };
  }
  if (!best) return null;
  const k = best.key.toLowerCase();
  if (SING_INTENT.test(corpus) && (k.includes('joy') || k.includes('happy'))) return 'sing';
  if (k.includes('confus') || k.includes('think')) return 'think';
  if (k.includes('surprise')) return 'look';
  // Joy/sad/anger no longer map to sing/dance idles — neutral chat stays calm.
  return null;
}

function matchBucket(text: string): BucketCategory | null {
  const t = text.trim();
  if (!t) return null;
  for (const bucket of KEYWORD_BUCKETS) {
    if (bucket.patterns.some((re) => re.test(t))) return bucket.category;
  }
  return null;
}

function isTalkCalmText(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  return TALK_CALM_PATTERNS.some((re) => re.test(t));
}

function resolveBucket(userText: string, assistantText: string): BucketCategory | null {
  const user = matchBucket(userText);
  // Dance / sing / music / martial only when the USER asks.
  if (user && USER_INTENT_CATEGORIES.has(user)) return user;

  // Weather / news / story talk → calm look/breathe (never dance).
  if (isTalkCalmText(userText) || isTalkCalmText(assistantText)) return 'talk';

  const assist = matchBucket(assistantText);
  // Assistant may greet / think / react — but must not start dance/music/sing alone.
  if (assist && !USER_INTENT_CATEGORIES.has(assist)) return assist;

  if (user && !USER_INTENT_CATEGORIES.has(user)) return user;
  return null;
}

function clipForCategory(
  cat: BucketCategory | IdleCuratedCategory,
  seed: string,
  corpus: string,
  characterId?: string | null,
): string {
  if (cat === 'breathe') return pickBreathingDefault(seed, characterId);
  if (cat === 'talk' || cat === 'look') return pickTalkCalmIdle(seed, characterId);
  if (cat === 'greet') return pickChitchatDefault(seed, characterId);
  if (cat === 'dance') return pickDanceClip(corpus, characterId);
  if (cat === 'music') return pickMusicClip(corpus, characterId);
  if (cat === 'sing') return pickSingClip(corpus, characterId);
  const id = CATEGORY_CLIP[cat as BucketCategory];
  if (id && idleClipById(id)) return id;
  if (cat === 'think') return idleClipById('Thinking') ? 'Thinking' : pickBreathingDefault(seed, characterId);
  if (cat === 'react') return idleClipById('Cheer') ? 'Cheer' : pickBreathingDefault(seed, characterId);
  return pickNeutralChatIdle(seed, characterId);
}

function resolveFarewellWave(): string | null {
  return idleClipById(FAREWELL_WAVE_CLIP_ID) ? FAREWELL_WAVE_CLIP_ID : null;
}

export interface ChatAutoIdleInput {
  assistantText: string;
  /** Latest user line — dance / music / sing intents checked here first. */
  userText?: string;
  emotionHints?: Record<string, number>;
  thinking?: boolean;
  openGreet?: boolean;
  sessionFarewell?: boolean;
  /** When set, calm paths honor idlePickFor + enabled rails over Quaternius. */
  characterId?: string | null;
  /**
   * Felt mood — `dominantMood()`'s MoodId or `feltMood()`'s text tag. `joy` /
   * `happy` select the owner's happy idle (rail 7); every other mood leaves the
   * ranked normal idle.
   */
  mood?: string | null;
  /** Active background id (`prefs.background`) — gates rail 12 (under-sea only). */
  backgroundId?: string | null;
}

/** Resolve a playable idle clip id, or null when nothing fits. */
export function resolveChatAutoIdle(input: ChatAutoIdleInput): string | null {
  const characterId = input.characterId;
  if (input.sessionFarewell) {
    return resolveFarewellWave() ?? pickBreathingDefault('bye', characterId);
  }
  if (input.thinking) {
    return idleClipById('Thinking') ? 'Thinking' : DEFAULT_IDLE_CLIP_ID;
  }
  const assistantText = input.assistantText.trim();
  const userText = (input.userText ?? '').trim();
  const corpus = `${userText} ${assistantText}`.trim();
  const seed = assistantText || userText || 'idle';

  if (isFarewellText(assistantText)) {
    return resolveFarewellWave() ?? pickBreathingDefault(seed, characterId);
  }
  if (input.openGreet) {
    const owner = ownerCalmIdleClip(characterId);
    if (owner) return owner;
    if (idleClipById('IdleInnersceneSam')) return 'IdleInnersceneSam';
    return pickBreathingDefault(seed, characterId);
  }

  const bucket = resolveBucket(userText, assistantText);
  if (bucket) {
    // Calm buckets inherit the owner's roles (happy / under-sea / ranked
    // normal). Explicit performance buckets keep their own clip and are never
    // replaced by a mood — that is the "do not fight dance" contract.
    if (bucket === 'talk' || bucket === 'look' || bucket === 'breathe') {
      return pickOwnerRoleIdle(input, seed);
    }
    return clipForCategory(bucket, seed, corpus, characterId);
  }
  const emo = topEmotionCategory(input.emotionHints, corpus);
  if (emo) {
    if (emo === 'look' || emo === 'breathe') return pickOwnerRoleIdle(input, seed);
    return clipForCategory(emo, seed, corpus, characterId);
  }
  // Ambient tail: the room has settled and nobody is talking — the owner's
  // rail 19 ("super relax idle pose, shoulder down") if it can play, else the
  // calm role idle.
  if (!assistantText && !userText) {
    return pickRelaxedIdle() ?? pickOwnerRoleIdle(input, seed);
  }
  return pickOwnerRoleIdle(input, seed);
}

/** Test / director helper: true when text is weather/news/story talk. */
export function isCalmTalkContent(text: string): boolean {
  return isTalkCalmText(text);
}
