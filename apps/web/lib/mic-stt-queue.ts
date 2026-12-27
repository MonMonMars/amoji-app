'use client';
/**
 * STT upload queue — one owner for provisional vs final transcripts (J-174).
 *
 * The always-on room used `partialBusyRef` + `partialGenRef` in ChatPanel:
 * at most one `/stt` partial, dropped requests while busy, and a generation
 * bump on every segment edge. Slow Whisper made that feel stuck on the first
 * clause and let late partials race finals.
 *
 * Pure reducer + tiny runtime:
 *   · one partial in flight; newer partials coalesce (always the latest audio);
 *   · finals invalidate all partial generations;
 *   · barge / new segment cancels in-flight work without painting stale words.
 *
 * J-177: `segment-close` used to bump only `finalGen`. `sttPartialAllowed`
 * still saw the same `segmentGen`, so a late iPhone `/stt` partial could
 * repaint the live caption AFTER the final transcript — owner on `.491`:
 * sticky 「有没有参照」 at the bottom of the chat box.
 */

export interface SttQueueState {
  /** Bumps on each segment open; partials must match to paint. */
  segmentGen: number;
  /** Bumps when a segment closes for final decode — drops stale partials. */
  finalGen: number;
  partialInflight: boolean;
  /** True only while the owner's utterance is still being recorded. */
  segmentOpen: boolean;
}

export function createSttQueue(): SttQueueState {
  return {
    segmentGen: 0,
    finalGen: 0,
    partialInflight: false,
    segmentOpen: false,
  };
}

export type SttQueueEvent =
  | { type: 'segment-open' }
  | { type: 'segment-close' }
  | { type: 'partial-start' }
  | { type: 'partial-done' }
  | { type: 'barge' }
  | { type: 'reset' };

export function reduceSttQueue(state: SttQueueState, event: SttQueueEvent): SttQueueState {
  switch (event.type) {
    case 'segment-open':
      return {
        ...state,
        segmentGen: state.segmentGen + 1,
        segmentOpen: true,
      };
    case 'segment-close':
      return {
        ...state,
        finalGen: state.finalGen + 1,
        segmentOpen: false,
      };
    case 'partial-start':
      return { ...state, partialInflight: true };
    case 'partial-done':
      return { ...state, partialInflight: false };
    case 'barge':
    case 'reset':
      return {
        segmentGen: state.segmentGen + 1,
        finalGen: state.finalGen + 1,
        partialInflight: false,
        segmentOpen: false,
      };
    default:
      return state;
  }
}

/** A partial may update the live caption only while this segment is open. */
export function sttPartialAllowed(state: SttQueueState, atSegmentGen: number): boolean {
  return state.segmentOpen && atSegmentGen === state.segmentGen;
}

/** A final transcript may become a turn only if no newer segment opened. */
export function sttFinalAllowed(state: SttQueueState, atSegmentGen: number): boolean {
  return atSegmentGen === state.segmentGen;
}

export interface SttPartialRunner {
  /** Start or coalesce a partial; `run` is invoked when the slot is free. */
  requestPartial(
    segmentGen: number,
    run: () => Promise<void>,
  ): void;
  onSegmentOpen(): number;
  onSegmentClose(): void;
  /**
   * J-225: the utterance entered its close window (close cut in flight).
   * Drop any coalesced partial and refuse new ones so the final upload is the
   * ONLY `/stt` request racing for the phone's socket / Worker.
   */
  onClosing(): void;
  /** J-225: voice returned after the close cut — reopen provisional words. */
  onReopen(): void;
  onBarge(): void;
  snapshot(): SttQueueState;
}

/**
 * Imperative helper for React callers. Generation numbers are returned from
 * `onSegmentOpen` and captured by each partial/final handler.
 */
export function createSttPartialRunner(): SttPartialRunner {
  let state = createSttQueue();
  let pendingRun: (() => Promise<void>) | null = null;
  /** J-225: while true, the utterance is closing and no partial may start. */
  let closing = false;

  const drain = () => {
    if (closing || state.partialInflight || !pendingRun) return;
    const run = pendingRun;
    pendingRun = null;
    state = reduceSttQueue(state, { type: 'partial-start' });
    void run()
      .finally(() => {
        state = reduceSttQueue(state, { type: 'partial-done' });
        drain();
      });
  };

  return {
    snapshot: () => ({ ...state }),
    onSegmentOpen() {
      state = reduceSttQueue(state, { type: 'segment-open' });
      pendingRun = null;
      closing = false;
      return state.segmentGen;
    },
    onSegmentClose() {
      state = reduceSttQueue(state, { type: 'segment-close' });
      pendingRun = null;
      closing = false;
    },
    onClosing() {
      closing = true;
      pendingRun = null;
    },
    onReopen() {
      closing = false;
    },
    onBarge() {
      state = reduceSttQueue(state, { type: 'barge' });
      pendingRun = null;
      closing = false;
    },
    requestPartial(segmentGen, run) {
      if (closing || !sttPartialAllowed(state, segmentGen)) return;
      pendingRun = run;
      drain();
    },
  };
}
