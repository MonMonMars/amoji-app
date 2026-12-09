'use client';
/**
 * WHEN MAY A PAGE LIFECYCLE EVENT END THE MICROPHONE? — one pure rule.
 *
 * WHY THIS FILE EXISTS (owner, 2026-12-09)
 * ----------------------------------------
 * 「感覺上在聊天室中那個咪很快便自己關掉，我再開他又自己關掉」
 * 「在電腦PC沒有問題，這問題只出現在iPhone的瀏覽器上面」
 *
 * A close that reproduces on EVERY re-open, with the same short life, is a rule
 * firing unconditionally — not a silence endpointer finishing an utterance
 * (that would vary with how long and how loudly he spoke). The chat room had
 * exactly one iPhone-only rule of that shape: `visibilitychange` called
 * `endVoiceMode()` the moment `document.hidden` was true.
 *
 * On iOS Safari `hidden` is not only "he switched tabs". The permission sheet,
 * the app switcher preview, a phone call banner, a screen lock, and WebKit's
 * own backgrounding can each flip the flag for a single frame on a phone that
 * is still holding a live capture. A one-frame flag is not evidence that the
 * speech session died, yet the old handler treated it as proof and tore the
 * microphone down — on every tap, at the same short interval.
 *
 * THE RULE
 * --------
 *   - `pagehide` / navigation → end now. The page really is going away, and a
 *     capture that outlives it is a leaked microphone.
 *   - `hidden` → end only after it has PERSISTED for `MIC_HIDDEN_GRACE_MS`.
 *     A `visible` that arrives first cancels it, and a LATE timer tick is
 *     re-checked against the live document instead of being read as evidence
 *     (a phone's main thread can stall a timer by hundreds of ms while the
 *     Three.js scene renders; a late tick is not a long hide).
 *
 * PURE MODULE: no document, no timers. `ChatPanel` feeds it timestamps and
 * executes its answer, so the rule is directly testable — including the
 * one-frame blip the old code could not survive.
 */

/**
 * How long a hidden page must stay hidden before a live speech session is
 * considered dead. Chosen above the longest plausible non-backgrounding blip
 * (a permission sheet, an app-switcher preview, a call banner) and well below
 * the time WebKit needs to tear a capture down for real.
 */
export const MIC_HIDDEN_GRACE_MS = 1_200;

/** Why the page says the session should end, if it says so at all. */
export type MicLifecycleReason = 'pagehide' | 'hidden';

export interface MicLifecycleEnd {
  end: true;
  reason: MicLifecycleReason;
  /** How long the page had been hidden. `pagehide` is immediate → 0. */
  hiddenMs: number;
}

export interface MicLifecycleHold {
  end: false;
}

export type MicLifecycleDecision = MicLifecycleEnd | MicLifecycleHold;

export interface MicLifecycleInput {
  /** `pagehide` fires once, as the document is being discarded. */
  pageHide?: boolean;
  /**
   * True when the page is hidden at the moment of asking. Read it LIVE from
   * the document — a timer's lateness is not evidence of a long hide.
   */
  hidden: boolean;
  /** `performance.now()`-style timestamp when hidden was first observed. */
  hiddenSince: number | null;
  /** `performance.now()`-style timestamp right now. */
  now: number;
  graceMs?: number;
}

/**
 * The one decision. A late timer that fires after the page became visible
 * again is a HOLD, because `hidden` is re-read rather than remembered.
 */
export function decideMicLifecycleEnd(input: MicLifecycleInput): MicLifecycleDecision {
  if (input.pageHide) return { end: true, reason: 'pagehide', hiddenMs: 0 };
  if (!input.hidden || input.hiddenSince === null) return { end: false };
  const grace = input.graceMs ?? MIC_HIDDEN_GRACE_MS;
  const hiddenMs = Math.max(0, input.now - input.hiddenSince);
  if (hiddenMs < grace) return { end: false };
  return { end: true, reason: 'hidden', hiddenMs };
}

/** True when the session must survive this lifecycle event. */
export function micLifecycleHolds(input: MicLifecycleInput): boolean {
  return !decideMicLifecycleEnd(input).end;
}

/**
 * Whether this platform is the one the old unconditional rule hurt. Used only
 * to decide whether to *show* the trace line, never to change the rule.
 */
export function lifecycleBlipsArePhoneShaped(userAgent: string): boolean {
  return /iPhone|iPad|iPod/i.test(userAgent);
}

/* ------------------------------------------------------------------ *
 * The watcher — the rule wired to a page, with a late tick treated as late
 * ------------------------------------------------------------------ */

export interface MicLifecycleHost {
  /** Read LIVE from the document. */
  isHidden(): boolean;
  now(): number;
  /** The session really has been hidden past the grace. */
  onHiddenSettled(hiddenMs: number): void;
  /** The document is being discarded. Ends immediately. */
  onPageHide(): void;
  /** Observability only; never load-bearing. */
  onEvent?(tag: string, note?: string): void;
  graceMs?: number;
  setTimeout?: (fn: () => void, ms: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
}

export interface MicLifecycleWatch {
  /** Feed a `visibilitychange`. */
  visibility(): void;
  /** Feed a `pagehide`. */
  pageHide(): void;
  /** Cancel any pending grace timer (unmount / new session). */
  stop(): void;
  /** Milliseconds the page has been continuously hidden, or null. */
  hiddenFor(): number | null;
}

export function createMicLifecycleWatch(host: MicLifecycleHost): MicLifecycleWatch {
  const grace = host.graceMs ?? MIC_HIDDEN_GRACE_MS;
  const setTimer = host.setTimeout ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer = host.clearTimeout ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  let hiddenSince: number | null = null;
  let timer: unknown = null;
  // A real hidden spell settles the session once — whether the timer won the
  // race or the page came back first with the timer suspended (iOS does this).
  let settled = false;

  const cancel = () => {
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
  };

  const settle = (hiddenMs: number) => {
    if (settled) return;
    settled = true;
    host.onHiddenSettled(hiddenMs);
  };

  return {
    visibility() {
      const now = host.now();
      if (!host.isHidden()) {
        const was = hiddenSince === null ? 0 : Math.max(0, Math.round(now - hiddenSince));
        hiddenSince = null;
        cancel();
        host.onEvent?.('visible', was ? `hidden:${was}ms` : undefined);
        // THE TIMER MAY NEVER HAVE BEEN DELIVERED. A truly backgrounded page on
        // iOS suspends timers; without this the session stays "armed" over a
        // capture WebKit already tore down. A short blip is still a HOLD.
        if (was >= grace) settle(was);
        return;
      }
      const alreadyHidden = hiddenSince !== null;
      if (!alreadyHidden) {
        hiddenSince = now;
        settled = false;
      }
      host.onEvent?.('hidden', alreadyHidden ? 'still' : undefined);
      // A repeated "still hidden" must not push the grace deadline back: the
      // rule is about how long the page has been hidden, not about the last
      // event Safari happened to deliver.
      if (alreadyHidden) return;
      cancel();
      // Re-check at the deadline instead of trusting that the timer means
      // "it is still hidden now": a stalled main thread can deliver this
      // hundreds of ms late, after the page came back.
      timer = setTimer(() => {
        timer = null;
        const at = host.now();
        const decision = decideMicLifecycleEnd({
          hidden: host.isHidden(),
          hiddenSince,
          now: at,
          graceMs: grace,
        });
        if (!decision.end) {
          // We just OBSERVED a visible page. Forget the hidden spell, so a
          // delayed `visibilitychange` cannot retroactively call it a long hide.
          hiddenSince = null;
          host.onEvent?.('hidden-blip', 'kept');
          return;
        }
        settle(decision.hiddenMs);
      }, grace + 50);
    },
    pageHide() {
      cancel();
      host.onPageHide();
    },
    stop() {
      cancel();
      hiddenSince = null;
      // A new session starts clean: the next real hide may settle it.
      settled = false;
    },
    hiddenFor() {
      if (hiddenSince === null) return null;
      return Math.max(0, Math.round(host.now() - hiddenSince));
    },
  };
}
