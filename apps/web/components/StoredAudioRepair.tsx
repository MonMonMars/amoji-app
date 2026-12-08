'use client';
/**
 * Runs the persisted-audio repair once per document, at app start
 * (2026-12-08). Rendered by app/layout so every page — splash, select, chat —
 * boots with stale mute flags already normalised.
 *
 * Deliberately a module side effect, not an effect hook: the repair must have
 * happened before the first screen reads `voiceEnabled()` / `isMasterMuted()`.
 * It is guarded to run exactly once and never throws (a repair that crashes
 * boot would be worse than the mute it fixes).
 */
import { repairStoredAudioState } from '../lib/audio-state-repair';

let repairedThisDocument = false;

if (typeof window !== 'undefined' && !repairedThisDocument) {
  repairedThisDocument = true;
  try {
    repairStoredAudioState();
  } catch {
    /* boot must never be blocked by repair */
  }
}

export default function StoredAudioRepair() {
  return null;
}
