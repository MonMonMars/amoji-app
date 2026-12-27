'use client';
/**
 * Voice I/O session — one chat-room model for duplex capture + playback (J-174).
 *
 * Voice IN (segment → STT → live caption → final turn) and voice OUT (barge
 * class snapshots for `lib/mic-interruption.ts`) shared one scattered set of
 * refs in ChatPanel. This module is the single owner:
 *
 *   · `mic-stt-queue.ts` — partial coalescing, final authority, cancel on barge;
 *   · `voice-out-session.ts` — playing class frozen across cut boundaries;
 *   · segment generation for late async guards.
 *
 * Runtime I/O stays in ChatPanel / voice.ts / mic-always-on; this file owns truth.
 */

import {
  createSttPartialRunner,
  sttFinalAllowed,
  sttPartialAllowed,
  type SttPartialRunner,
} from './mic-stt-queue';
import {
  companionOutputActive,
  createVoiceOutSession,
  reduceVoiceOut,
  type VoiceOutSessionState,
} from './voice-out-session';
import type { PlayingClass } from './mic-interruption';

export interface VoiceIoSession {
  /** STT partial scheduling (iPhone always-on). */
  stt: SttPartialRunner;
  /** Freeze playing class at barge before pauseSpeechForOverlay. */
  armBarge(playingClass: PlayingClass): void;
  /** Owner started speaking; returns segment gen for STT guards. */
  onOwnerSegmentOpen(info: { duringCompanion: boolean; playingClass: PlayingClass }): number;
  /** Owner segment closed; final STT may still be in flight. */
  onOwnerSegmentClose(): void;
  /** J-225: close cut issued — stop provisional STT competing with it. */
  onOwnerCloseCut(): void;
  /** J-225: voice resumed after a close cut — reopen provisional STT. */
  onOwnerCloseCutCancel(): void;
  /** Cancel provisional STT and invalidate late partials (conversation barge). */
  onConversationBarge(): void;
  partialAllowed(segmentGen: number): boolean;
  finalAllowed(segmentGen: number): boolean;
  /** Snapshot for transcript routing (interrupt table). */
  segmentSnapshot(): {
    duringCompanion: boolean;
    playingClass: PlayingClass;
  };
  reset(): void;
}

export function createVoiceIoSession(): VoiceIoSession {
  const stt = createSttPartialRunner();
  let out: VoiceOutSessionState = createVoiceOutSession();
  let openSegmentGen = 0;

  return {
    stt,
    armBarge(playingClass) {
      out = reduceVoiceOut(out, { type: 'barge-arm', playingClass });
    },
    onOwnerSegmentOpen(info) {
      openSegmentGen = stt.onSegmentOpen();
      out = reduceVoiceOut(out, {
        type: 'segment-open',
        duringCompanion: info.duringCompanion,
        playingClass: info.playingClass,
      });
      return openSegmentGen;
    },
    onOwnerSegmentClose() {
      stt.onSegmentClose();
    },
    onOwnerCloseCut() {
      stt.onClosing();
    },
    onOwnerCloseCutCancel() {
      stt.onReopen();
    },
    onConversationBarge() {
      stt.onBarge();
    },
    partialAllowed(segmentGen) {
      return sttPartialAllowed(stt.snapshot(), segmentGen);
    },
    finalAllowed(segmentGen) {
      return sttFinalAllowed(stt.snapshot(), segmentGen);
    },
    segmentSnapshot() {
      return {
        duringCompanion: out.segmentDuringCompanion,
        playingClass: out.segmentClass,
      };
    },
    reset() {
      out = createVoiceOutSession();
      stt.onBarge();
    },
  };
}

export { companionOutputActive };