/** Chat-room open phase (t794) + session-gap re-open (t796) + Pixel entry flow.
 *
 * Phase 1 — first open / fresh session: hi + persona self-intro (statement
 * only — no stacked topic asks); if still silent, 2–3 topic *suggestions*.
 * Phase 2 — user-driven chat; if they are idle / "don't know", companion
 * suggests topics (weather/news/story/etc. only when they pick or ask).
 *
 * Session gap: leaving the chat room for OPEN_SESSION_GAP_MS (default 2.5h,
 * mid of Mon's ~2–3h) starts a NEW open phase — fresh cheer-up, cleared
 * chat history, no resume of the prior thread as continuous.
 */
import { cleanForSpeech } from './speak-text';
import { stripQuestionSentences } from './spoken-line-sanity';

/** Mid of Mon's ~2–3h gap. Override in tests via isFreshOpenPhase(..., gapMs). */
export const OPEN_SESSION_GAP_MS = 2.5 * 60 * 60 * 1000;

export const OPEN_PHASE_KEY = 'amoji.openPhase.v1';

/** Single short welcome line after chat enter (not stacked cheer + follow-up). */
export const OPEN_CHEER_MS = 2_800;
/** Legacy spacing constant — follow-up cheer disabled; mic delay may still reference it. */
export const OPEN_CHEER_FOLLOW_MS = OPEN_CHEER_MS;
// NOTE (owner 2026-11-30): the old 12 s `OPEN_IDLE_BRIEF_MS` topic/brief timer
// was deleted. It was a second unprompted-speech scheduler that made a
// 3-minute idle floor impossible. The ability brief now happens at the first
// quiet moment owned by lib/idle-cadence.ts (ChatPanel idle effect).

export interface OpenPhaseState {
  lastClosedAt?: number;
  lastOpenedAt?: number;
  /** Wall clock when the open-phase idle weather/news brief last spoke. */
  idleBriefAt?: number;
  /** Wall clock when open cheer (leading into name-hello) last spoke this stretch. */
  openCheerAt?: number;
  /** Companion id when open cheer last spoke (per-character welcome latch). */
  openCheerCharacterId?: string;
  /** Companion id when the open idle brief last spoke. */
  idleBriefCharacterId?: string;
}

function readStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadOpenPhaseState(): OpenPhaseState {
  const store = readStorage();
  if (!store) return {};
  try {
    const raw = store.getItem(OPEN_PHASE_KEY);
    if (!raw) return {};
    const p = JSON.parse(raw) as Partial<OpenPhaseState>;
    return {
      lastClosedAt: typeof p.lastClosedAt === 'number' ? p.lastClosedAt : undefined,
      lastOpenedAt: typeof p.lastOpenedAt === 'number' ? p.lastOpenedAt : undefined,
      idleBriefAt: typeof p.idleBriefAt === 'number' ? p.idleBriefAt : undefined,
      openCheerAt: typeof p.openCheerAt === 'number' ? p.openCheerAt : undefined,
      openCheerCharacterId: typeof p.openCheerCharacterId === 'string' ? p.openCheerCharacterId : undefined,
      idleBriefCharacterId: typeof p.idleBriefCharacterId === 'string' ? p.idleBriefCharacterId : undefined,
    };
  } catch {
    return {};
  }
}

export function saveOpenPhaseState(patch: Partial<OpenPhaseState>): OpenPhaseState {
  const next = { ...loadOpenPhaseState(), ...patch };
  const store = readStorage();
  if (store) {
    try {
      store.setItem(OPEN_PHASE_KEY, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  }
  return next;
}

/**
 * True when there is no prior open/close stamp, or the last chat-room close
 * (falling back to last open) is at least `gapMs` ago.
 */
export function isFreshOpenPhase(now = Date.now(), gapMs = OPEN_SESSION_GAP_MS): boolean {
  const { lastClosedAt, lastOpenedAt } = loadOpenPhaseState();
  const anchor = lastClosedAt ?? lastOpenedAt;
  if (anchor == null) return true;
  return now - anchor >= gapMs;
}

export function markChatRoomOpened(now = Date.now()): OpenPhaseState {
  // Remounts bump lastOpenedAt. If a cheer / idle brief already ran this
  // stretch, keep those stamps in lockstep so the next remount does not
  // replay first-phase lines. Fresh-gap opens leave the old stamps behind
  // so the welcome can play again.
  const s = loadOpenPhaseState();
  const fresh = isFreshOpenPhase(now);
  const cheerWasDone =
    !fresh &&
    s.openCheerAt != null &&
    s.lastOpenedAt != null &&
    s.openCheerAt >= s.lastOpenedAt;
  const briefWasDone =
    !fresh &&
    s.idleBriefAt != null &&
    s.lastOpenedAt != null &&
    s.idleBriefAt >= s.lastOpenedAt;
  return saveOpenPhaseState({
    lastOpenedAt: now,
    ...(cheerWasDone ? { openCheerAt: now } : {}),
    ...(briefWasDone ? { idleBriefAt: now } : {}),
  });
}

export function markChatRoomClosed(now = Date.now()): OpenPhaseState {
  return saveOpenPhaseState({ lastClosedAt: now });
}

/** Skip repeating the open idle brief on a within-gap remount this stretch. */
export function openIdleBriefAlreadyDone(characterId?: string): boolean {
  const s = loadOpenPhaseState();
  if (s.idleBriefAt == null || s.lastOpenedAt == null) return false;
  if (
    characterId != null &&
    s.idleBriefCharacterId != null &&
    s.idleBriefCharacterId !== characterId
  ) {
    return false;
  }
  return s.idleBriefAt >= s.lastOpenedAt;
}
export function markOpenCheerDone(now = Date.now(), characterId?: string): OpenPhaseState {
  return saveOpenPhaseState({
    openCheerAt: now,
    ...(characterId != null ? { openCheerCharacterId: characterId } : {}),
  });
}

export function markOpenIdleBriefDone(now = Date.now(), characterId?: string): OpenPhaseState {
  return saveOpenPhaseState({
    idleBriefAt: now,
    ...(characterId != null ? { idleBriefCharacterId: characterId } : {}),
  });
}

/** Skip cheer + name-hello on within-gap remount after cheer already spoke.
 *  Call BEFORE markChatRoomOpened so lastOpenedAt is still the prior stretch. */
export function openCheerAlreadyDone(characterId?: string): boolean {
  const s = loadOpenPhaseState();
  if (s.openCheerAt == null || s.lastOpenedAt == null) return false;
  if (
    characterId != null &&
    s.openCheerCharacterId != null &&
    s.openCheerCharacterId !== characterId
  ) {
    return false;
  }
  return s.openCheerAt >= s.lastOpenedAt;
}

/** True when the entering chat should play open cheer for this companion. */
export function shouldPlayOpenCheer(characterId?: string, now = Date.now(), gapMs = OPEN_SESSION_GAP_MS): boolean {
  if (isFreshOpenPhase(now, gapMs)) return true;
  return !openCheerAlreadyDone(characterId);
}

/** planTools-friendly weather ask (same phrasing as showcase accept). */
export function openPhaseWeatherAsk(lang: string): string {
  if (lang === 'ja') return '今日の天気は？';
  if (lang === 'zh') return '今天天氣怎麼樣？';
  if (lang === 'yue') return '今日天氣點呀？';
  return "what's the weather here?";
}

/** Light / cheerful news ask — heavy topics stay opt-in (#57); user-picked only. */
export function openPhaseNewsAsk(lang: string): string {
  if (lang === 'ja') return '明るいニュースある？';
  if (lang === 'zh') return '有什麼輕鬆的新聞？';
  if (lang === 'yue') return '有咩輕鬆新聞？';
  return 'any light cheerful news?';
}

/**
 * Legacy helper for menus / undecided paths.
 * Must stay statement-only — never “what should we talk about?”.
 */
export function openPhaseTopicAsk(lang: string): string {
  if (lang === 'ja') return 'そばにいるよ。好きな話を始めてくれて大丈夫。';
  if (lang === 'zh') return '我在這裡。你想聊什麼都可以慢慢開口。';
  if (lang === 'yue') return '我喺度。你想講咩都可以慢慢開口。';
  return "I'm here. Start with whatever you like whenever you're ready.";
}

/** Drop a stacked 你好 when name hello and persona intro both greet. */
function dedupeOpenHello(lang: string, nameHello?: string, personaIntro?: string): string | undefined {
  const intro = personaIntro?.trim();
  if (!intro) return intro;
  const named = nameHello?.trim();
  if (!named) return intro;
  if (lang === 'yue' || lang === 'zh') {
    if (/你好/.test(named) && /^你好[，,]/.test(intro)) return intro.replace(/^你好[，,]\s*/, '');
    if (/^嘿[，,]/.test(intro) && /你好|嘿/.test(named)) return intro.replace(/^嘿[，,]\s*/, '');
  }
  if (lang === 'ja') {
    if (/こんにちは/.test(named) && /^こんにちは[、,]/.test(intro)) {
      return intro.replace(/^こんにちは[、,]\s*/, '');
    }
  }
  if (lang === 'en') {
    if (/\b(?:hi|hello)\b/i.test(named) && /^(?:hi|hello)\b[,!]?\s*/i.test(intro)) {
      return intro.replace(/^(?:hi|hello)\b[,!]?\s*/i, '');
    }
  }
  return intro;
}

/**
 * Enter cheer must stay short (owner 2026-12-15: "the start up talk of the
 * character still too long"). A short two-beat intro ("你好，我係X。有少少怕醜。")
 * is fine; a long monologue is cut to the first sentence.
 */
export const OPEN_CHEER_MAX_CHARS = 50;

export function slimOpenCheerSpoken(text: string): string {
  const raw = text.replace(/\s+/g, ' ').trim();
  if (!raw) return '';
  const parts = raw.split(/(?<=[.。!！?？])\s+/u).filter(Boolean);
  if (parts.length <= 1) return raw;
  if (raw.length <= OPEN_CHEER_MAX_CHARS) return raw;
  return parts[0]!.trim();
}

/** Enter-chat TTS: one short welcome — persona intro, else name hello. No stack. */
export function buildOpenCheerLine(
  lang: string,
  opts: { nameHello?: string; personaIntro: string; topicAsk?: string },
): string {
  const L = ['yue', 'zh', 'ja', 'en'].includes(lang) ? lang : 'en';
  const intro = stripQuestionSentences(
    dedupeOpenHello(L, opts.nameHello, opts.personaIntro) ?? opts.personaIntro.trim(),
  );
  const named = opts.nameHello?.trim();
  // topicAsk is ignored on enter cheer — never bolt a second interview ask.
  void opts.topicAsk;
  // J-157: do NOT stack name-hello + full intro (was two greetings in a row).
  // Prefer the character's one-line intro; fall back to the name hello alone.
  const primary = (intro && intro.length > 0) ? intro : (named ?? '');
  return stripQuestionSentences(slimOpenCheerSpoken(primary));
}

/** Join spoken snippets for TTS; strip hashtags/symbols via cleanForSpeech. */
export function summarizeOpenPhaseSpoken(...parts: Array<string | undefined | null>): string {
  const joined = parts
    .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    .map((p) => p.trim())
    .join(' ')
    .trim();
  if (!joined) return '';
  return cleanForSpeech(joined);
}
