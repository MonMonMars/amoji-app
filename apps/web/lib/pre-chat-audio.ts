'use client';

import { isDevMode } from './dev-mode';
import { isMasterMuted, setMasterMuted } from './master-mute';

/**
 * Session record of what the owner chose at the door. This is a NOTE, not a
 * gate: it is never read to decide whether the door still needs asking. See
 * the readiness comment below for why reading it was a bug.
 */
export const CHAT_AUDIO_READY_KEY = 'amoji.chatAudio.ready.v1';
export const CHAT_AUDIO_PRIOR_MUTE_KEY = 'amoji.chatAudio.priorMasterMute.v1';

/** Did the owner say "I heard her" ('yes') or come in without sound ('no')? */
export type ChatAudioEntry = 'yes' | 'no';

/**
 * READINESS IS PER DOCUMENT LOAD — deliberately in memory only.
 *
 * The browser's audio unlock (and its "this document has had a user gesture"
 * flag) dies with the document. A reload, a PWA relaunch or a bfcache restore
 * therefore loses the unlock while a `sessionStorage` flag survives — so the
 * room would mount "already ready", never get the tap that unlocks sound, and
 * every voice line / music cue / one-shot would be refused silently. The owner
 * reported exactly that: "Now have no voice and no sound at all."
 *
 * So the flag lives in module scope: a new document starts with `null` and the
 * door is asked again. `pagehide` clears it as well, for the bfcache case where
 * the module survives but the document did not really stay live.
 */
let entryThisLoad: ChatAudioEntry | null = null;
let skippedThisLoad = false;
let pagehideArmed = false;

/**
 * J-100 (2026-12-12) — 'off' is a NOTE about the door, never a verdict about
 * the room. The owner reported the amber "sound not confirmed" banner painting
 * itself the instant the room mounted and then retiring on its own a moment
 * later ("these two pop up still pop up at the beginning and disappear itself
 * soon"): the greeting really did sound, so `noteSoundObserved()` promoted
 * 'off' → 'ready' and the alarm vanished under his eyes.
 *
 * An alarm needs evidence. This flag is only set by a real playback attempt
 * that produced NO audio start — the same 8s no-sound proof the tap-to-replay
 * watchdog uses (`lib/voice.ts` `armNoAudioWatchdog`). Until then the notice is
 * simply not rendered, so "we could not confirm sound at the door" can no
 * longer masquerade as "your sound is broken".
 */
let silenceProvenThisLoad = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const cb of [...listeners]) {
    try {
      cb();
    } catch {
      /* one bad subscriber must not stop the rest */
    }
  }
}

function resetThisLoad(): void {
  entryThisLoad = null;
  skippedThisLoad = false;
  silenceProvenThisLoad = false;
  try {
    if (typeof window !== 'undefined') window.sessionStorage.removeItem(CHAT_AUDIO_READY_KEY);
  } catch {
    /* ignore */
  }
  emit();
}

/** Cold-start blocker → gate → room (ready) or room + honest "sound off". */
export type ChatAudioGateState = 'boot' | 'gate' | 'ready' | 'off';

export function canBypassChatAudioGate(): boolean {
  if (!isDevMode()) return false;
  if (typeof window === 'undefined') return false;
  try {
    const q = new URLSearchParams(window.location.search);
    return q.get('skipAudioGate') === '1' || q.get('skipAudioGate') === 'true';
  } catch {
    return false;
  }
}

/**
 * What /chat must render right now.
 *  - 'boot'  — server / first paint; render an opaque blocker (never the room)
 *  - 'gate'  — this document has not answered the door yet
 *  - 'ready' — answered with sound on; the room may mount
 *  - 'off'   — answered "no sound" or dismissed; the room mounts, honestly
 */
export function chatAudioGateState(): ChatAudioGateState {
  if (typeof window === 'undefined') return 'boot';
  if (canBypassChatAudioGate()) return 'ready';
  if (entryThisLoad === 'yes') return 'ready';
  if (entryThisLoad === 'no' || skippedThisLoad) return 'off';
  return 'gate';
}

/** True once this document has answered the door (with or without sound). */
export function hasChatAudioReady(): boolean {
  const state = chatAudioGateState();
  return state === 'ready' || state === 'off';
}

/**
 * Called from a real gesture only: the gate's Enter tap, or the in-room
 * "turn sound on" notice. Marking ready on mount was the pass-through bug — it
 * declared audio unlocked before any gesture existed.
 */
export function markChatAudioReady(heard: ChatAudioEntry = 'yes'): void {
  entryThisLoad = heard;
  skippedThisLoad = false;
  // A fresh answer at the door re-opens the question: no silence evidence
  // carried over from an earlier line may keep an alarm up.
  silenceProvenThisLoad = false;
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(CHAT_AUDIO_READY_KEY, heard === 'yes' ? '1' : 'no');
    }
  } catch {
    /* ignore */
  }
  emit();
}

/**
 * Observed success: some tier genuinely started playing audible output.
 *
 * `'off'` is only a NOTE that sound was not confirmed at the door — it is not a
 * verdict, and it must not outlive the evidence. The moment a real line, clip
 * or greeting actually starts (the tier's own audio-start callback in
 * `lib/voice.ts` `markVoiceStarted()`), the "we could not confirm sound" notice
 * is disproven, so promote `'off'` → `'ready'` and emit so the room re-renders
 * without the banner.
 *
 * Deliberately narrow:
 *  - never touches `'gate'` / `'boot'`: a document that has not answered the
 *    door must still show it (the gate's own test line is audible while still
 *    on `'gate'`, so this must be a no-op there);
 *  - no-op once `'ready'`, so the per-line callback does not re-render the room;
 *  - never called on mount — only from a real playback-start signal.
 */
export function noteSoundObserved(): void {
  if (chatAudioGateState() !== 'off') return;
  entryThisLoad = 'yes';
  skippedThisLoad = false;
  silenceProvenThisLoad = false;
  try {
    if (typeof window !== 'undefined') window.sessionStorage.setItem(CHAT_AUDIO_READY_KEY, '1');
  } catch {
    /* ignore */
  }
  emit();
}

/**
 * Escape hatch (gate crashed / owner dismissed). The room is never trapped:
 * typing must always work. State becomes 'off' so the room says sound is off.
 */
export function skipChatAudioForThisLoad(): void {
  skippedThisLoad = true;
  entryThisLoad = null;
  silenceProvenThisLoad = false;
  emit();
}

/**
 * REAL evidence that the room is silent: a line was attempted and no tier's
 * audio-START callback fired (the same event that arms the tap-to-replay chip).
 * Only then does the in-room "sound not confirmed" notice earn the screen.
 *
 * Narrow on purpose:
 *  - no-op unless the door answered 'off' (a 'ready' room must never grow an
 *    alarm, and the gate's own test line can fail while the door is 'gate');
 *  - idempotent, so a second silent line does not re-render the room.
 */
export function noteSilenceProven(): void {
  if (chatAudioGateState() !== 'off') return;
  if (silenceProvenThisLoad) return;
  silenceProvenThisLoad = true;
  emit();
}

/** Should the room paint the amber "sound not confirmed" notice right now? */
export function chatSoundNoticeArmed(): boolean {
  return chatAudioGateState() === 'off' && silenceProvenThisLoad;
}

/** Forget this load's answer — asks the door again, in place (dev / recovery). */
export function resetChatAudioGateForThisLoad(): void {
  resetThisLoad();
}

/** Same-tab subscription for the /chat guard. */
export function subscribeChatAudio(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  listeners.add(cb);
  if (!pagehideArmed) {
    pagehideArmed = true;
    try {
      window.addEventListener('pagehide', resetThisLoad);
    } catch {
      /* ignore */
    }
  }
  return () => {
    listeners.delete(cb);
  };
}

export function stashPriorMasterMuteForChat(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(CHAT_AUDIO_PRIOR_MUTE_KEY, isMasterMuted() ? 'on' : 'off');
  } catch {
    /* ignore */
  }
}

export function restorePriorMasterMuteAfterChat(): void {
  if (typeof window === 'undefined') return;
  try {
    const v = window.sessionStorage.getItem(CHAT_AUDIO_PRIOR_MUTE_KEY);
    window.sessionStorage.removeItem(CHAT_AUDIO_PRIOR_MUTE_KEY);
    if (v === 'on') setMasterMuted(true);
    else if (v === 'off') setMasterMuted(false);
  } catch {
    /* ignore */
  }
}
