'use client';
// Settings → 🔊 Voice → "Background sound": one switch for NON-SPEECH
// background audio (ambient scene beds, backing band, song/dance beds).
//
// Owner ask (2026-11-24): "add a button at the setting page, allow user mute
// the background sound." What he was hearing and could not turn off:
//   • the procedural backing band + Karplus-Strong piano (lib/music.ts),
//   • the premade song-bed / stream loops ("song-bed/*") — dance + sing beds,
//   • the ambient scene beds (rain, fire, wind, crickets… in lib/sfx.ts).
//
// Owner ask (2026-12-21): 「Disable the background sound. Since it always
// lagged when the program lag.」 Background sound is now **OFF by default**:
// the ambient bed never starts on load / chat / loading / character select,
// and no BGM timer or audio graph is created while disabled. The Settings
// switch is the opt-in — turning it ON enables background sound again.
//
// Scope is deliberately the BACKGROUND layer only. Her spoken voice is a
// different sound system end to end (gTTS / Edge / the browser's built-in
// speech engine, via lib/voice.ts) and is never touched here — that is what
// "Mute all" (lib/master-mute.ts) is for. One-shot foley (poke, giggle, UI
// tick) and the Settings volume steps also stay: they are short effects tied
// to something the user just did, not a sound that plays on its own.
//
// Shape of the module follows master-mute.ts on purpose — one persisted
// localStorage flag, one CustomEvent so already-playing loops duck inside the
// click, and appliers in the audio engines that read the flag:
//   • music.ts  → applyBackgroundSoundMute()  (band, piano, song-bed, stream)
//   • sfx.ts    → applyAmbientMute()          (scene bed)
// Default is MUTED/OFF. A missing key is the off state; only an explicit
// `'off'` write (the Settings opt-in) enables background sound. The key is
// versioned so an older `amoji.bgm-mute.v1` left at `'off'` by the previous
// default-unmuted build cannot turn background sound back on by accident.

export const BACKGROUND_SOUND_KEY = 'amoji.bgm-mute.v2';
const KEY = BACKGROUND_SOUND_KEY;
const EVENT = 'amoji:background-sound';

/** True unless the user explicitly opted in (`'off'`) to background sound. */
export function isBackgroundSoundMuted(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

/** True only after an explicit opt-in (`amoji.bgm-mute.v2 === 'off'`). */
export function isBackgroundSoundEnabled(): boolean {
  return !isBackgroundSoundMuted();
}

/** Undefined-safe read for callers that can run during SSR. */
export function backgroundSoundOnFactor(): number {
  return isBackgroundSoundMuted() ? 0 : 1;
}

/** Same-tab CustomEvent + cross-tab `storage` — mirrors master-mute. */
export function subscribeBackgroundSound(cb: (muted: boolean) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onCustom = (e: Event) => {
    const d = (e as CustomEvent).detail as { muted?: boolean } | undefined;
    cb(typeof d?.muted === 'boolean' ? d.muted : isBackgroundSoundMuted());
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb(isBackgroundSoundMuted());
  };
  window.addEventListener(EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

function emit(muted: boolean): void {
  try {
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { muted } }));
  } catch {
    /* ignore */
  }
}

/**
 * Persist + announce. The event fires before anything else so live loops duck
 * inside the same click that toggled the switch.
 */
export function setBackgroundSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEY, muted ? 'on' : 'off');
  } catch { /* storage blocked — the toggle still lasts for this page */ }
  emit(muted);
}

export function toggleBackgroundSoundMuted(): boolean {
  const next = !isBackgroundSoundMuted();
  setBackgroundSoundMuted(next);
  return next;
}
