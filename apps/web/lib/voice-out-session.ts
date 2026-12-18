'use client';
/**
 * Voice OUT session — companion playback truth for duplex mic (J-174).
 *
 * `lib/voice.ts` still owns the serial speak queue, pins, and TTS engines.
 * This module owns the CHAT-ROOM policy inputs those engines need:
 *
 *   · what content class is playing (conversation / music / news / story);
 *   · the class frozen at barge-in (before a cut changes `speechPending`);
 *   · whether his new segment opened while she was audible.
 *
 * Pure state + events; ChatPanel passes live predicates (`isSpeaking`, beds).
 */

import type { PlayingClass } from './mic-interruption';

export interface VoiceOutSessionState {
  /** Row of the interruption table for the open owner segment. */
  segmentClass: PlayingClass;
  segmentDuringCompanion: boolean;
  /** Class snapshot taken at barge-in, before the cut. */
  bargeClass: PlayingClass | null;
}

export function createVoiceOutSession(): VoiceOutSessionState {
  return {
    segmentClass: 'conversation',
    segmentDuringCompanion: false,
    bargeClass: null,
  };
}

export type VoiceOutEvent =
  | { type: 'barge-arm'; playingClass: PlayingClass }
  | { type: 'segment-open'; duringCompanion: boolean; playingClass: PlayingClass }
  | { type: 'reset' };

export function reduceVoiceOut(state: VoiceOutSessionState, event: VoiceOutEvent): VoiceOutSessionState {
  switch (event.type) {
    case 'barge-arm':
      return { ...state, bargeClass: event.playingClass };
    case 'segment-open':
      return {
        ...state,
        segmentClass: event.duringCompanion
          ? state.bargeClass ?? event.playingClass
          : event.playingClass,
        segmentDuringCompanion: event.duringCompanion,
        bargeClass: null,
      };
    case 'reset':
      return createVoiceOutSession();
    default:
      return state;
  }
}

/** Companion audio may be audible: speech queue, pending jobs, or a bed. */
export function companionOutputActive(signals: {
  speaking: boolean;
  speechPending: boolean;
  musicPlaying: boolean;
  libraryClip: boolean;
}): boolean {
  return signals.speaking || signals.speechPending || signals.musicPlaying || signals.libraryClip;
}