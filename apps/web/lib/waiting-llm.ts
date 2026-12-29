// J-232 — role-split small LLM calls for the loading wait.
//
// Owner (Pixel, 2026-12-29):
//   "I mean other LLM can help to think the loading phase and some for funny
//    waiting phase and one for comforting phase and finally LLM give the
//    answer. Since the answer requires loading and searching and summarizing
//    but comforting and loading and funny phase no need long prob"
//
// The real reply LLM keeps doing the slow work (read context → search →
// summarize → answer). In parallel with it, three tiny, independent LLM
// calls write the spoken waiting chatter:
//   · loading    — what she is doing right now (checking / looking it up /
//                  thinking), short and light.
//   · funny      — a short playful jest to pass the wait.
//   · comforting — a short warm "don't worry, almost there" line.
//
// They are intentionally tiny (short prompt, 28-token cap, ~2.4 s deadline),
// abortable, and NEVER delay or replace the answer. When a role is missing,
// late, or fails, the existing pre-recorded waiting-phase clips (J-211) take
// that slot exactly as before.

import type { WaitingAction } from './waiting-phase';

export type WaitingLlmRole = 'loading' | 'funny' | 'comforting';

export const WAITING_LLM_ROLES: readonly WaitingLlmRole[] = ['loading', 'funny', 'comforting'];

export type WaitingLlmLines = Partial<Record<WaitingLlmRole, string | null>>;

/** Tiny prompts only: the owner explicitly said these need no long prompt. */
export const WAITING_LLM_MAX_TOKENS = 28;
/** The first waiting slot opens at 2 s, so a filler LLM gets only ~2 s. */
export const WAITING_LLM_TIMEOUT_MS = 2_400;
/** Cheap stagger so the three tiny calls do not burst the same free lane. */
export const WAITING_LLM_START_DELAY_MS: Readonly<Record<WaitingLlmRole, number>> = {
  loading: 0,
  funny: 250,
  comforting: 500,
};

/**
 * Slot → role. Slot 0 is the loading phase line (what she is doing), then
 * funny / comforting alternate so a longer wait stays light and warm.
 */
export const WAITING_LLM_SLOT_PATTERN: readonly WaitingLlmRole[] = [
  'loading',
  'funny',
  'comforting',
  'funny',
  'comforting',
];

export function waitingLlmRoleForSlot(slot: number): WaitingLlmRole {
  const n = Number.isFinite(slot) ? Math.max(0, Math.floor(slot)) : 0;
  return WAITING_LLM_SLOT_PATTERN[n % WAITING_LLM_SLOT_PATTERN.length]!;
}

/** The LLM line for this slot, or null when that role has nothing usable. */
export function pickWaitingLlmLine(
  lines: WaitingLlmLines | null | undefined,
  slot: number,
  _action: WaitingAction = 'think',
): string | null {
  if (!lines) return null;
  const role = waitingLlmRoleForSlot(slot);
  const raw = lines[role];
  if (typeof raw !== 'string') return null;
  const cleaned = sanitizeWaitingLlmLine(raw);
  return cleaned || null;
}

const LANG_NAMES: Readonly<Record<string, string>> = {
  yue: 'Cantonese (spoken Hong Kong Cantonese, Traditional Chinese characters)',
  zh: 'Mandarin Chinese (Simplified Chinese characters)',
  ja: 'Japanese',
  en: 'English',
};

function languageName(lang: string): string {
  return LANG_NAMES[lang === 'yue' || lang === 'zh' || lang === 'ja' ? lang : 'en'] ?? LANG_NAMES.en!;
}

const ROLE_BRIEF: Readonly<Record<WaitingLlmRole, string>> = {
  loading: [
    'ROLE: LOADING PHASE.',
    'Write one tiny spoken line saying what you are doing while the answer loads:',
    'checking / looking it up / searching / thinking it over. Light and playful, not robotic.',
  ].join(' '),
  funny: [
    'ROLE: FUNNY WAITING PHASE.',
    'Write one tiny playful, funny spoken line to entertain the user while they wait.',
    'Gentle everyday humour only; never mean, never a joke at the user.',
  ].join(' '),
  comforting: [
    'ROLE: COMFORTING PHASE.',
    'Write one tiny warm, reassuring spoken line so the user feels calm and cared for while waiting.',
    'Soft, kind, patient — never over-the-top or preachy.',
  ].join(' '),
};

/** Pure prompt builder. Both strings are deliberately tiny. */
export function buildWaitingLlmPrompt(
  role: WaitingLlmRole,
  ctx: {
    lang: string;
    action?: WaitingAction;
    userText?: string;
    characterName?: string;
  },
): { system: string; user: string } {
  const lng = languageName(ctx.lang);
  const who = (ctx.characterName ?? '').trim() || 'a warm anime companion';
  const doing = ctx.action === 'search' ? 'searching/looking something up online' : 'thinking the answer over';
  const said = String(ctx.userText ?? '').trim().replace(/\s+/g, ' ').slice(0, 80);
  const system = [
    `You are ${who}, a lively 3D anime companion, speaking aloud during a short loading wait.`,
    ROLE_BRIEF[role],
    `LANGUAGE: reply ONLY in ${lng}.`,
    'FORMAT: one short spoken sentence, about 4 to 14 words. No quotes, no emoji, no markdown, no lists, no stage directions.',
    'Never give the answer, facts, a summary or a promise of exact timing. Never mention being an LLM or a model.',
    'Output only the spoken line.',
  ].join('\n');
  const user = [
    `Language: ${lng}`,
    `Waiting action: ${doing}`,
    said ? `User just said: "${said}"` : 'User is waiting for a reply.',
    'Write the line now.',
  ].join('\n');
  return { system, user };
}

/**
 * Keep only ONE short spoken sentence, in plain text. Rejects anything that
 * leaks machine tags, URLs or an essay; a rejected line simply leaves the
 * slot to the pre-recorded waiting clip.
 */
export function sanitizeWaitingLlmLine(raw: string, maxChars = 92): string {
  let s = String(raw ?? '').replace(/\r/g, '').trim();
  if (!s) return '';
  s = s.replace(/^(?:line|reply|output|answer|response)\s*[:：]\s*/i, '');
  const firstLine = s.split('\n').map((l) => l.trim()).find((l) => l.length > 0) ?? '';
  s = firstLine;
  s = s.replace(/^[\s>*_`"'“”‘’「」『』-]+/, '').replace(/[\s*_`"'“”‘’]+$/, '').trim();
  s = s.replace(/\[emotion\s*:\s*\{[^}]*\}\]/gi, '').trim();
  if (!s) return '';
  if (/https?:\/\//i.test(s) || /\[emotion:/i.test(s)) return '';
  if (/^(?:assistant|system|user)\s*:/i.test(s)) return '';
  const m = s.match(/^[^。！？!?.\n]+[。！？!?.]?/);
  if (m && m[0].trim().length >= 2) s = m[0].trim();
  s = s.replace(/\s+/g, ' ');
  if (s.length > maxChars) return '';
  const latinWords = s.split(/\s+/).filter(Boolean).length;
  if (latinWords > 26) return '';
  return s;
}

export interface PrepareWaitingLlmContext {
  lang: string;
  action?: WaitingAction;
  userText?: string;
  characterName?: string;
}

export type WaitingLlmComplete = (
  system: string,
  user: string,
  maxTokens: number,
  signal?: AbortSignal,
  role?: WaitingLlmRole,
) => Promise<string>;

export interface PrepareWaitingLlmOptions extends PrepareWaitingLlmContext {
  complete?: WaitingLlmComplete;
  timeoutMs?: number;
  startDelayMs?: Readonly<Record<WaitingLlmRole, number>>;
  signal?: AbortSignal;
}

function withTimeoutSignal(signal: AbortSignal | undefined, ms: number): {
  signal: AbortSignal;
  cancel: () => void;
} {
  const ctl = new AbortController();
  const onAbort = () => {
    try { ctl.abort(); } catch { /* ignore */ }
  };
  if (signal) {
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(onAbort, Math.max(50, ms));
  try { (timer as unknown as { unref?: () => void }).unref?.(); } catch { /* ignore */ }
  return {
    signal: ctl.signal,
    cancel: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
  };
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    if (signal?.aborted) { resolve(); return; }
    const t = setTimeout(resolve, ms);
    try { (t as unknown as { unref?: () => void }).unref?.(); } catch { /* ignore */ }
    signal?.addEventListener('abort', () => { clearTimeout(t); resolve(); }, { once: true });
  });
}

async function defaultComplete(
  system: string,
  user: string,
  maxTokens: number,
  signal: AbortSignal | undefined,
  role: WaitingLlmRole = 'loading',
): Promise<string> {
  const { raceFreeLanes } = await import('./client-chat');
  return raceFreeLanes(
    system,
    [{ role: 'user', content: user }],
    undefined,
    maxTokens,
    {
      deadline: Date.now() + WAITING_LLM_TIMEOUT_MS,
      signal,
      conversationKey: `waiting-${role}`,
    },
  );
}

/**
 * Fire the three tiny role LLM calls in parallel (cheaply staggered) and
 * return whichever lines arrived in time. Never throws; a missing line is
 * `null` and the pre-recorded clip fills that slot.
 */
export async function prepareWaitingLlmLines(
  opts: PrepareWaitingLlmOptions,
): Promise<WaitingLlmLines> {
  const timeoutMs = Math.max(200, Math.min(opts.timeoutMs ?? WAITING_LLM_TIMEOUT_MS, 6_000));
  const stagger = opts.startDelayMs ?? WAITING_LLM_START_DELAY_MS;
  const complete = opts.complete ?? defaultComplete;
  const one = async (role: WaitingLlmRole): Promise<string | null> => {
    try {
      await delay(stagger[role] ?? 0, opts.signal);
      if (opts.signal?.aborted) return null;
      const { system, user } = buildWaitingLlmPrompt(role, opts);
      const { signal, cancel } = withTimeoutSignal(opts.signal, timeoutMs);
      try {
        const raw = await complete(system, user, WAITING_LLM_MAX_TOKENS, signal, role);
        if (signal.aborted) return null;
        const line = sanitizeWaitingLlmLine(raw);
        return line || null;
      } finally {
        cancel();
      }
    } catch {
      return null;
    }
  };
  const [loading, funny, comforting] = await Promise.all([
    one('loading'),
    one('funny'),
    one('comforting'),
  ]);
  return { loading, funny, comforting };
}
