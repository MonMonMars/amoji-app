'use client';
// Global UI tick — OPT-IN, off by default.
//
// Owner report 2026-11-30: "I don't know why there are always some ding ding
// sound at the app. please stop those all ding ding sound". The unattributed
// repetition was the ambient scene bed (a 4300 Hz sine tick every ~0.9 s —
// see lib/sfx.ts `crickets`), but the app ALSO ticked on every single button
// press through `lib/sfx.ts playUiClick()`. A click per press is attributable
// in principle, but it is still a high, thin "ding" fired by scroll chevrons,
// toggles and card tiles as well as by deliberate buttons — the same class of
// unexplained feedback the owner asked to stop.
//
// So the tick is now opt-in: `amoji.ui-sounds.v1` must be 'on' before a press
// makes any sound. Default (key absent) is silence. It is one switch, in
// Settings → Voice next to Background sound, and it silences every button
// press in the app at once — the "no UI sounds" control the owner asked for.
//
// This is deliberately NOT folded into `amoji.bgm-mute.v1`: muting background
// music must not be required to stop a button tick, and vice versa. Both still
// obey Mute All (lib/sfx.ts gates every one-shot on `sfxEnabled()`, which
// returns false while master-muted).

const KEY = 'amoji.ui-sounds.v1';
const EVENT = 'amoji:ui-sounds';

/** True only when the owner explicitly turned button ticks on. */
export function isUiSoundsEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
}

function emit(on: boolean): void {
  try {
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { on } }));
  } catch {
    /* ignore */
  }
}

/** Persist + announce. Same-tab CustomEvent + cross-tab `storage` on read. */
export function setUiSoundsEnabled(on: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* storage blocked — the choice still holds for this page */
  }
  emit(on);
}

export function toggleUiSounds(): boolean {
  const next = !isUiSoundsEnabled();
  setUiSoundsEnabled(next);
  return next;
}

export function subscribeUiSounds(cb: (on: boolean) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onCustom = (e: Event) => {
    const d = (e as CustomEvent).detail as { on?: boolean } | undefined;
    cb(typeof d?.on === 'boolean' ? d.on : isUiSoundsEnabled());
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb(isUiSoundsEnabled());
  };
  window.addEventListener(EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}
