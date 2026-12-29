'use client';
/**
 * ALWAYS-ON CAPTURE — one stream for the whole chat session (owner, 2026-12-09).
 *
 * 「How about the mic can always working whatever the character is talking or
 *  not. And the character stop talking if the user talk」
 *
 * WHAT THIS REPLACES
 * ------------------
 * The room used to acquire the microphone per tap, hold it for one "turn", and
 * end that turn on silence, on a ceiling, on an open timeout, or on a page
 * lifecycle event. Every one of those endings was a place the microphone could
 * disappear — and on iOS the session flip at each boundary could end the track
 * (see `lib/audio-session.ts`). The owner experienced all of it as "the mic
 * turns itself off".
 *
 * This engine opens ONE stream, keeps it, and only segments the AUDIO it sends:
 *
 *   1. one `getUserMedia`, held until the user turns the mic off;
 *   2. a level loop (`lib/voice-activity.ts`, relative floor) decides where a
 *      speech segment starts and stops;
 *   3. a `MediaRecorder` is started on speech and stopped on silence, so only
 *      speech is uploaded — but the track itself never goes away;
 *   4. a new segment that starts while she is talking requests a barge-in.
 *
 * Everything the browser supplies is injectable, so the whole loop is testable
 * with fakes and fake timers. No React, no globals at import time.
 */

import {
  closesSegment,
  createVad,
  echoThreshold,
  vadThreshold,
  shouldBargeIn,
  vadStep,
  attributableToPlayback,
  ECHO_GUARD_MS,
  VAD_FRAME_MS,
  VAD_START_FRAMES,
  type SegmentEvidence,
  type VadEvent,
  type VadState,
} from './voice-activity';
import { createDefaultAudioContext } from './audio-output';
import { createGainedRecordTapWhenReady, type GainedRecordTap } from './mic-capture-gain';
import { RECORDER_SETTLE_MS, createUtterance, isClosingUtterance } from './mic-utterance';

export type AlwaysOnPhase = 'off' | 'opening' | 'armed' | 'failed';

/**
 * WHY A SESSION ENDED (J-138). Reported exactly once per started session, on
 * every terminal path, so the owner of the capture LEASE can release it without
 * hunting for the paths. The old engine could end in `failed` while its stream
 * was never stopped and its lease was never given back: on iOS that held the
 * one audio session for the rest of the load, which made every later capture
 * `busy` — the owner's 「sometimes works」 was whether the hiccup happened at
 * all, and his only recovery was a reload.
 */
export type AlwaysOnCloseCause = 'stop' | 'track-ended' | 'failed';

export interface AlwaysOnSegment {
  blob: Blob;
  /** Segment length in ms (speech start → close). */
  ms: number;
  /** Why it closed. */
  cause: 'speech-end' | 'segment-max' | 'stop';
  /**
   * Local verdict: this segment is HER PLAYBACK, not his voice. The caller must
   * not upload it. Decided from the echo bar it cleared (or failed to clear with
   * room to spare) — see `attributableToPlayback`. The transcript echo filter
   * stays as the second line of defence, never the only one.
   */
  fromPlayback: boolean;
  /**
   * LOCAL SPEECH EVIDENCE, before any upload: frames that cleared the VAD bar
   * out of frames measured. `voicedFrames: 0` means the local segment had no
   * speech in it at all; the caller must reject any transcript for it
   * (`lib/stt-guard.ts`, gate 1). Counted while the segment was open, so it is
   * the same evidence the segment boundary was cut from.
   */
  voicedFrames: number;
  totalFrames: number;
  /**
   * Loudest analyser frame of this segment (0…1 RMS). Sent to `/stt` as
   * `X-Amoji-Audio-Peak` so the Worker can refuse silence BEFORE Whisper
   * invents YouTube credits (J-145). Also lands in the mic trace so the next
   * phone check answers "was there audio?" without guessing.
   */
  peak: number;
  /**
   * Which PCM backend owned the STT bytes for this segment (`worklet` /
   * `script`), or `none` when the tap was missing and AAC was the only path.
   * Phone smoke reads this next to `peak:` so Safari vs Chrome backends are
   * visible without guessing (J-160).
   */
  pcm: 'worklet' | 'script' | 'none';
  /**
   * J-198: the speculative cut (see `AlwaysOnSettle`) whose STT upload already
   * covers this segment's speech. Present only when no voiced frame returned
   * after that cut, so the room reuses its promise instead of uploading again.
   */
  settleKey?: string;
  /** Speech start → last voiced frame (ms). */
  talkMs?: number;
  /** Last voiced frame → segment close (ms) — the trailing quiet. */
  tailMs?: number;
}

/**
 * J-198 — a SPECULATIVE FINAL CUT of the open segment, emitted once per quiet
 * run after `RECORDER_SETTLE_MS` of silence, before the commit trail elapses.
 *
 * Display/optimisation only in the sense that it is the SAME final `/stt`
 * request: if voice resumes, the cut is cancelled; if the segment commits
 * while quiet, the room waits on / reuses this exact result. That overlaps
 * Whisper RTT with the tail instead of starting after it.
 */
export interface AlwaysOnSettle {
  /** Shared with `AlwaysOnSegment.settleKey` when the audio is unchanged. */
  key: string;
  blob: Blob;
  /** Audio length from segment start to this cut (ms). */
  ms: number;
  /** Loudest analyser frame so far (same units as `AlwaysOnSegment.peak`). */
  peak: number;
  /** Quiet duration that triggered this cut (ms). */
  quietMs: number;
}

/**
 * A PROVISIONAL cut of an open segment (J-101).
 *
 * The owner (2026-12-12): 「It should show my words immediately and no delay」.
 * On iPhone the words can only come from `/stt`, and the old path waited for
 * the WHOLE utterance plus the end-of-speech silence before the first byte left
 * the device — three to six seconds of blank screen. This is the audio recorded
 * so far, handed to the same `/stt` while he is still talking, so the room can
 * paint provisional words.
 *
 * `seq` is the partial's index inside its segment (1, 2, 3 …) and is reset when
 * a new segment opens, so a response that arrives late cannot repaint the wrong
 * utterance. The FINAL segment upload stays the only authority — a partial is
 * display only and must never create a chat turn.
 */
export interface AlwaysOnPartial {
  blob: Blob;
  /** Audio in this cut, from the segment's start (cumulative). */
  ms: number;
  /** 1-based index of this partial within the open segment. */
  seq: number;
  /** Loudest analyser frame so far (same units as `AlwaysOnSegment.peak`). */
  peak: number;
}


export interface AlwaysOnOptions {
  /** Acquire the one stream. Called once per `start()`. */
  getStream: () => Promise<MediaStream>;
  /** Level reader for this tick (0…1). Default: analyser RMS. */
  readLevel?: () => number;
  /**
   * Build the PCM STT tap (J-155…J-160). Default: `createGainedRecordTapWhenReady`.
   * Tests inject a live fake so harnesses without Web Audio still arm.
   */
  createRecordTap?: (stream: MediaStream) => Promise<GainedRecordTap | null>;
  /** Her voice is audible right now — the barge-in input. */
  isCompanionSpeaking?: () => boolean;
  /**
   * J-228: monotonic counter bumped when her audio REALLY starts (not when
   * text is committed). `isCompanionSpeaking` turns true at commit, before TTS
   * fetch; without this the echo guard expired while the fetch was still in
   * flight, so the first 350 ms of real playback was measured as his voice and
   * the echo bar was sampled from silence. Seeing a new start restarts the
   * guard beat and re-measures her echo on the audio that is actually playing.
   */
  companionAudioSeq?: () => number;
  /**
   * The level her OWN playback is producing right now (0 when silent). Used to
   * raise the speech bar above her echo, so the room cannot interrupt itself.
   */
  playbackLevel?: () => number;
  /** Ignore the analyser for this long after her audio starts or the route changes. */
  echoGuardMs?: number;
  /** She must stop mid-sentence — the caller applies the interruption policy. */
  onBargeIn?: () => void;
  /** A segment opened. `duringCompanion` says she was audible when it began. */
  onSpeechStart?: (info: { duringCompanion: boolean }) => void;
  /** A closed segment is ready to transcribe. */
  onSegment: (segment: AlwaysOnSegment) => void;
  onPhase?: (phase: AlwaysOnPhase, note?: string) => void;
  /** The input route label, once known. */
  onRoute?: (label: string) => void;
  /**
   * A PROVISIONAL cut of the segment that is open right now (J-101). Display
   * only: the final `onSegment` upload is the only authority. Emitted at most
   * `partialMaxPerSegment` times per utterance, and never while the segment is
   * attributable to her own playback.
   */
  onPartial?: (partial: AlwaysOnPartial) => void;
  /** Speech must have lasted this long before the first partial. Default 500. */
  partialMinMs?: number;
  /**
   * Spacing between partials. Default 700. J-210: iPhone passes 320 ms so the
   * live caption rolls while he speaks; the STT queue coalesces in-flight cuts.
   */
  partialEveryMs?: number;
  /**
   * Hard cap per segment, so one long sentence cannot flood `/stt`. Default 3;
   * J-210 iPhone passes 12 (the single-inflight queue keeps it at one upload).
   */
  partialMaxPerSegment?: number;
  /**
   * J-198: the speculative final cut, emitted once per quiet run after
   * `RECORDER_SETTLE_MS`. Its STT request is reused by the final segment when
   * no speech resumed in between.
   */
  onSettle?: (settle: AlwaysOnSettle) => void;
  /** J-198: voice returned after a settle cut — cancel it (same segment lives on). */
  onSettleCancel?: () => void;
  /** Diagnostics only. */
  onLevel?: (rms: number, event: VadEvent, threshold: number) => void;
  /**
   * THE SESSION ENDED — exactly once per started session, for every terminal
   * path: `stop()`, the platform ending the track, or a capture that was
   * refused. The holder of the capture lease releases it here and nowhere
   * else, so a held stream can never leak the device.
   */
  onClosed?: (cause: AlwaysOnCloseCause) => void;
  now?: () => number;
  setIntervalFn?: (fn: () => void, ms: number) => unknown;
  clearIntervalFn?: (handle: unknown) => void;
  frameMs?: number;
}

export interface AlwaysOnCapture {
  start(): Promise<boolean>;
  stop(cause?: 'stop'): void;
  isOn(): boolean;
  phase(): AlwaysOnPhase;
  /** True when a speech segment is open. */
  inSpeech(): boolean;
  /**
   * Ignore the analyser for one guard beat from NOW (a route change, a new
   * output device). The echo bar itself is not re-measured here: the level
   * measured on the old route is the best available evidence, and extending
   * the quiet window is what stops the transition being read as his voice.
   */
  holdEchoGuard(ms?: number): void;
  /** The audio route the open stream is using. */
  route(): string;
  /**
   * J-198: finish the open utterance NOW (tap-to-close). Ends only the current
   * speech segment — the held session stays armed and listening. Returns false
   * when nothing was being said.
   */
  finishNow(): boolean;
}
/** The engine's own view of the world; nothing here touches React. */
export function createAlwaysOnCapture(opts: AlwaysOnOptions): AlwaysOnCapture {
  const frameMs = opts.frameMs ?? VAD_FRAME_MS;
  const clock = opts.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const setTimer = opts.setIntervalFn ?? ((fn, ms) => setInterval(fn, ms));
  const clearTimer = opts.clearIntervalFn ?? ((h) => clearInterval(h as ReturnType<typeof setInterval>));

  let phase: AlwaysOnPhase = 'off';
  let stream: MediaStream | null = null;
  let analyser: { read: () => number; running?: () => boolean; resume?: () => void; state?: () => string } | null = null;
  /**
   * The node that feeds the analyser. It is DISCONNECTED on stop, never closed:
   * the analyser lives on the app's one shared, gesture-unlocked AudioContext
   * (`lib/audio-output.ts`), and closing that would silence all voice.
   */
  let analyserSource: { disconnect?: () => void } | null = null;
  /**
   * J-155/J-156 — ScriptProcessor PCM buffer for STT (WAV), software gain.
   * VAD stays on the raw stream. MediaRecorder watches raw for proof only.
   * Null when Web Audio cannot build the tap (desktop still has J-151).
   */
  let recordTap: GainedRecordTap | null = null;
  let vad: VadState = createVad();
  let timer: unknown = null;
  let recorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let segmentStartedAt = 0;
  let segmentOpen = false;
  let routeLabel = '';
  /** J-198: speculative-close identity shared with the final segment. */
  let segmentSeq = 0;
  let settleSeq = 0;
  let activeSettle: { key: string } | null = null;
  let lastVoicedAt = 0;
  /**
   * SESSION IDENTITY (J-138). `sessionSeq` is bumped by every `start()` and
   * every `stop()`; `sessionId` is the session this engine believes it owns
   * (0 = none). A continuation that resumes from `getUserMedia` compares its
   * id against `sessionSeq` and — if it lost — gives the granted stream
   * straight back instead of arming a capture nobody owns. That is the whole
   * fix: without an id, `stop()` could only clear what already existed, and the
   * late grant resurrected the session.
   */
  let sessionSeq = 0;
  let sessionId = 0;
  /** The session whose ending was already reported — never report it twice. */
  let closedId = 0;
  /** A guard beat after her audio starts, so the session switch is not speech. */
  let echoGuardUntil = 0;
  let wasCompanionSpeaking = false;
  /** J-228: last real-audio start counter we guarded for. */
  let lastCompanionAudioSeq = -1;
  /**
   * The echo level this device ACTUALLY delivers, measured from the capture
   * itself during her first guard beat (before he can be speaking). Not a
   * constant: a quiet earpiece and a loud speakerphone get different bars.
   */
  let echoLevel = 0;
  /**
   * J-231: release the echo bar when her output stops (or a stale speaking
   * flag holds it). While speaking is true the echo guard may latch a high
   * level measured during its 350 ms beat (e.g. his voice at the exact audio
   * start, or a TTS that never produced sound). If the mic then hears only
   * room tone below the base bar for 700 ms, her audio is not reaching the mic
   * and the latched bar must not keep the owner deaf.
   */
  let silentWhileSpeakingMs = 0;
  const ECHO_SILENCE_RELEASE_MS = 700;
  /** J-231: sustained loss of the shared AudioContext / track = dead meter. */
  let meterLostFrames = 0;
  let trackMutedFrames = 0;
  const meterGraceFrames = Math.max(4, Math.ceil(1000 / frameMs));
  const guardMs = opts.echoGuardMs ?? ECHO_GUARD_MS;
  /**
   * The local evidence for the segment that is open right now, gathered as it
   * is recorded so the upload decision can be made WITHOUT the recogniser.
   */
  let segDuringCompanion = false;
  let segBarAtStart = 0;
  let segStartedInGuard = false;
  let segPeak = 0;
  /**
   * LOCAL SPEECH EVIDENCE, counted per segment (J-080). `segVoicedFrames` is
   * how many frames of THIS segment cleared the speech bar after the segment
   * opened; `segTotalFrames` is how many were measured. The transcript gate
   * (`lib/stt-guard.ts`) refuses a turn whose segment recorded no voiced frame
   * at all, whatever the recogniser answers.
   */
  let segVoicedFrames = 0;
  let segTotalFrames = 0;
  /**
   * J-101 provisional transcript state: when the last partial was emitted and
   * how many have gone out for THIS segment. Both reset in `beginSegment`.
   */
  let lastPartialAt = 0;
  let partialsThisSegment = 0;
  // J-164: tighter provisional cuts so iPhone Safari paints words sooner
  // (owner: recognition 「take a very long time」). Final segment remains authority.
  const partialMinMs = opts.partialMinMs ?? 500;
  const partialEveryMs = opts.partialEveryMs ?? 700;
  const partialMax = opts.partialMaxPerSegment ?? 3;
  /** The live track, so a track that ENDS can be reported instead of going quiet. */
  let liveTrack: { readyState?: string; muted?: boolean; addEventListener?: (t: string, cb: () => void) => void; removeEventListener?: (t: string, cb: () => void) => void } | null = null;
  let onTrackEnded: (() => void) | null = null;

  const emitPhase = (next: AlwaysOnPhase, note?: string) => {
    phase = next;
    opts.onPhase?.(next, note);
  };

  /**
   * THE METER MUST LIVE ON THE ONE GRAPH THE APP ALREADY UNLOCKED (J-138).
   *
   * This used to build its own `AudioContext` inside the `start()` promise
   * continuation. On iOS a context created outside a user gesture is born
   * `suspended`, and a suspended graph returns zeroes for ever: the orb said
   * `armed`, the VAD never opened a segment, no error was raised, and the
   * owner heard silence. His 「sometimes works」 was the times the start
   * happened to run inside a tap.
   *
   * `lib/mic-session.ts` had already learned this ("a context created in a
   * promise continuation is `suspended`"); the always-on meter was the one
   * place that still created its own. The shared context is created and
   * resumed by the room-entry press (`primeAudioForChatEnter`), so this only
   * asks it to resume, and `start()` refuses to arm when it does not reach
   * `running` — reported as `graph-suspended`, so the caller can fall back to
   * the press-per-turn path instead of leaving a lit, deaf orb.
   */
  function buildAnalyser(granted: MediaStream): { read: () => number; running: () => boolean; resume: () => void; state: () => string } | null {
    try {
      const ctx = createDefaultAudioContext();
      if (!ctx) return null;
      const resume = () => {
        try {
          if (String(ctx.state) !== 'running') void ctx.resume();
        } catch { /* decided below, on the real state */ }
      };
      resume();
      const source = ctx.createMediaStreamSource(granted);
      analyserSource = source;
      const node = ctx.createAnalyser();
      node.fftSize = 1024;
      source.connect(node);
      const buf = new Float32Array(node.fftSize);
      return {
        running: () => ctx.state === 'running',
        resume,
        state: () => String(ctx.state),
        read: () => {
          try {
            node.getFloatTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i += 1) sum += buf[i]! * buf[i]!;
            return Math.sqrt(sum / buf.length);
          } catch {
            return 0;
          }
        },
      };
    } catch {
      return null;
    }
  }

  /** Snapshot + clear the local evidence for the segment that just ended. */
  function takeEvidence(): SegmentEvidence {
    const ev: SegmentEvidence = {
      duringCompanion: segDuringCompanion,
      barAtStart: segBarAtStart,
      peak: segPeak,
      startedInEchoGuard: segStartedInGuard,
      voicedFrames: segVoicedFrames,
      totalFrames: segTotalFrames,
    };
    segDuringCompanion = false;
    segBarAtStart = 0;
    segStartedInGuard = false;
    segPeak = 0;
    segVoicedFrames = 0;
    segTotalFrames = 0;
    return ev;
  }

  function pcmBackend(): 'worklet' | 'script' | 'none' {
    if (!recordTap) return 'none';
    try {
      return recordTap.backend();
    } catch {
      return 'none';
    }
  }

  function emitSegment(
    blob: Blob,
    cause: 'speech-end' | 'segment-max' | 'stop',
    ev: SegmentEvidence,
    measuredPeak?: number,
    settleKey?: string,
  ) {
    const endedAt = clock();
    opts.onSegment({
      blob,
      ms: Math.max(0, Math.round(endedAt - segmentStartedAt)),
      cause,
      fromPlayback: attributableToPlayback(ev),
      voicedFrames: ev.voicedFrames ?? 0,
      totalFrames: ev.totalFrames ?? 0,
      // J-155: NEVER multiply analyser peak by theoretical GainNode gain.
      // That lie (.470) disabled J-151's peakNormalizeBlob skip-guard and
      // hid quiet AAC. Prefer measured PCM peak; else raw analyser peak.
      peak: measuredPeak ?? ev.peak ?? 0,
      pcm: pcmBackend(),
      ...(settleKey ? { settleKey } : {}),
      talkMs: Math.max(0, Math.round(lastVoicedAt - segmentStartedAt)),
      tailMs: Math.max(0, Math.round(endedAt - lastVoicedAt)),
    });
  }

  function beginSegment(now: number) {
    if (!stream || segmentOpen) return;
    lastPartialAt = now;
    partialsThisSegment = 0;
    segmentSeq += 1;
    settleSeq = 0;
    activeSettle = null;
    lastVoicedAt = now;
    // J-155: arm live gain + clear PCM buffer BEFORE the segment runs.
    // MediaRecorder watches the RAW mic for proof only; Whisper gets WAV.
    if (recordTap) {
      // J-182: analyser `segPeak` is RMS, not sample peak. Treating RMS as peak
      // over-gained the iPhone tap to peak:1.0000 (clip). Prefer the preroll
      // PCM peak, keep the first syllable, and never wipe the onset.
      const pcmPeak = recordTap.bufferedPeak?.() ?? 0;
      const gainPeak = pcmPeak > 0 ? pcmPeak : (segPeak > 0 ? segPeak : 0.012);
      recordTap.setGainFromPeak(gainPeak);
      if (recordTap.startSegment) recordTap.startSegment();
      else recordTap.clearPcm();
    }
    const recordStream = stream;
    try {
      const mime = typeof MediaRecorder !== 'undefined'
        && typeof MediaRecorder.isTypeSupported === 'function'
        && MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '';
      recorder = mime
        ? new MediaRecorder(recordStream, { mimeType: mime })
        : new MediaRecorder(recordStream);
    } catch {
      // PCM-only still works when MediaRecorder refuses — STT prefers WAV.
      recorder = null;
      if (!recordTap) return;
    }
    chunks = [];
    segmentStartedAt = now;
    segmentOpen = true;
    if (recorder) {
      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        // Prefer PCM WAV (J-155). MediaRecorder AAC is fallback only.
        const wav = recordTap?.takeWav();
        const blob = wav?.blob
          ?? new Blob(chunks, { type: recorder?.mimeType ?? 'audio/mp4' });
        const measured = wav?.peak;
        chunks = [];
        recorder = null;
        segmentOpen = false;
        const settleKey = activeSettle?.key;
        activeSettle = null;
        const ev = takeEvidence();
        if (blob.size > 0) emitSegment(blob, 'speech-end', ev, measured, settleKey);
      };
      try {
        recorder.start(400);
      } catch {
        recorder = null;
        // Keep segmentOpen so endSegment can still takeWav.
      }
    }
    if (!recorder && !recordTap) {
      segmentOpen = false;
    }
  }

  function endSegment(cause: 'speech-end' | 'segment-max' | 'stop') {
    if (!segmentOpen) return;
    const active = recorder;
    // Evidence is captured NOW: `segmentOpen = false` below lets the next
    // segment begin before this recorder's `onstop` arrives, and it must not
    // inherit this segment's verdict.
    const ev = takeEvidence();
    const settleKey = activeSettle?.key;
    activeSettle = null;
    recorder = null;
    segmentOpen = false;

    const finishWith = (blob: Blob, measured?: number) => {
      if (blob.size > 0) emitSegment(blob, cause, ev, measured, settleKey);
    };

    // J-155: prefer PCM WAV immediately — do not wait on MediaRecorder AAC.
    const wav = recordTap?.takeWav();
    if (wav && wav.blob.size > 0) {
      try {
        if (active && active.state !== 'inactive') {
          active.ondataavailable = null;
          active.onstop = null;
          active.stop();
        }
      } catch { /* ignore */ }
      chunks = [];
      finishWith(wav.blob, wav.peak);
      return;
    }

    if (!active) return;
    try {
      active.onstop = () => {
        const blob = new Blob(chunks, { type: active.mimeType || 'audio/mp4' });
        chunks = [];
        if (blob.size > 0) finishWith(blob);
      };
      if (active.state !== 'inactive') active.stop();
      else active.onstop?.(new Event('stop') as unknown as Event);
    } catch {
      /* a wedged recorder must not stop the session */
    }
  }

  /**
   * END THE SESSION, ONCE (J-138). Every exit path funnels here, so there is
   * exactly one place that stops the tracks, disconnects the analyser, disarms
   * the tick, and reports the closure to the lease holder.
   *
   * Idempotent: the id is retired before anything is torn down, so a re-entrant
   * call (a `stop()` from inside an `onPhase('failed')` handler, a second tap)
   * cannot stop the device twice or report the ending twice.
   */
  function closeSession(cause: AlwaysOnCloseCause) {
    const id = sessionId;
    if (id === 0 || closedId === id) return;
    closedId = id;
    sessionId = 0;
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
    if (onTrackEnded) {
      try { liveTrack?.removeEventListener?.('ended', onTrackEnded); } catch { /* ignore */ }
    }
    onTrackEnded = null;
    if (segmentOpen) endSegment('stop');
    activeSettle = null;
    try { opts.onSettleCancel?.(); } catch { /* never break the caller */ }
    recorder = null;
    // `chunks` is cleared by the recorder's own `onstop`, which may be
    // asynchronous on WebKit; clearing it here would drop the last segment.
    // The device itself: nothing may keep capturing after the session is over.
    try { stream?.getTracks?.().forEach((t) => t.stop()); } catch { /* ignore */ }
    // Disconnect ONLY our own branch of the shared graph: closing the app's
    // one AudioContext would silence every reply after the mic ends.
    try { analyserSource?.disconnect?.(); } catch { /* ignore */ }
    try { recordTap?.disconnect(); } catch { /* ignore */ }
    recordTap = null;
    stream = null;
    analyser = null;
    analyserSource = null;
    liveTrack = null;
    vad = createVad();
    meterLostFrames = 0;
    trackMutedFrames = 0;
    silentWhileSpeakingMs = 0;
    // A `stop` is an OFF. A failure keeps its `failed` phase: that is the fact
    // the caller reads (and the existing contract for a refused capture).
    if (cause === 'stop' && phase !== 'off') emitPhase('off');
    try { opts.onClosed?.(cause); } catch { /* never break the caller */ }
  }

  function tick() {
    if (phase !== 'armed') return;
    // Belt and braces: some WebKit builds end the track without the event.
    if (liveTrack && liveTrack.readyState === 'ended') {
      try { onTrackEnded?.(); } catch { /* ignore */ }
      return;
    }
    // J-231: a track can be MUTED (route change / interruption) without
    // ending: the orb stays armed and the analyser reads 0 forever.
    if (liveTrack && liveTrack.muted === true) {
      trackMutedFrames += 1;
      if (trackMutedFrames >= meterGraceFrames) {
        emitPhase('failed', 'track-muted');
        closeSession('failed');
        return;
      }
    } else {
      trackMutedFrames = 0;
    }
    // J-231: the shared AudioContext can be interrupted/suspended mid-session
    // (iOS audio-session switch after TTS/route change). A non-running graph
    // delivers zeros for ever, so the armed room silently goes deaf after a
    // few replies. Try to resume it; only a sustained loss fails the session
    // so the capture-recovery table can restart it.
    if (analyser && typeof analyser.running === 'function' && !analyser.running()) {
      meterLostFrames += 1;
      if (meterLostFrames === 1 || meterLostFrames % 4 === 0) {
        try { analyser.resume?.(); } catch { /* ignore */ }
      }
      if (meterLostFrames >= meterGraceFrames) {
        emitPhase('failed', 'analyser-suspended');
        closeSession('failed');
      }
      return;
    }
    meterLostFrames = 0;
    const now = clock();
    const speaking = Boolean(opts.isCompanionSpeaking?.());
    const audioSeq = opts.companionAudioSeq?.();
    // A REAL audio start (J-228): text is committed before TTS has fetched, so
    // the rising edge of `speaking` can be hundreds of ms ahead of the sound.
    // Re-arm the guard on the actual start and measure the echo from scratch
    // on the audio that is playing, not on the silent fetch gap.
    if (typeof audioSeq === 'number' && audioSeq !== lastCompanionAudioSeq) {
      lastCompanionAudioSeq = audioSeq;
      if (speaking) {
        echoGuardUntil = now + guardMs;
        echoLevel = 0;
        silentWhileSpeakingMs = 0;
      }
    } else if (speaking && !wasCompanionSpeaking) {
      // Her audio just started (or a route change landed): ignore the analyser
      // for one beat, or the session switch itself registers as his voice.
      echoGuardUntil = now + guardMs;
      echoLevel = 0;
      silentWhileSpeakingMs = 0;
    }
    wasCompanionSpeaking = speaking;
    const level = opts.readLevel ? opts.readLevel() : analyser?.read() ?? 0;
    const raw = Number.isFinite(level) ? level : 0;
    const inGuard = now < echoGuardUntil;
    if (speaking && inGuard) {
      // MEASURE her echo with the microphone that will hear it. The MINIMUM of
      // the guard beat is taken, not an average: if he starts talking inside
      // that window his louder voice cannot raise the bar against himself.
      // (With echo cancellation on, this residual is far below her output.)
      echoLevel = echoLevel === 0 ? raw : Math.min(echoLevel, raw);
      silentWhileSpeakingMs = 0;
    } else if (!speaking) {
      echoLevel = 0;
      silentWhileSpeakingMs = 0;
    } else if (raw < vadThreshold(vad.floor)) {
      // J-231: speaking is true, guard is over, and the mic hears only room
      // tone below the base bar. If that persists, her output is NOT reaching
      // the mic: release a latched echo level so the mic cannot stay deaf.
      silentWhileSpeakingMs += frameMs;
      if (silentWhileSpeakingMs >= ECHO_SILENCE_RELEASE_MS) echoLevel = 0;
    } else {
      silentWhileSpeakingMs = 0;
    }
    // The bar moves with her output, so her own echo cannot clear it.
    const threshold = echoThreshold(
      vad.floor,
      speaking ? Math.max(0, opts.playbackLevel?.() ?? 0, echoLevel) : 0,
    );
    // J-228: freeze floor learning while her output (or its guard beat) owns
    // the mic. Otherwise her speaker bleed — below the echo bar, therefore
    // "quiet" — ratchets the floor to VAD_FLOOR_MAX and deafens the mic after
    // a few replies (owner 2026-12-28: "cannot detect my voice after around
    // few reply"). This is the same condition as the threshold switch, so the
    // floor can never disagree with the bar it is supposed to track.
    const step = vadStep(vad, now, inGuard ? 0 : raw, threshold, {
      freezeFloor: speaking || inGuard,
    });
    vad = step.state;
    opts.onLevel?.(raw, step.event, step.threshold);
    // The loudest frame of the open segment is the local evidence used to
    // decide (before any upload) whether it ever became more than her echo.
    if (segmentOpen && raw > segPeak) segPeak = raw;
    // LOCAL SPEECH EVIDENCE (J-080): count the frames of THIS segment that
    // cleared the speech bar. The opening frames are counted at speech-start,
    // because the VAD already required `VAD_START_FRAMES` of them to open it.
    if (segmentOpen && step.event !== 'speech-start') {
      segTotalFrames += 1;
      if (step.voiced) {
        segVoicedFrames += 1;
        lastVoicedAt = now;
      }
    }
    // J-198: two-stage close. `speech-settle` is quiet for RECORDER_SETTLE_MS —
    // emit ONE speculative final cut of the audio so far. Voice returning
    // before the commit trail cancels that cut and keeps the same segment.
    if (step.event === 'speech-resume' && activeSettle) {
      activeSettle = null;
      try { opts.onSettleCancel?.(); } catch { /* never break capture */ }
    }
    if (step.event === 'speech-settle' && segmentOpen && opts.onSettle) {
      const echo = attributableToPlayback({
        duringCompanion: segDuringCompanion,
        barAtStart: segBarAtStart,
        peak: segPeak,
        startedInEchoGuard: segStartedInGuard,
      });
      if (!echo) {
        const wav = recordTap?.peekWav();
        const blob = wav?.blob
          ?? (recorder && chunks.length > 0
            ? new Blob(chunks, { type: recorder.mimeType || 'audio/mp4' })
            : null);
        if (blob && blob.size > 0) {
          settleSeq += 1;
          const key = `${segmentSeq}:${settleSeq}`;
          activeSettle = { key };
          try {
            opts.onSettle({
              key,
              blob,
              ms: Math.max(0, Math.round(now - segmentStartedAt)),
              peak: wav?.peak ?? segPeak,
              quietMs: RECORDER_SETTLE_MS,
            });
          } catch { /* a speculative read must never break the capture */ }
        }
      }
    }
    if (step.event === 'speech-start') {
      // THE OWNER'S POLICY: only conversation yields on speech; music keeps
      // playing and news/story run to the end (the caller enforces the table in
      // `lib/mic-interruption.ts` — this engine reports the fact, it does not
      // decide the policy).
      if (shouldBargeIn(step.event, speaking)) {
        try { opts.onBargeIn?.(); } catch { /* never break capture */ }
      }
      // Freeze the evidence at the start of the segment: whether she was
      // audible, the bar this segment had to clear, the ignore-window flag.
      segDuringCompanion = speaking;
      segBarAtStart = step.threshold;
      segStartedInGuard = inGuard;
      segPeak = raw;
      // The segment could not have opened without sustained frames over the
      // bar, so its first `VAD_START_FRAMES` frames ARE its voiced evidence.
      // Without this a real one-word turn that goes quiet immediately would
      // report `voiced:0` and be refused as if no one had spoken.
      segVoicedFrames = VAD_START_FRAMES;
      segTotalFrames = VAD_START_FRAMES;
      opts.onSpeechStart?.({ duringCompanion: speaking });
      beginSegment(now);
      lastVoicedAt = now;
      return;
    }
    // J-101: PROVISIONAL WORDS WHILE HE IS STILL TALKING. The final upload is
    // the only authority; this just stops the room from being blank for the
    // seconds the utterance and its end-of-speech silence take. Never for a
    // segment that is her own echo, never more than `partialMax` times, and
    // never faster than `partialEveryMs`. J-210: a multi-partial schedule
    // (iPhone 200/320/12) rolls provisional cuts through the utterance; the
    // caller's STT queue keeps at most one `/stt` request in flight and
    // coalesces newer cuts, so `max` is an event cap, not a request burst.
    //
    // J-225: provisional cuts belong to OPEN speech ONLY. The moment the VAD
    // enters its close window (`closing`) the close cut above is the single
    // final `/stt`; firing another partial during the trailing silence used to
    // race it for the iPhone socket / Worker and inflate `sttWait`.
    if (segmentOpen && !isClosingUtterance(vad.utterance) && !activeSettle && opts.onPartial
      && partialsThisSegment < partialMax
      && now - segmentStartedAt >= partialMinMs
      && (partialsThisSegment === 0 || now - lastPartialAt >= partialEveryMs)) {
      const echo = attributableToPlayback({
        duringCompanion: segDuringCompanion,
        barAtStart: segBarAtStart,
        peak: segPeak,
        startedInEchoGuard: segStartedInGuard,
      });
      if (!echo) {
        const wav = recordTap?.peekWav();
        const blob = wav?.blob
          ?? (recorder && chunks.length > 0
            ? new Blob(chunks, { type: recorder.mimeType || 'audio/mp4' })
            : null);
        if (blob && blob.size > 0) {
          lastPartialAt = now;
          partialsThisSegment += 1;
          try {
            opts.onPartial({
              blob,
              ms: Math.max(0, Math.round(now - segmentStartedAt)),
              seq: partialsThisSegment,
              // Honest peak: measured PCM, else raw analyser — never gain×RMS.
              peak: wav?.peak ?? segPeak,
            });
          } catch { /* a provisional read must never break the capture */ }
        }
      }
    }
    if (closesSegment(step.event)) endSegment(step.event as 'speech-end' | 'segment-max');
  }

  return {
    async start() {
      // The session id IS the "starting or armed" truth (J-138): there is no
      // separate flag that can disagree with it.
      if (sessionId !== 0) return phase === 'armed';
      const id = ++sessionSeq;
      sessionId = id;
      emitPhase('opening');

      let granted: MediaStream;
      try {
        granted = await opts.getStream();
      } catch (err) {
        const name = (err as { name?: string } | null)?.name ?? 'error';
        // A stop() during the wait already closed this session; a rejection
        // for a session nobody owns is not a failure to report.
        if (sessionId !== id) return false;
        emitPhase('failed', name);
        closeSession('failed');
        return false;
      }

      // SUPERSEDED WHILE THE PHONE WAS ANSWERING (J-138). `stop()` (a tap-off,
      // `endVoiceMode()` on a page-hide, a newer start) bumped the sequence
      // while `getUserMedia` was in flight. The grant belongs to nobody now, so
      // it is given straight back — never armed, never left holding the one
      // iOS audio session.
      if (sessionId !== id) {
        try { granted.getTracks?.().forEach((t) => t.stop()); } catch { /* ignore */ }
        return false;
      }

      const track = granted.getAudioTracks?.()[0];
      routeLabel = typeof (track as { label?: unknown } | undefined)?.label === 'string'
        ? ((track as { label: string }).label).trim()
        : '';
      if (routeLabel) opts.onRoute?.(routeLabel);
      if (!track || (track as { readyState?: string }).readyState === 'ended') {
        try { granted.getTracks?.().forEach((t) => t.stop()); } catch { /* ignore */ }
        emitPhase('failed', 'no-track');
        closeSession('failed');
        return false;
      }
      // A HELD STREAM CAN STILL DIE (J-101). Without this the level simply
      // reads 0 forever: the room looks armed and hears nothing, which is the
      // owner's 「zero response」. Report it, and CLOSE the session (J-138) so
      // the device and the capture lease are both given back.
      stream = granted;
      liveTrack = track as typeof liveTrack;
      onTrackEnded = () => {
        if (phase !== 'armed') return;
        emitPhase('failed', 'track-ended');
        closeSession('track-ended');
      };
      try { liveTrack?.addEventListener?.('ended', onTrackEnded); } catch { /* older iOS */ }
      analyser = opts.readLevel ? null : buildAnalyser(stream);
      /**
       * NEVER ARM A DEAF METER (J-138). A graphed session that cannot measure
       * is worse than no session: it says `armed`, hears nothing, and the
       * owner's only clue is silence. iOS resumes a gesture-primed context a
       * beat after `resume()`, so give it that beat before deciding.
       */
      if (analyser && !analyser.running?.()) {
        for (let i = 0; i < 6; i += 1) {
          if (sessionId !== id) return false; // stopped during the wait
          if (analyser.running?.()) break;
          await new Promise((resolve) => { setTimeout(resolve, 50); });
        }
      }
      if (!opts.readLevel && (!analyser || !analyser.running?.())) {
        // No graph at all, or one the platform will not run before a gesture:
        // the press-per-turn path DOES run on a gesture, so hand over to it.
        emitPhase('failed', analyser ? 'graph-suspended' : 'no-analyser');
        closeSession('failed');
        return false;
      }
      // J-155/J-156/J-159/J-160: build the PCM tap ONLY after the shared graph
      // is running. J-160 proves PCM frames before returning a tap; a dead
      // worklet falls back to ScriptProcessor. Never arm without a live tap —
      // that was the quiet-AAC / peak:0.012 path on Safari and Chrome.
      try { recordTap?.disconnect(); } catch { /* ignore */ }
      const makeTap = opts.createRecordTap ?? createGainedRecordTapWhenReady;
      recordTap = await makeTap(stream);
      if (!recordTap) {
        emitPhase('failed', 'pcm-dead');
        closeSession('failed');
        return false;
      }
      vad = createVad();
      emitPhase('armed');
      timer = setTimer(tick, frameMs);
      return true;
    },
    stop() {
      // Retire every in-flight start first: a `getUserMedia` that answers after
      // this line must not be able to arm anything.
      sessionSeq += 1;
      closeSession('stop');
      if (phase !== 'off') emitPhase('off');
    },
    isOn() {
      return phase === 'armed' || phase === 'opening';
    },
    phase() {
      return phase;
    },
    inSpeech() {
      return segmentOpen;
    },
    holdEchoGuard(ms?: number) {
      if (phase !== 'armed') return;
      echoGuardUntil = clock() + (ms ?? guardMs);
    },
    route() {
      return routeLabel;
    },
    finishNow() {
      if (phase !== 'armed' || !segmentOpen) return false;
      // Tap-to-finalize: end ONLY this utterance; the held capture keeps
      // running and the next sentence opens a new segment as usual.
      endSegment('speech-end');
      // The VAD did not reach its own speech-end, so reset its utterance state
      // (keeping the learned room floor) or the next sentence would never fire
      // `speech-start`.
      vad = {
        ...vad,
        above: 0,
        quietSince: null,
        inSpeech: false,
        speechStartAt: null,
        utterance: createUtterance(),
      };
      return true;
    },
  };
}
