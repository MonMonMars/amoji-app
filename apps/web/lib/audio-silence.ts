'use client';
// ONE explicit "silence everything" routine, for leaving the chat room and for
// opening the Settings sheet.
//
// Owner report 2026-12-01: "the character keep talking when I enter the
// character selection page, please make all sound and voice stop at character
// select page and setting page."
//
// WHY THE OLD TEARDOWN WAS NOT ENOUGH (root cause, stated plainly):
//   • components/ChatPanel.tsx's unmount cleanup stopped the mic + VAD and the
//     ambient bed only. Nothing called stopSpeaking(), so lib/voice.ts's serial
//     LineQueue kept its `playing` latch and its ACTIVE job: the gTTS tier owns
//     a detached <audio> element at module scope (lib/gtts.ts `currentAudio`,
//     outside React), and it simply kept playing across the client-side route
//     change. Every queued job behind it then started on schedule. A
//     performance bed (lib/music.ts, `perfPreserve`) and reaction clips
//     (lib/play-voice-clip.ts) were untouched for the same reason.
//   • Speech is module state, not React state: a reply fetch that resolves
//     after unmount (ChatPanel's `turnGen` guard is per-instance) or an idle
//     timer still calls speak() on the select page. A one-shot stop cannot
//     prevent a NEW line a beat later, which is exactly the recurring
//     "it starts talking again after I stopped it" class in this repo.
//
// So this module does two things:
//   1. stop every output channel, explicitly (see the list below);
//   2. CLOSE lib/chat-speech-gate.ts so the unmounted chat pipeline cannot
//      start another line until the chat room (or a deliberate Settings
//      audition) re-opens it.
//
// Every channel is named here on purpose: a future change inside one engine
// must not be able to leave a channel audible behind this routine.
//   speech queue + every TTS tier + captions + lip sync → voice.stopSpeaking()
//   reaction SFX / gesture + overlay clips            → play-voice-clip.stopVoiceClip()
//   backing band / piano / song + dance beds          → music.endPerformanceMusic()
//   ambient scene bed                                 → sfx.ambientStop()
//   any raw <audio>/<video> we do not own             → pause()
//   the browser speechSynthesis queue                 → cancel(), twice (see below)
//
// Deliberately NOT touched:
//   • lib/master-mute.ts — Mute All keeps its own semantics and its own
//     async silence pass; this routine is route/overlay driven, not a mute.
//   • voice / TTS voice-selection modules (voice-capability, edge-tts,
//     voice-extras) — a Mandarin fix is in flight there.
//   • lib/sfx.ts recipes and the music performance profiles.

import { chatSpeechGateOpen, closeChatSpeechGate, openChatSpeechGate } from './chat-speech-gate';
import { endPerformanceMusic } from './music';
import { stopVoiceClip } from './play-voice-clip';
import {
  ambientStart, ambientStop, holdAmbientForSettings, releaseAmbientHold,
} from './sfx';
import { stopSpeaking } from './voice';
import { isBackgroundSoundMuted } from './background-sound';

export type AudioSilenceReason = 'left-chat' | 'settings-open';

/**
 * Chrome/WebKit can resurrect an utterance queued in the same tick as
 * cancel(), and the OS voice queue drains a task or two later — the "queued
 * utterance re-fires after you stop it" bug. stopSpeaking() already cancels
 * once; two more cancels on later tasks make the stop stick. They never start
 * anything, so they cannot undo a NEW line the user asks for.
 */
const LATE_QUEUE_CANCELS_MS = [0, 160] as const;

let silenceCount = 0;
let lastReason: AudioSilenceReason | null = null;
let lastSilenceAt = 0;
const lateCancelTimers = new Set<ReturnType<typeof setTimeout>>();

function cancelBrowserSpeechQueueLate(): void {
  if (typeof speechSynthesis === 'undefined') return;
  for (const ms of LATE_QUEUE_CANCELS_MS) {
    const id = setTimeout(() => {
      lateCancelTimers.delete(id);
      try {
        speechSynthesis.cancel();
      } catch {
        /* engine unavailable */
      }
    }, ms);
    lateCancelTimers.add(id);
  }
}

/**
 * Pause AND rewind media we do not own (a stale bed element, a probe, a
 * preview). Pausing alone leaves `currentTime` mid-line: the next `play()` on
 * that element resumes the sentence the owner just silenced, and a paused bed
 * that is later un-muted audibly "jumps back in" where it stopped. Rewinding is
 * part of the stop.
 */
function pauseStrayMediaElements(): void {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('audio, video').forEach((node) => {
    const el = node as HTMLMediaElement;
    try {
      if (!el.paused) el.pause();
    } catch {
      /* ignore */
    }
    try {
      el.currentTime = 0;
    } catch {
      /* live stream / not seekable */
    }
  });
}

/**
 * Stop EVERY output, now. Synchronous on purpose — it runs from a route
 * teardown and from the Settings sheet's open effect, where a deferred pass
 * would leave a beat of sound.
 *
 * Safe to call repeatedly (every engine's stop is idempotent) and safe to call
 * when nothing is playing (e.g. opening Settings in a silent room).
 */
export function silenceAllAudio(reason: AudioSilenceReason = 'left-chat'): void {
  if (typeof window === 'undefined') return;
  // Close the gate BEFORE the stop: a reply/idle callback that resolves inside
  // this pass must not be able to enqueue a line behind the cut.
  closeChatSpeechGate();
  silenceCount += 1;
  lastReason = reason;
  lastSilenceAt = Date.now();
  try { stopSpeaking(); } catch { /* one engine must not block the others */ }
  try { stopVoiceClip(); } catch { /* ignore */ }
  try { endPerformanceMusic(); } catch { /* ignore */ }
  try { ambientStop(); } catch { /* ignore */ }
  // Opening Settings is not a teardown of the scene, it is a PAUSE of the room.
  // Hold the bed so a backdrop tapped inside the sheet cannot start sound
  // underneath it (owner: "make all sound and voice stop ... at setting page");
  // resumeAmbientAfterSettings() releases the hold and restores the newest id.
  // A real teardown (leaving the room) ends any hold instead — the sheet is
  // gone with the room, and a stale hold would silence the next visit.
  if (reason === 'settings-open') {
    try { holdAmbientForSettings(); } catch { /* ignore */ }
  } else {
    try { releaseAmbientHold(); } catch { /* ignore */ }
  }
  pauseStrayMediaElements();
  cancelBrowserSpeechQueueLate();
}

/**
 * Re-open speech for the chat room (its mount) or a deliberate Settings
 * audition. This never RESUMES anything that was cut — it only allows the next
 * speak() to run, because restarting a cut sentence mid-way sounds broken.
 */
export function openChatAudio(): void {
  openChatSpeechGate();
}

/**
 * Is this browser pathname the chat room? The raw `window.location.pathname`
 * carries the GitHub Pages base path on live (`/amoji-app/chat`), so a strict
 * `=== '/chat'` never matched there and the ambient bed silently stopped
 * coming back after Settings. Match the last path segment instead.
 */
export function isChatRoomPath(pathname: string | undefined | null): boolean {
  if (!pathname) return false;
  return /(^|\/)chat\/?$/.test(pathname);
}

/**
 * The ambient scene bed is the ONE output allowed back when Settings closes,
 * and ONLY when the user explicitly opted in to background sound (it is off by
 * default — owner 2026-12-21: 「Disable the background sound. Since it always
 * lagged when the program lag.」).
 *
 * Why: it is a continuous background layer (rain / fire / wind / crickets) that
 * ChatPanel re-arms only when its `backgroundId` changes, so stopping it for
 * good would silently remove the scene's atmosphere for the rest of the
 * session. Speech, singing, music and reaction SFX never auto-resume — those
 * are either mid-sentence or tied to a moment that has passed.
 *
 * Guarded so it cannot fight a route change: only re-armed while still in the
 * chat room with the gate open (i.e. not leaving chat).
 */
export function resumeAmbientAfterSettings(backgroundId: string): void {
  if (typeof window === 'undefined') return;
  // The sheet is closing: the hold ends here whatever the guards decide below.
  // Leaving it set would silence the scene for the rest of the session.
  try { releaseAmbientHold(); } catch { /* ignore */ }
  // Owner 2026-12-21: background sound is OFF by default. Closing Settings
  // must not even attempt to start the ambient bed unless the user opted in.
  if (isBackgroundSoundMuted()) return;
  if (!chatSpeechGateOpen()) return;
  try {
    if (!isChatRoomPath(window.location?.pathname)) return;
  } catch {
    return;
  }
  try { ambientStart(backgroundId); } catch { /* ignore */ }
}

/** Diagnostics + tests: how many stops ran, and why the last one ran. */
export function audioSilenceState(): {
  count: number;
  lastReason: AudioSilenceReason | null;
  lastAt: number;
  pendingLateCancels: number;
} {
  return {
    count: silenceCount,
    lastReason,
    lastAt: lastSilenceAt,
    pendingLateCancels: lateCancelTimers.size,
  };
}
