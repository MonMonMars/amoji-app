'use client';
import type { EmotionConfig } from '@amoji/emotion-core';

const HISTORY_KEY = 'amoji.history.v1';
const CONFIG_KEY = 'amoji.config.v1';

/**
 * Cap stored turns so a long room cannot slow re-entry.
 * J-175 / ChatGPT·Grok-style: the on-screen log is the live conversation only;
 * owner also asked to wipe on every chat-room enter (see `clearHistory`).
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

export function saveHistory(msgs: StoredMessage[]): void {
  try {
    const capped = msgs.length > HISTORY_MAX_TURNS ? msgs.slice(-HISTORY_MAX_TURNS) : msgs;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(capped));
  } catch { /* ignore */ }
}

/** Wipe the conversation log (J-175: every chat-room enter). */
export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch { /* ignore */ }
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
