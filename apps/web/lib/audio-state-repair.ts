'use client';
/**
 * Boot-time repair for persisted AUDIO state (2026-12-08).
 *
 * Why this file exists — the owner's decisive report on iPhone Safari:
 *
 *   | normal tab (old SW + old localStorage) | her voice SILENT |
 *   | private tab   (no SW, empty storage)    | her voice WORKS  |
 *   | normal tab after clearing website data  | STILL SILENT     |
 *
 * Private and normal ran the SAME deployed build. The only remaining
 * difference was persisted client state, so a stored preference was holding
 * her mute — and clearing the HTTP cache does not clear localStorage.
 *
 * The two keys that can hold total silence are:
 *   • `amoji.voice.v1` (`voice.ts` voiceEnabled(): `!== 'off'`)
 *   • `amoji.mute.v1`  (`master-mute.ts` isMasterMuted(): `=== 'on'`)
 * and `amoji.chatAudio.priorMasterMute.v1` (sessionStorage) can re-apply the
 * master mute when a chat session ends.
 *
 * THE SILENCE RULE
 * ----------------
 * A stored mute may hold silence ONLY when the user chose mute in THIS
 * session. Anything else is archaeology from an older build, and silence must
 * be affirmative: absent that choice, she is unmuted.
 *
 * `repairStoredAudioState()` is idempotent, cheap, synchronous and offline. It
 * runs once per document at boot (components/StoredAudioRepair) and again from
 * the Settings "Reset sound settings" one-tap escape hatch.
 */

import { DEFAULT_VOLUME } from './audio-levels';
import {
  isMasterMuted,
  kickOutputsSyncAfterUnmute,
  restoreOutputsAfterUnmute,
  setMasterMuted,
} from './master-mute';
import { loadPrefs, savePrefs } from './prefs';

/** Voice replies on/off (lib/voice.ts). `'off'` silences every spoken line. */
export const VOICE_MUTE_KEY = 'amoji.voice.v1';
/** Neural TTS tier on/off (legacy; also cleared by the reset control). */
export const NEURAL_VOICE_KEY = 'amoji.neural.v1';
/** Master mute (lib/master-mute.ts). `'on'` silences speech + SFX + bed. */
export const MASTER_MUTE_KEY = 'amoji.mute.v1';
/** OS voice pins (lib/os-voice-picks.ts) — an invalid name degrades silently. */
export const OS_VOICE_KEY = 'amoji.osVoice.v1';
/** Session note from the audio door — never a gate, but it can be stale. */
export const CHAT_AUDIO_READY_KEY = 'amoji.chatAudio.ready.v1';
/** Session stash that restorePriorMasterMuteAfterChat() replays as MUTE. */
export const CHAT_AUDIO_PRIOR_MUTE_KEY = 'amoji.chatAudio.priorMasterMute.v1';
/** Records an EXPLICIT mute choice for this browser session. */
export const AUDIO_SESSION_CHOICE_KEY = 'amoji.audio.session.v1';

export interface AudioSessionChoice {
  /** User turned Voice replies OFF in this session. */
  voiceOff?: true;
  /** User pressed Mute all in this session. */
  masterMute?: true;
}

function localStore(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
    const w = (globalThis as { window?: { localStorage?: Storage } }).window;
    return w?.localStorage ?? null;
  } catch {
    return null;
  }
}

function sessionStore(): Storage | null {
  try {
    const g = (globalThis as { sessionStorage?: Storage }).sessionStorage;
    if (g) return g;
    const w = (globalThis as { window?: { sessionStorage?: Storage } }).window;
    return w?.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function readJson<T>(store: Storage | null, key: string): T | null {
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** What the user explicitly silenced in THIS session, if anything. */
export function readAudioSessionChoice(): AudioSessionChoice {
  const parsed = readJson<AudioSessionChoice>(sessionStore(), AUDIO_SESSION_CHOICE_KEY);
  if (!parsed || typeof parsed !== 'object') return {};
  const out: AudioSessionChoice = {};
  if (parsed.voiceOff === true) out.voiceOff = true;
  if (parsed.masterMute === true) out.masterMute = true;
  return out;
}

function writeAudioSessionChoice(choice: AudioSessionChoice): void {
  const store = sessionStore();
  if (!store) return;
  try {
    if (!choice.voiceOff && !choice.masterMute) store.removeItem(AUDIO_SESSION_CHOICE_KEY);
    else store.setItem(AUDIO_SESSION_CHOICE_KEY, JSON.stringify(choice));
  } catch {
    /* private mode */
  }
}

/** Record an explicit Voice replies choice made by the user in this session. */
export function markVoiceChoiceThisSession(on: boolean): void {
  const choice = readAudioSessionChoice();
  if (on) delete choice.voiceOff;
  else choice.voiceOff = true;
  writeAudioSessionChoice(choice);
}

/** Record an explicit Mute-all choice made by the user in this session. */
export function markMasterMuteChoiceThisSession(muted: boolean): void {
  const choice = readAudioSessionChoice();
  if (muted) choice.masterMute = true;
  else delete choice.masterMute;
  writeAudioSessionChoice(choice);
}

/** Forget the session choices (the reset control; also used by tests). */
export function clearAudioSessionChoices(): void {
  const store = sessionStore();
  if (!store) return;
  try {
    store.removeItem(AUDIO_SESSION_CHOICE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * THE SILENCE RULE, in one expression.
 *
 * A stored mute is honoured only when the user silenced her in this session.
 * A missing / older / hand-edited flag is NOT a reason to stay silent.
 */
export function storedMuteIsHonoured(
  kind: 'voice' | 'master',
  chosen: AudioSessionChoice = readAudioSessionChoice(),
): boolean {
  return kind === 'voice' ? chosen.voiceOff === true : chosen.masterMute === true;
}

export interface AudioRepairReport {
  /** `amoji.voice.v1` was a stored mute with no this-session choice → cleared. */
  droppedVoiceMute: boolean;
  /** `amoji.mute.v1` was a stored mute with no this-session choice → cleared. */
  droppedMasterMute: boolean;
  /** Session stash that can replay Mute-all after chat → cleared. */
  droppedPriorMasterMute: boolean;
  /** The audio-door note is not a gate; a stale copy was cleared. */
  droppedReadyNote: boolean;
  /** Invalid OS-voice pins (empty / non-string names) were removed. */
  droppedInvalidVoicePins: number;
  /** `amoji.prefs.v1` was rewritten by the schema migration. */
  migratedPrefs: boolean;
}

function sanitizeOsVoicePins(raw: unknown): { valid: Record<string, unknown>; dropped: number } {
  const locales = new Set(['yue', 'zh', 'ja', 'en']);
  const genders = new Set(['female', 'male']);
  const valid: Record<string, unknown> = {};
  let dropped = 0;
  if (!raw || typeof raw !== 'object') return { valid, dropped: 0 };
  for (const [locale, perGender] of Object.entries(raw as Record<string, unknown>)) {
    if (!locales.has(locale) || !perGender || typeof perGender !== 'object') {
      dropped += 1;
      continue;
    }
    const bucket: Record<string, unknown> = {};
    for (const [gender, pin] of Object.entries(perGender as Record<string, unknown>)) {
      if (!genders.has(gender) || !pin || typeof pin !== 'object') {
        dropped += 1;
        continue;
      }
      const name = (pin as { name?: unknown }).name;
      const lang = (pin as { lang?: unknown }).lang;
      if (typeof name !== 'string' || !name.trim()) {
        dropped += 1;
        continue;
      }
      bucket[gender] = { name: name.trim(), lang: typeof lang === 'string' ? lang : '' };
    }
    if (Object.keys(bucket).length) valid[locale] = bucket;
  }
  return { valid, dropped };
}

/**
 * Self-heal persisted audio state. Idempotent, synchronous, no network, no
 * user-visible output when there is nothing to repair.
 */
export function repairStoredAudioState(): AudioRepairReport {
  const report: AudioRepairReport = {
    droppedVoiceMute: false,
    droppedMasterMute: false,
    droppedPriorMasterMute: false,
    droppedReadyNote: false,
    droppedInvalidVoicePins: 0,
    migratedPrefs: false,
  };
  const local = localStore();
  const session = sessionStore();
  const choice = readAudioSessionChoice();

  // 1) Voice replies (`amoji.voice.v1`). Missing key already means ON.
  if (local) {
    try {
      const stored = local.getItem(VOICE_MUTE_KEY);
      if (stored !== null && storedMuteIsHonoured('voice', choice)) {
        // The user really did turn her off this session — keep it off.
        if (stored !== 'off') local.setItem(VOICE_MUTE_KEY, 'off');
      } else if (stored !== null) {
        local.removeItem(VOICE_MUTE_KEY);
        report.droppedVoiceMute = stored === 'off';
      }
    } catch {
      /* private mode */
    }

    // 2) Master mute (`amoji.mute.v1`). Missing key already means UNMUTED.
    try {
      const stored = local.getItem(MASTER_MUTE_KEY);
      if (stored !== null && storedMuteIsHonoured('master', choice)) {
        if (stored !== 'on') local.setItem(MASTER_MUTE_KEY, 'on');
      } else if (stored !== null) {
        local.removeItem(MASTER_MUTE_KEY);
        report.droppedMasterMute = stored === 'on' || stored === 'off';
      }
    } catch {
      /* private mode */
    }

    // 3) Invalid OS-voice pins degrade to the default voice instead of silence.
    try {
      const raw = local.getItem(OS_VOICE_KEY);
      if (raw !== null) {
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(raw) as unknown;
        } catch {
          parsed = null;
        }
        const { valid, dropped } = sanitizeOsVoicePins(parsed);
        report.droppedInvalidVoicePins = dropped;
        if (dropped > 0) {
          if (Object.keys(valid).length) local.setItem(OS_VOICE_KEY, JSON.stringify(valid));
          else local.removeItem(OS_VOICE_KEY);
        }
      }
    } catch {
      /* private mode */
    }

    // 4) `amoji.prefs.v1` — versioned whitelist migration (drops unknown
    //    mute/ready/voice fields; see PREFS_SCHEMA_VERSION in prefs.ts).
    try {
      const before = local.getItem('amoji.prefs.v1');
      loadPrefs();
      const after = local.getItem('amoji.prefs.v1');
      report.migratedPrefs = before !== after;
    } catch {
      /* private mode */
    }
  }

  // 5) Session keys that can replay a mute or claim a dead unlock. Neither is
  //    a gate any more; clearing them keeps a stale copy from lying to the room.
  if (session) {
    try {
      if (session.getItem(CHAT_AUDIO_PRIOR_MUTE_KEY) !== null) {
        session.removeItem(CHAT_AUDIO_PRIOR_MUTE_KEY);
        report.droppedPriorMasterMute = true;
      }
      if (session.getItem(CHAT_AUDIO_READY_KEY) !== null) {
        session.removeItem(CHAT_AUDIO_READY_KEY);
        report.droppedReadyNote = true;
      }
    } catch {
      /* ignore */
    }
  }

  return report;
}

export interface SoundResetReport {
  cleared: string[];
}

/**
 * The one-tap escape hatch. Restores every AUDIO default:
 *  • voice replies ON, master mute OFF, neural tier ON, no OS-voice pins;
 *  • the audio-door notes and this session's mute choices are forgotten;
 *  • `voiceVol` back to DEFAULT_VOLUME.
 *
 * `unlock` runs synchronously inside the caller's real tap so iOS actually
 * releases the speaker (the tap is the gesture). This function never speaks.
 */
export function resetSoundSettings(opts: { unlock?: () => void } = {}): SoundResetReport {
  const cleared: string[] = [];
  const local = localStore();
  const session = sessionStore();

  for (const key of [VOICE_MUTE_KEY, NEURAL_VOICE_KEY, OS_VOICE_KEY]) {
    if (!local) break;
    try {
      if (local.getItem(key) !== null) {
        local.removeItem(key);
        cleared.push(key);
      }
    } catch {
      /* ignore */
    }
  }

  for (const key of [CHAT_AUDIO_READY_KEY, CHAT_AUDIO_PRIOR_MUTE_KEY, AUDIO_SESSION_CHOICE_KEY]) {
    if (!session) break;
    try {
      if (session.getItem(key) !== null) {
        session.removeItem(key);
        cleared.push(key);
      }
    } catch {
      /* ignore */
    }
  }

  // Unmute through the one code path that emits the event + resumes engines.
  // It writes `'off'`, which is the unmuted value; the key is then dropped so
  // the fresh default is "absent = on".
  if (isMasterMuted()) {
    try {
      setMasterMuted(false);
    } catch {
      /* ignore */
    }
  }
  if (local) {
    try {
      if (local.getItem(MASTER_MUTE_KEY) !== null) {
        local.removeItem(MASTER_MUTE_KEY);
        cleared.push(MASTER_MUTE_KEY);
      }
    } catch {
      /* ignore */
    }
  }

  // Keep every known pref, reset only the audio one; the paid/legal flags and
  // the companion pick are deliberately untouched.
  try {
    const prefs = loadPrefs();
    if (prefs.voiceVol !== DEFAULT_VOLUME) savePrefs({ ...prefs, voiceVol: DEFAULT_VOLUME });
  } catch {
    /* private mode */
  }

  // Run the unlock inside the tap before the async engine resumes.
  try {
    opts.unlock?.();
  } catch {
    /* ignore */
  }
  try {
    kickOutputsSyncAfterUnmute();
  } catch {
    /* ignore */
  }
  try {
    if (typeof window !== 'undefined') void restoreOutputsAfterUnmute();
  } catch {
    /* ignore */
  }

  return { cleared };
}
