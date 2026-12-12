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

export type AlwaysOnPhase = 'off' | 'opening' | 'armed' | 'failed';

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
}


export interface AlwaysOnOptions {
  /** Acquire the one stream. Called once per `start()`. */
  getStream: () => Promise<MediaStream>;
  /** Level reader for this tick (0…1). Default: analyser RMS. */
  readLevel?: () => number;
  /** Her voice is audible right now — the barge-in input. */
  isCompanionSpeaking?: () => boolean;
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
  /** Speech must have lasted this long before the first partial. Default 700. */
  partialMinMs?: number;
  /** Spacing between partials. Default 1200. */
  partialEveryMs?: number;
  /** Hard cap per segment, so one long sentence cannot flood `/stt`. Default 3. */
  partialMaxPerSegment?: number;
  /** Diagnostics only. */
  onLevel?: (rms: number, event: VadEvent, threshold: number) => void;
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
}
/** The engine's own view of the world; nothing here touches React. */
export function createAlwaysOnCapture(opts: AlwaysOnOptions): AlwaysOnCapture {
  const frameMs = opts.frameMs ?? VAD_FRAME_MS;
  const clock = opts.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const setTimer = opts.setIntervalFn ?? ((fn, ms) => setInterval(fn, ms));
  const clearTimer = opts.clearIntervalFn ?? ((h) => clearInterval(h as ReturnType<typeof setInterval>));

  let phase: AlwaysOnPhase = 'off';
  let stream: MediaStream | null = null;
  let analyser: { read: () => number } | null = null;
  let context: { close?: () => unknown } | null = null;
  let vad: VadState = createVad();
  let timer: unknown = null;
  let recorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let segmentStartedAt = 0;
  let segmentOpen = false;
  let routeLabel = '';
  let starting = false;
  /** A guard beat after her audio starts, so the session switch is not speech. */
  let echoGuardUntil = 0;
  let wasCompanionSpeaking = false;
  /**
   * The echo level this device ACTUALLY delivers, measured from the capture
   * itself during her first guard beat (before he can be speaking). Not a
   * constant: a quiet earpiece and a loud speakerphone get different bars.
   */
  let echoLevel = 0;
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
  const partialMinMs = opts.partialMinMs ?? 700;
  const partialEveryMs = opts.partialEveryMs ?? 1200;
  const partialMax = opts.partialMaxPerSegment ?? 3;
  /** The live track, so a track that ENDS can be reported instead of going quiet. */
  let liveTrack: { readyState?: string; addEventListener?: (t: string, cb: () => void) => void; removeEventListener?: (t: string, cb: () => void) => void } | null = null;
  let onTrackEnded: (() => void) | null = null;

  const emitPhase = (next: AlwaysOnPhase, note?: string) => {
    phase = next;
    opts.onPhase?.(next, note);
  };

  function buildAnalyser(granted: MediaStream): { read: () => number } | null {
    try {
      const Ctor = (typeof window !== 'undefined'
        ? (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext
        : undefined);
      if (!Ctor) return null;
      const ctx = new Ctor();
      context = ctx as unknown as { close?: () => unknown };
      const source = ctx.createMediaStreamSource(granted);
      const node = ctx.createAnalyser();
      node.fftSize = 1024;
      source.connect(node);
      const buf = new Float32Array(node.fftSize);
      return {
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

  function emitSegment(blob: Blob, cause: 'speech-end' | 'segment-max' | 'stop', ev: SegmentEvidence) {
    opts.onSegment({
      blob,
      ms: Math.max(0, Math.round(clock() - segmentStartedAt)),
      cause,
      fromPlayback: attributableToPlayback(ev),
      voicedFrames: ev.voicedFrames ?? 0,
      totalFrames: ev.totalFrames ?? 0,
    });
  }

  function beginSegment(now: number) {
    if (!stream || segmentOpen) return;
    lastPartialAt = now;
    partialsThisSegment = 0;
    try {
      const mime = typeof MediaRecorder !== 'undefined'
        && typeof MediaRecorder.isTypeSupported === 'function'
        && MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '';
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    } catch {
      recorder = null;
      return;
    }
    chunks = [];
    segmentStartedAt = now;
    segmentOpen = true;
    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: recorder?.mimeType ?? 'audio/mp4' });
      chunks = [];
      recorder = null;
      segmentOpen = false;
      const ev = takeEvidence();
      if (blob.size > 0) emitSegment(blob, 'speech-end', ev);
    };
    try {
      recorder.start(400);
    } catch {
      recorder = null;
      segmentOpen = false;
    }
  }

  function endSegment(cause: 'speech-end' | 'segment-max' | 'stop') {
    if (!recorder) {
      segmentOpen = false;
      takeEvidence();
      return;
    }
    const active = recorder;
    // Evidence is captured NOW: `segmentOpen = false` below lets the next
    // segment begin before this recorder's `onstop` arrives, and it must not
    // inherit this segment's verdict.
    const ev = takeEvidence();
    recorder = null;
    segmentOpen = false;
    try {
      // Tag the cause for the onstop handler before it fires.
      active.onstop = () => {
        const blob = new Blob(chunks, { type: active.mimeType || 'audio/mp4' });
        chunks = [];
        if (blob.size > 0) emitSegment(blob, cause, ev);
      };
      if (active.state !== 'inactive') active.stop();
      else active.onstop?.(new Event('stop') as unknown as Event);
    } catch {
      /* a wedged recorder must not stop the session */
    }
  }

  function tick() {
    if (phase !== 'armed') return;
    // Belt and braces: some WebKit builds end the track without the event.
    if (liveTrack && liveTrack.readyState === 'ended') {
      try { onTrackEnded?.(); } catch { /* ignore */ }
      return;
    }
    const now = clock();
    const speaking = Boolean(opts.isCompanionSpeaking?.());
    if (speaking && !wasCompanionSpeaking) {
      // Her audio just started (or a route change landed): ignore the analyser
      // for one beat, or the session switch itself registers as his voice.
      echoGuardUntil = now + guardMs;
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
    } else if (!speaking) {
      echoLevel = 0;
    }
    // The bar moves with her output, so her own echo cannot clear it.
    const threshold = echoThreshold(
      vad.floor,
      speaking ? Math.max(0, opts.playbackLevel?.() ?? 0, echoLevel) : 0,
    );
    const step = vadStep(vad, now, inGuard ? 0 : raw, threshold);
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
      if (step.voiced) segVoicedFrames += 1;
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
      return;
    }
    // J-101: PROVISIONAL WORDS WHILE HE IS STILL TALKING. The final upload is
    // the only authority; this just stops the room from being blank for the
    // seconds the utterance and its end-of-speech silence take. Never for a
    // segment that is her own echo, never more than `partialMax` times, and
    // never faster than `partialEveryMs`.
    if (segmentOpen && opts.onPartial && recorder && chunks.length > 0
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
        lastPartialAt = now;
        partialsThisSegment += 1;
        try {
          opts.onPartial({
            blob: new Blob(chunks, { type: recorder.mimeType || 'audio/mp4' }),
            ms: Math.max(0, Math.round(now - segmentStartedAt)),
            seq: partialsThisSegment,
          });
        } catch { /* a provisional read must never break the capture */ }
      }
    }
    if (closesSegment(step.event)) endSegment(step.event as 'speech-end' | 'segment-max');
  }

  return {
    async start() {
      if (phase === 'armed' || starting) return phase === 'armed';
      starting = true;
      emitPhase('opening');
      try {
        stream = await opts.getStream();
        const track = stream.getAudioTracks?.()[0];
        routeLabel = typeof (track as { label?: unknown } | undefined)?.label === 'string'
          ? ((track as { label: string }).label).trim()
          : '';
        if (routeLabel) opts.onRoute?.(routeLabel);
        if (!track || (track as { readyState?: string }).readyState === 'ended') {
          emitPhase('failed', 'no-track');
          starting = false;
          return false;
        }
        // A HELD STREAM CAN STILL DIE (J-101). Without this the level simply
        // reads 0 forever: the room looks armed and hears nothing, which is the
        // owner's 「zero response」. Report it, so the caller can say so and fall
        // back to a tap.
        liveTrack = track as typeof liveTrack;
        onTrackEnded = () => {
          if (phase !== 'armed') return;
          emitPhase('failed', 'track-ended');
          if (timer !== null) {
            clearTimer(timer);
            timer = null;
          }
          if (segmentOpen) endSegment('stop');
        };
        try { liveTrack?.addEventListener?.('ended', onTrackEnded); } catch { /* older iOS */ }
        analyser = opts.readLevel ? null : buildAnalyser(stream);
        vad = createVad();
        emitPhase('armed');
        timer = setTimer(tick, frameMs);
        starting = false;
        return true;
      } catch (err) {
        const name = (err as { name?: string } | null)?.name ?? 'error';
        stream = null;
        emitPhase('failed', name);
        starting = false;
        return false;
      }
    },
    stop() {
      starting = false;
      if (timer !== null) {
        clearTimer(timer);
        timer = null;
      }
      if (onTrackEnded) {
        try { liveTrack?.removeEventListener?.('ended', onTrackEnded); } catch { /* ignore */ }
      }
      onTrackEnded = null;
      liveTrack = null;
      if (segmentOpen) endSegment('stop');
      try { stream?.getTracks?.().forEach((t) => t.stop()); } catch { /* ignore */ }
      try { context?.close?.(); } catch { /* ignore */ }
      stream = null;
      analyser = null;
      context = null;
      segmentOpen = false;
      vad = createVad();
      emitPhase('off');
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
  };
}
