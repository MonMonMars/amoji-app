'use client';
/**
 * ONE AUDIO PROBLEM, ONE MESSAGE (owner, 2026-12-09).
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * 「It has a pop up of mic not working on the top. And another pop up of mic
 *  not working at bottom.」
 *
 * Two independent surfaces could be visible at once on a phone:
 *
 *   1. the room's mic failure notice  — `components/ChatPanel.tsx`
 *      (`data-testid="mic-issue"`), amber, in the composer dock at the BOTTOM;
 *   2. the "sound is off" notice      — `components/RequireChatAudio.tsx`
 *      → `ChatSoundOffNotice` (`data-testid="chat-sound-off"`), amber and
 *      `fixed inset-x-3 top-14`, i.e. at the TOP, mounted OUTSIDE the room.
 *
 * Both are legitimate on their own, but together they read as two broken
 * microphones — and the top one's button turns sound on, which makes her
 * speak. On a phone that playback used to take the exclusive audio session and
 * kill the live capture, re-raising BOTH notices: the loop the owner described
 * (「I press the button on the pop up. The character start idle talking and jam
 * the mic button again and the pop up comes again」).
 *
 * THE RULE
 * --------
 * One owner of the single audio-attention slot, with fixed precedence:
 *
 *     mic  >  sound  >  none
 *
 * The mic notice wins: it is the more specific, actionable problem, and the
 * sound-off state stays reachable from Settings. When the mic notice clears,
 * the sound notice may return — nothing is lost, only de-duplicated.
 *
 * PURE MODULE: a tiny store with no React import, so the precedence is testable
 * directly and both surfaces read one source of truth (M-5: a decision made in
 * one place cannot be bypassed in another).
 */

/** A surface that may want the audio-attention slot. */
export type AudioAttentionClaim = 'mic' | 'sound';

/** Who owns the slot right now. */
export type AudioAttentionOwner = AudioAttentionClaim | 'none';

const RANK: Readonly<Record<AudioAttentionClaim, number>> = { sound: 1, mic: 2 };

const claims = new Set<AudioAttentionClaim>();
const listeners = new Set<() => void>();

/** Snapshot cached for `useSyncExternalStore` (it must be referentially stable). */
let cachedOwner: AudioAttentionOwner = 'none';

function computeOwner(): AudioAttentionOwner {
  let best: AudioAttentionOwner = 'none';
  for (const claim of claims) {
    if (best === 'none' || RANK[claim] > RANK[best]) best = claim;
  }
  return best;
}

function publish(): void {
  const next = computeOwner();
  if (next === cachedOwner) return;
  cachedOwner = next;
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      /* a broken subscriber must never break the room */
    }
  }
}

/** The current winner (a stable string, safe as a `useSyncExternalStore` read). */
export function audioAttentionOwner(): AudioAttentionOwner {
  return cachedOwner;
}

/** Subscribe to changes (shaped for `useSyncExternalStore`). */
export function subscribeAudioAttention(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Add a claim. The highest-ranked live claim wins. */
export function claimAudioAttention(claim: AudioAttentionClaim): void {
  if (claims.has(claim)) return;
  claims.add(claim);
  publish();
}

/** Drop a claim; the slot recomputes from whatever remains. */
export function releaseAudioAttention(claim: AudioAttentionClaim): void {
  if (!claims.delete(claim)) return;
  publish();
}

/**
 * True when a specific surface must stay hidden because a higher-ranked one
 * owns the slot. The sound notice uses it; the mic notice always shows.
 */
export function audioAttentionHides(claim: AudioAttentionClaim): boolean {
  const owner = audioAttentionOwner();
  return owner !== 'none' && owner !== claim && RANK[owner] > RANK[claim];
}

/** Vitest only — module state must not leak between cases. */
export function __resetAudioAttentionForTests(): void {
  claims.clear();
  cachedOwner = 'none';
  listeners.clear();
}
