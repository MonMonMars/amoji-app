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
 *     mic  >  replay  >  speaker  >  sound  >  none
 *
 * `replay` is the in-flow tap-to-replay hint for one line that genuinely did
 * not start audio (J-215). It used to float absolutely over the mic button and
 * bypass the slot; now it yields to a real mic failure and hides the vaguer
 * sound banner while it is up.
 *
 * - `mic` is the most specific, actionable problem: a capture really failed and
 *   the notice names the path back (Retry / Reload / iPhone Settings).
 * - `speaker` — RETIRED AS A SURFACE in J-102. The claim still ranks here so
 *   the precedence stays complete and testable, but nothing claims it any
 *   more: a refused `play()` now arms the small tap-to-replay chip
 *   (`armReplayForGesture`), because its fix was always one tap anywhere, not
 *   a second amber panel. The owner read that panel as another "voice not
 *   turned on" popup.
 * - `sound` is the least specific: "we did not confirm sound at the door" is a
 *   note, not a diagnosis, and Settings still reaches it.
 *
 * J-093 (owner: 「few voice not turned on pop up … actually the voice working
 * fine」) folded the speaker gate into this slot. It used to sit OUTSIDE the
 * arbitration, so it could be on screen beside the sound banner (two notices)
 * and, because nothing released it on a real playback start, it could outlive
 * the very evidence that her voice worked.
 *
 * When a higher-ranked notice clears, the lower one may return — nothing is
 * lost, only de-duplicated.
 *
 * PURE MODULE: a tiny store with no React import, so the precedence is testable
 * directly and both surfaces read one source of truth (M-5: a decision made in
 * one place cannot be bypassed in another).
 */

/** A surface that may want the audio-attention slot. */
export type AudioAttentionClaim = 'mic' | 'replay' | 'speaker' | 'sound';

/** Who owns the slot right now. */
export type AudioAttentionOwner = AudioAttentionClaim | 'none';

const RANK: Readonly<Record<AudioAttentionClaim, number>> = {
  sound: 1,
  speaker: 2,
  replay: 3,
  mic: 4,
};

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
 * owns the slot. Every claiming surface uses it; no surface may bypass the
 * store (M-5).
 */
function hidesAgainst(owner: AudioAttentionOwner, claim: AudioAttentionClaim): boolean {
  return owner !== 'none' && owner !== claim && RANK[owner] > RANK[claim];
}

export function audioAttentionHides(
  claim: AudioAttentionClaim,
  owner: AudioAttentionOwner = cachedOwner,
): boolean {
  return hidesAgainst(owner, claim);
}

/**
 * The positive form of the rule, and the one the room renders with: may this
 * claim show right now? `owner` is injectable so precedence is testable for
 * EVERY pair without mutating the singleton.
 */
export function audioAttentionAllows(
  claim: AudioAttentionClaim,
  owner: AudioAttentionOwner = cachedOwner,
): boolean {
  return !hidesAgainst(owner, claim);
}

/** Vitest only — module state must not leak between cases. */
export function __resetAudioAttentionForTests(): void {
  claims.clear();
  cachedOwner = 'none';
  listeners.clear();
}
