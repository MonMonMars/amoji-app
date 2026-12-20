'use client';
import type { EmotionConfig } from '@amoji/emotion-core';

const HISTORY_KEY = 'amoji.history.v1';
const HISTORY_CHARACTER_KEY = 'amoji.history.character.v1';
const CONFIG_KEY = 'amoji.config.v1';

/**
 * Cap stored turns so a long room cannot slow re-entry.
 * J-185: keep the log when the same character re-enters; a different
 * character starts a fresh box. Replaces J-175's wipe-on-every-enter.
 */
export const HISTORY_MAX_TURNS = 40;

export interface StoredMessage {
  role: 'user' | 'assistant';
  content: string;
  /** Optional sealed caption clauses (UI de-dupe; safe to omit). */
  captionLines?: string[];
}

export function loadHistory(): StoredMessage[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const rows = parsed.flatMap((m): StoredMessage[] => {
      if (m === null || typeof m !== 'object') return [];
      const row = m as StoredMessage;
      if (!row.role || !['user', 'assistant'].includes(row.role)) return [];
      if (typeof row.content !== 'string') return [];
      const lines = Array.isArray(row.captionLines)
        ? row.captionLines.filter((s): s is string => typeof s === 'string' && s.trim() !== '')
        : undefined;
      return [{
        role: row.role,
        content: row.content,
        ...(lines?.length ? { captionLines: lines } : {}),
      }];
    });
    return rows.length > HISTORY_MAX_TURNS ? rows.slice(-HISTORY_MAX_TURNS) : rows;
  } catch { /* private mode */ return []; }
}

export function loadHistoryCharacterId(): string | null {
  try {
    const raw = localStorage.getItem(HISTORY_CHARACTER_KEY);
    if (!raw) return null;
    const id = raw.trim();
    return id || null;
  } catch {
    return null;
  }
}

function bindHistoryCharacter(characterId: string): void {
  const id = characterId.trim();
  if (!id) return;
  try {
    localStorage.setItem(HISTORY_CHARACTER_KEY, id);
  } catch { /* ignore */ }
}

export function saveHistory(msgs: StoredMessage[], characterId?: string): void {
  try {
    const capped = msgs.length > HISTORY_MAX_TURNS ? msgs.slice(-HISTORY_MAX_TURNS) : msgs;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(capped));
    if (characterId) bindHistoryCharacter(characterId);
  } catch { /* ignore */ }
}

/** Wipe the conversation log (Settings clear, or a different character). */
export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(HISTORY_CHARACTER_KEY);
  } catch { /* ignore */ }
}

/**
 * Same character → keep stored turns. Different character → empty box.
 * Missing stamp with leftover turns is a one-time migrate onto this character
 * so the first re-enter after J-185 can keep the conversation he just had.
 */
export function restoreHistoryForCharacter(characterId: string): StoredMessage[] {
  const id = characterId.trim();
  if (!id) {
    clearHistory();
    return [];
  }
  const owner = loadHistoryCharacterId();
  const rows = loadHistory();
  if (owner && owner !== id) {
    clearHistory();
    bindHistoryCharacter(id);
    return [];
  }
  bindHistoryCharacter(id);
  return rows;
}

export function loadConfig(): Partial<EmotionConfig> {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Partial<EmotionConfig>;
  } catch { /* private mode */ return {}; }
}

export function saveConfig(cfg: EmotionConfig): void {
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg)); } catch { /* ignore */ }
}
