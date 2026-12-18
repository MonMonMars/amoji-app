// Per-character session anchor (J-167 / Animates research ship 2).
//
// Stores a short preview of the last user topic so re-entering chat can speak
// one STATEMENT bridge ("still holding X") — never a history-resume ASK
// (Bible / LAST_THREAD_RESUME_BANNED). One-shot consume on open.

import type { Lang } from './prefs';

const KEY = 'amoji.sessionAnchor.v1';
/** Same-day freshness window (ms). Older anchors are ignored. */
export const SESSION_ANCHOR_MAX_AGE_MS = 18 * 60 * 60 * 1000;

export interface SessionAnchor {
  preview: string;
  at: number;
}

type Store = Record<string, SessionAnchor>;

/** In-memory fallback for Vitest / private mode when localStorage is missing. */
let memoryStore: Store = {};

function readStore(): Store {
  if (typeof localStorage === 'undefined') return { ...memoryStore };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...memoryStore };
    const parsed = JSON.parse(raw) as Store;
    return parsed && typeof parsed === 'object' ? { ...parsed } : { ...memoryStore };
  } catch {
    return { ...memoryStore };
  }
}

function writeStore(store: Store): void {
  memoryStore = { ...store };
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch { /* quota — ignore */ }
}

/** Test helper — wipe both layers. */
export function resetSessionAnchorStoreForTests(): void {
  memoryStore = {};
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(KEY);
  } catch { /* ignore */ }
}

/** Trim to a short, speakable preview. */
export function previewFromTurn(userText: string): string {
  return userText.trim().replace(/\s+/g, ' ').slice(0, 48);
}

export function saveSessionAnchor(characterId: string, userText: string, at = Date.now()): void {
  const id = characterId.trim();
  const preview = previewFromTurn(userText);
  if (!id || !preview) return;
  const store = readStore();
  store[id] = { preview, at };
  writeStore(store);
}

export function peekSessionAnchor(
  characterId: string,
  now = Date.now(),
): SessionAnchor | null {
  const id = characterId.trim();
  if (!id) return null;
  const hit = readStore()[id];
  if (!hit?.preview || typeof hit.at !== 'number') return null;
  if (now - hit.at > SESSION_ANCHOR_MAX_AGE_MS) return null;
  return hit;
}

/** Read and remove so the bridge fires once per leave/return. */
export function takeSessionAnchor(
  characterId: string,
  now = Date.now(),
): SessionAnchor | null {
  const id = characterId.trim();
  if (!id) return null;
  const store = readStore();
  const hit = store[id];
  if (!hit?.preview || typeof hit.at !== 'number') return null;
  delete store[id];
  writeStore(store);
  if (now - hit.at > SESSION_ANCHOR_MAX_AGE_MS) return null;
  return hit;
}

export function clearSessionAnchor(characterId: string): void {
  const id = characterId.trim();
  if (!id) return;
  const store = readStore();
  if (!(id in store)) return;
  delete store[id];
  writeStore(store);
}

/**
 * Statement-only bridge. Must never ask to continue (no ?, no "want to",
 * no 要不要 / 想唔想 / 続き).
 */
export function buildSessionBridgeLine(lang: Lang, preview: string): string {
  const u = preview.trim().slice(0, 40);
  if (!u) return '';
  switch (lang) {
    case 'yue':
      return `我仲記住你頭先講「${u}」。`;
    case 'zh':
      return `我還記著你剛才說的「${u}」。`;
    case 'ja':
      return `さっきの「${u}」、まだ覚えてるよ。`;
    default:
      return `Still holding onto "${u}" from earlier.`;
  }
}

/** Guard used by tests — bridge lines must stay ask-free. */
export function bridgeLooksLikeResumeAsk(line: string): boolean {
  const t = line.toLowerCase();
  if (line.includes('？') || line.includes('?')) return true;
  if (/want to|pick it back|continue|要不要|想唔想|続き/.test(t)) return true;
  return false;
}
