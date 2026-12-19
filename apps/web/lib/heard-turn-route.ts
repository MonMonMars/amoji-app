/**
 * J-177 — where a heard transcript goes after STT.
 *
 * J-175 added a spoken "continue later" ack on conversation barge-in. The
 * always-on path feeds EVERY accepted final through `applyInterruption`, and
 * `decideInterruption` classifies a silent room as `conversation` too. The
 * interrupt-switch row then spoke the continue-later line and delayed `send()`
 * until TTS was idle — while the live caption had already been cleared. The
 * owner saw (often wrong) words, then no phrase, then her reply.
 *
 * Idle speech in a quiet room is a normal turn: commit and answer now.
 * Continue-later is only for a real barge (she was talking when he started).
 */

import type { InterruptAction, PlayingClass } from './mic-interruption';

export type HeardTurnRoute =
  /** Quiet room: keep the live caption until `send()` commits the user row. */
  | 'send-now'
  /** She was talking: hard-stop already happened; ack, then answer. */
  | 'barge-continue-then-send'
  /** Backchannel while she talked: keep his words, ack, do not answer as a new question. */
  | 'barge-continue-keep-words'
  | 'queue'
  | 'stop'
  | 'ignore';

export function routeHeardTurn(opts: {
  duringCompanion: boolean;
  playing: PlayingClass;
  action: InterruptAction;
}): HeardTurnRoute {
  if (opts.action === 'ignore') return 'ignore';
  if (opts.action === 'stop') return 'stop';
  if (opts.action === 'queue') return 'queue';
  // A silent room is not a barge, whatever the interruption table's default
  // conversation row says. J-175 continue-later is only for cutting her off.
  if (!opts.duringCompanion && opts.playing === 'conversation') return 'send-now';
  if (opts.action === 'interrupt-resume') return 'barge-continue-keep-words';
  return 'barge-continue-then-send';
}
