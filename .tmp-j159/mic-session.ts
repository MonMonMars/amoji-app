'use client';
/**
 * THE MICROPHONE RUNTIME — the one executor of `lib/mic-state.ts`.
 *
 * THIS FILE OWNS THE DEVICE. Nothing else in the app:
 *   - calls `getUserMedia` (it goes through `voice-session.requestCaptureStream`,
 *     the single call site, which also hands the iOS audio session over);
 *   - constructs a `MediaRecorder`;
 *   - releases a capture lease;
 *   - schedules a capture timeout.
 *
 * The old split was `mic-engine` (ladder + watchdog) → `mic-recorder` (a second
 * lifecycle with its own `verifyTimer`/`maxTimer`/`settleTimer`) → `mic-machine`
 * (UI). Each layer owned part of the truth and could rewrite another layer's
 * reason. Every wait was a callback the platform might not fire. Now:
 *
 *   - the reducer in `mic-state.ts` decides every transition;
 *   - this runtime feeds it OBSERVED facts only (stream resolved, recorder
 *     started, track live/unmuted, blob delivered, relay answered) and the
 *     platform's raw error names;
 *   - each phase's deadline is armed here on entry and cleared on exit, and a
 *     timeout is delivered to the reducer as an event — so a turn can always
 *     end, with a name;
 *   - liveness is a CONTINUOUS signal: track `ended`/`mute`/`unmute` listeners
 *     plus a 200 ms heartbeat that re-reads `recorder.state`. A stream that
 *     looked healthy at 400 ms and died at 1.2 s is caught at 1.2 s.
 *
 * The listener entries (`mic-recorder.ts`, `mic-engine.ts`) are thin adapters:
 * they translate this model's states and reasons back into the existing public
 * shapes, so untouched callers (the gate, `ChatPanel`, the ladder) still work.
 */

import { createDefaultAudioContext } from './audio-output';
import { classifyMicError, type MicIssue } from './mic-recovery';
import { transcribeAudio, type SttError, type SttResult } from './speech-to-text';
import {
  MIC_CAPTURE_HEARTBEAT_MS,
  MIC_CAPTURE_PROOF_MS,
  MIC_MUTE_GRACE_MS,
  MIC_SILENCE_MS,
  MIC_SESSION_OFF,
  MIC_SILENT_ROUTE_MS,
  MIC_SPEECH_FRAMES,
  MIC_STREAM_DEAD_RETRY_MS,
  MIC_TIMESLICE_MS,
  audioTrackOf,
  captureEvidence,
  errorName,
  micCeilingFor,
  micDeadlineFor,
  micFailureDetail,
  micStopCause,
  reduceMicSession,
  rmsLevel,
  stopStreamTracks,
  streamAudioState,
  type MicCaptureIntent,
  type MicDeadlineId,
  type MicFailureCode,
  type MicSessionEvent,
  type MicSessionPhase,
  type MicSessionState,
  type MicStopCause,
} from './mic-state';
import {
  VAD_FLOOR_EASE,
  VAD_FLOOR_MAX,
  VAD_FLOOR_MIN,
  VAD_FLOOR_RATIO,
  vadThreshold,
} from './voice-activity';
import {
  MIC_PLAIN_CONSTRAINTS,
  beginCapture,
  requestCaptureStream,
  type CaptureLease,
} from './voice-session';
import { createGainedRecordTap, type GainedRecordTap } from './mic-capture-gain';
import {
  findPreferredInputId,
  inputDeviceIdOf,
  inputRouteLabel,
  namesInputDevice,
  withInputDevice,
  type MediaDevicesLike,
} from './mic-route';

/* ------------------------------------------------------------------ *
 * Public shapes
 * ------------------------------------------------------------------ */

export interface MicCaptureResult {
  /** The transcript, when speech was heard. */
  text?: string;
  /** The named failure. Never set together with `text`. */
  code?: MicFailureCode;
  /** The classifier's issue for that failure, so the copy stays actionable. */
  issue?: MicIssue;
  /** `inactive-no-data · recorder:inactive · track:live,muted=false` */
  detail?: string;
  /**
   * The input route this turn actually captured from, when the browser says:
   * `iPhone咪高風`, `OHR687 Acer Rose Gold Ear Ring`, ''. Carried out so the
   * failure copy can name the device instead of blaming the microphone.
   */
  route?: string;
  /**
   * WHY the recording stopped: `tap`, `silence`, `ceiling`, `recorder-ended`.
   * A fact about the turn, not a failure — and now carried on SUCCESS too, so
   * every ending can be named (`mic#4 · 3100ms · rule:silence`).
   */
  cause?: MicStopCause;
}

export interface MicCaptureOptions {
  /**
   * REQUIRED: is this a probe (the gate's 1.5 s self-test) or a turn (a human
   * speaking, up to 25 s)? A turn can never inherit the probe's budget; see
   * `micCeilingFor`.
   */
  intent: MicCaptureIntent;
  lang: string;
  /** The ladder rung's id, so a detail can read `recorder-plain · …`. */
  strategy?: string;
  /** A mime `MediaRecorder.isTypeSupported` accepted. '' = browser default. */
  mime?: string;
  /** Exactly what `getUserMedia` is asked for. Default: `{ audio: true }`. */
  constraints?: MediaStreamConstraints;
  /**
   * The recording's ceiling. Omitted → the intent's own ceiling (25 s turn /
   * 1.5 s probe). A turn below `MIC_MIN_TURN_MS` is clamped up, never honoured.
   */
  maxMs?: number;
  silenceMs?: number;
  /** Injectable for tests. Defaults to the worker's `/stt` route. */
  transcribe?: (blob: Blob, lang: string) => Promise<SttResult>;
  onState?: (state: MicSessionState) => void;
  /** Fires ONCE, after liveness was proven — never from a phase string. */
  onCaptured?: () => void;
  onResult: (result: MicCaptureResult) => void;
}

export interface MicCaptureHandle {
  /** The user tapped off (or the endpointer fired). Stop and transcribe. */
  stop(): void;
  /** Put the microphone away: no result, no notice. */
  cancel(): void;
  /** Diagnostics only — the observed `MediaRecorder.state`. */
  diagnostic(): string;
  /** The current model state (a value, never a live reference). */
  state(): MicSessionState;
}

const STT_CODE: Readonly<Record<SttError, MicFailureCode>> = {
  'no-service': 'service',
  rejected: 'service',
  network: 'network',
  empty: 'empty',
  'too-long': 'too-long',
};

/* ------------------------------------------------------------------ *
 * The runtime
 * ------------------------------------------------------------------ */

/**
 * Start ONE capture turn. Returns synchronously and issues `getUserMedia` in
 * this task — that is the WebKit gesture rule; callers must not `await` first.
 * Returns null when the browser cannot record at all (the caller reports the
 * honest reason instead of lighting a dead mic).
 */
export function startMicCapture(opts: MicCaptureOptions): MicCaptureHandle | null {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return null;
  const md = (navigator as { mediaDevices?: { getUserMedia?: unknown } }).mediaDevices;
  const RecorderCtor = (window as unknown as { MediaRecorder?: typeof MediaRecorder }).MediaRecorder;
  if (!md || typeof md.getUserMedia !== 'function' || typeof RecorderCtor !== 'function') return null;

  const strategy = opts.strategy ?? 'recorder';
  const maxMs = micCeilingFor(opts.intent, opts.maxMs);
  const silenceMs = opts.silenceMs ?? MIC_SILENCE_MS;

  // THE capture slot. A second client (a recognizer session, a probe, a VAD)
  // would contend for the phone's one audio session; `beginCapture` throws in
  // dev/test and refuses in production, and the caller reports an honest busy.
  const lease: CaptureLease | null = beginCapture('recorder', 'mic-session');
  if (!lease) {
    queueMicrotask(() => {
      try { opts.onResult({ code: 'busy', detail: micFailureDetail('busy', 'CaptureConflict') }); } catch { /* UI */ }
    });
    return {
      stop: () => {},
      cancel: () => {},
      diagnostic: () => 'no-recorder',
      state: () => MIC_SESSION_OFF,
    };
  }

  let state: MicSessionState = MIC_SESSION_OFF;
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let analyser: AnalyserNode | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let levels: Float32Array<ArrayBuffer> | null = null;
  let watchedTrack: MediaStreamTrack | null = null;
  /** J-154 — GainNode tap feeding MediaRecorder (VAD stays on raw `stream`). */
  let recordTap: GainedRecordTap | null = null;
  let recordGainArmed = false;
  let capturedNotified = false;
  let finished = false;
  let cancelled = false;
  let mime = opts.mime ?? '';

  let phaseTimer: ReturnType<typeof setTimeout> | undefined;
  let heartbeatTimer: ReturnType<typeof setInterval> | undefined;
  let pollTimer: ReturnType<typeof setInterval> | undefined;
  let muteGraceTimer: ReturnType<typeof setTimeout> | undefined;
  let liveAt = 0;
  let sawSpeech = false;
  let silenceSince: number | null = null;
  /**
   * WHAT THE ROUTE ACTUALLY DELIVERED. `measuredFrames` stays false when the
   * analyser could not run (no AudioContext, suspended graph) — in that case
   * the runtime must never claim "no speech", because it could not look.
   * `voicedFrames` counts frames at/above the relative VAD threshold — the
   * same evidence the endpointer uses to arm `sawSpeech` (J-154: absolute
   * `MIC_SILENCE_RMS = 0.012` sat on the owner's reported −38 dBFS capture).
   */
  let measuredFrames = false;
  let liveFrames = 0;
  let voicedFrames = 0;
  let firstLiveFrameAt = 0;
  /**
   * Relative noise floor for the turn path — same model as always-on
   * (`lib/voice-activity.ts`). Seeded so the first threshold is
   * `VAD_FLOOR_MIN` (permissive), then eases up if the room is loud.
   */
  let noiseFloor = VAD_FLOOR_MIN / VAD_FLOOR_RATIO;
  /** The device the turn is really recording from (`iPhone咪高風`, …). */
  let routeLabel = '';

  /* ---- state plumbing ------------------------------------------- */

  const notify = (next: MicSessionState) => {
    try { opts.onState?.(next); } catch { /* the UI must not break the machine */ }
  };

  /**
   * Apply an event and run the side effects of ENTERING/LEAVING a phase.
   * This is the only place a timer is armed or cleared.
   */
  const apply = (event: MicSessionEvent): MicSessionState => {
    const before = state;
    const next = reduceMicSession(state, event);
    if (next === state) return state;
    state = next;
    const phaseChanged = next.phase !== before.phase;
    if (phaseChanged && before.phase !== 'off' && before.phase !== 'failed') clearPhaseTimer();
    // Announce the new phase BEFORE its side effects: a `stopping` entry that
    // discovers the recorder is already inactive must be seen to have entered
    // `stopping` and then failed, never the reverse.
    notify(next);
    // Liveness proof is announced exactly once, and only from the model.
    if (next.captured && !capturedNotified) {
      capturedNotified = true;
      try { opts.onCaptured?.(); } catch { /* diagnostics must not break capture */ }
    }
    if (phaseChanged) enterPhase(next.phase);
    // A side effect may have advanced the state again (stop → failed). Callers
    // must see the current state, not the one that started this call.
    return state;
  };

  const enterPhase = (phase: MicSessionPhase) => {
    switch (phase) {
      case 'requesting':
      case 'opening':
      case 'transcribing':
        armPhaseTimer(phase);
        return;
      case 'live':
        liveAt = Date.now();
        armPhaseTimer('live');
        armHeartbeat();
        startEndpointer();
        return;
      case 'stopping':
        stopHeartbeat();
        stopEndpointer();
        // The platform is not obliged to answer `stop()`: WebKit accepts it,
        // flips the recorder to `inactive`, and never fires `onstop`. This
        // deadline — owned by the model, not by a callback — is what makes the
        // turn end anyway, with a name.
        armPhaseTimer('stopping');
        issueStop();
        return;
      case 'off':
      case 'failed':
        stopHeartbeat();
        stopEndpointer();
        clearPhaseTimer();
        detachTrackWatch();
        return;
      default:
        return;
    }
  };

  const armPhaseTimer = (phase: 'requesting' | 'opening' | 'transcribing' | 'stopping' | 'live') => {
    clearPhaseTimer();
    const ms = micDeadlineFor(phase, maxMs);
    if (ms === null) return;
    // `micDeadlineFor` has already proved this phase waits on a real deadline,
    // so the only phases that reach here are `live` plus the four that name
    // themselves. Naming the deadline here keeps one timer, one reward.
    const deadline: MicDeadlineId = phase === 'live' ? 'live' : (phase as MicDeadlineId);
    phaseTimer = setTimeout(() => {
      phaseTimer = undefined;
      onDeadline(deadline);
    }, ms);
  };

  const clearPhaseTimer = () => {
    if (phaseTimer) { clearTimeout(phaseTimer); phaseTimer = undefined; }
  };

  const onDeadline = (deadline: MicDeadlineId) => {
    if (finished || cancelled) return;
    const label = streamAudioState(stream);
    const evidence = deadline === 'live'
      ? `recorder:${recorder?.state ?? 'no-recorder'} · track:${label.label}`
      : undefined;
    const before = state.phase;
    const next = apply({ type: 'timeout', deadline, evidence });
    // A `live` deadline is the turn's ceiling: the reducer moves to `stopping`,
    // whose entry hook issues the real `stop()`. A `failed` transition must
    // also settle the caller; the failure came from the model, not a guess.
    if (next.phase === 'failed' && before !== 'failed') {
      settleFailure(next);
    }
  };

  /* ---- cleanup and settlement ----------------------------------- */

  const cleanup = () => {
    clearPhaseTimer();
    stopHeartbeat();
    stopEndpointer();
    if (muteGraceTimer) { clearTimeout(muteGraceTimer); muteGraceTimer = undefined; }
    if (levels) levels = null;
    try { source?.disconnect(); } catch { /* already gone */ }
    source = null;
    analyser = null;
    try { recordTap?.disconnect(); } catch { /* ignore */ }
    recordTap = null;
    recordGainArmed = false;
    // Detach BEFORE stopping our own tracks: our `track.stop()` must never look
    // like the platform ending the turn.
    detachTrackWatch();
    stopStreamTracks(stream);
    stream = null;
    recorder = null;
    lease.release();
  };

  const finish = (result: MicCaptureResult) => {
    if (finished) return;
    finished = true;
    cleanup();
    try { opts.onResult(result); } catch { /* the caller's problem, not ours */ }
  };

  /** The failure already lives in the model; the result only carries it out. */
  const settleFailure = (failed: MicSessionState) => {
    if (finished || cancelled) return;
    if (failed.phase !== 'failed') return;
    finish({
      code: failed.failure.code,
      issue: failed.failure.issue,
      detail: failed.failure.detail,
      // Optional facts are omitted when unknown, so a caller's exact-equality
      // assertions see the same shape as before this instrumentation.
      ...(routeLabel ? { route: routeLabel } : {}),
      ...(failed.stoppedBy ? { cause: failed.stoppedBy } : {}),
    });
  };

  const fail = (code: MicFailureCode, evidence?: string, issue?: MicIssue) => {
    if (finished || cancelled) return;
    const next = apply({ type: 'fail', code, evidence, issue });
    if (next.phase === 'failed' && next.failure.code === code) settleFailure(next);
  };

  /* ---- stop / cancel -------------------------------------------- */

  /**
   * `stopping` is entered exactly once per turn. The recorder's `onstop` may
   * never come (WebKit accepts `stop()` and goes silent), so the phase's own
   * deadline — owned by the model — is the guarantee that the turn ends.
   */
  const issueStop = () => {
    if (finished || cancelled) return;
    const rec = recorder;
    // J-155: PCM-only path — no MediaRecorder; finish from the WAV buffer.
    if (!rec) {
      if (state.phase === 'stopping' && recordTap) {
        const cause = micStopCause(state);
        const wav = recordTap.takeWav();
        const route = `route:${routeLabel || 'unknown'}`;
        if (!wav || wav.blob.size === 0) {
          fail('empty', `empty-blob · ${cause} · ${route}`);
          return;
        }
        if (opts.intent === 'turn' && measuredFrames && voicedFrames < MIC_SPEECH_FRAMES) {
          fail('silent-route', `voiced:${voicedFrames}/${liveFrames} · ${cause} · ${route}`);
          return;
        }
        apply({ type: 'blob' });
        runTranscribe(wav.blob, wav.peak);
        return;
      }
      if (state.phase === 'stopping') {
        const label = streamAudioState(stream);
        fail('inactive-no-data', `recorder:no-recorder · track:${label.label}`);
      }
      return;
    }
    if (rec.state === 'inactive') {
      const label = streamAudioState(stream);
      fail('inactive-no-data', `recorder:inactive · track:${label.label} · after:${Date.now() - liveAt}ms`);
      return;
    }
    try {
      rec.stop();
    } catch (thrown) {
      fail('recorder-error', captureEvidence(errorName(thrown) || 'MediaRecorder.stop', streamAudioState(stream).label));
    }
  };

  const requestStop = (because: MicStopCause = 'tap') => {
    if (finished || cancelled) return;
    if (state.phase !== 'live') return;
    // A MUTING TRACK IS NEVER "THE USER FINISHED TALKING". On iOS a muted
    // track yields pure silence, and the old endpointer read exactly that as
    // end-of-utterance, so the mic closed with no explanation at all. The mute
    // grace path owns this turn and will name it (`track-muted`).
    const track = audioTrackOf(stream);
    if (track && Boolean((track as { muted?: boolean }).muted)) return;
    apply({ type: 'stop', because });
  };

  const cancel = () => {
    if (finished) return;
    cancelled = true;
    apply({ type: 'cancel' });
    finished = true;
    cleanup();
  };

  /* ---- liveness -------------------------------------------------- */

  const armHeartbeat = () => {
    stopHeartbeat();
    heartbeatTimer = setInterval(() => { heartbeat(); }, MIC_CAPTURE_HEARTBEAT_MS);
  };

  const stopHeartbeat = () => {
    if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = undefined; }
  };

  /**
   * The liveness check the old one-shot could not be. Runs every 200 ms while
   * the turn is `live`; reads the TRACK (the device) and the RECORDER (what it
   * asked for) and only then decides.
   */
  const heartbeat = () => {
    if (finished || cancelled) return;
    if (state.phase !== 'live') return;
    const label = streamAudioState(stream);
    const track = watchedTrack;
    const muted = Boolean((track as { muted?: boolean } | null)?.muted);
    const elapsed = Date.now() - liveAt;

    if (!label.live) {
      fail('track-ended', `track:${label.label}`);
      return;
    }
    if (muted) {
      armMuteGrace(label);
      return;
    }
    if (recorder?.state === 'recording') {
      // THE PROOF: observed recording, live, unmuted, and it survived the
      // whole window. Only then may anything upstream call this "captured".
      if (!state.captured && elapsed >= MIC_CAPTURE_PROOF_MS) {
        apply({ type: 'proven' });
      }
      return;
    }
    // J-155: PCM tap alone is enough proof when MediaRecorder was refused.
    if (!recorder && recordTap) {
      if (!state.captured && elapsed >= MIC_CAPTURE_PROOF_MS && recordTap.pcmFrames() > 0) {
        apply({ type: 'proven' });
      }
      if (!state.captured && elapsed < MIC_CAPTURE_PROOF_MS) return;
      if (state.captured || recordTap.pcmFrames() > 0) return;
      fail(
        'inactive-no-data',
        `recorder:pcm-tap · track:${label.label} · after:${elapsed}ms`,
      );
      return;
    }
    // Not recording. Give a slow phone its proof window, then say exactly what
    // the recorder was doing — never wait for a turn ceiling that may not fire.
    if (!state.captured && elapsed < MIC_CAPTURE_PROOF_MS) return;
    fail(
      'inactive-no-data',
      `recorder:${recorder?.state ?? 'no-recorder'} · track:${label.label} · after:${elapsed}ms`,
    );
  };

  const armMuteGrace = (label: { label: string }) => {
    if (muteGraceTimer || finished || cancelled) return;
    muteGraceTimer = setTimeout(() => {
      muteGraceTimer = undefined;
      fail('track-muted', `muted-for:${MIC_MUTE_GRACE_MS}ms · track:${label.label}`);
    }, MIC_MUTE_GRACE_MS);
  };

  const onTrackEnded = () => {
    fail('track-ended', `track:${streamAudioState(stream).label}`);
  };
  const onTrackMuted = () => {
    armMuteGrace(streamAudioState(stream));
  };
  const onTrackUnmuted = () => {
    if (muteGraceTimer) { clearTimeout(muteGraceTimer); muteGraceTimer = undefined; }
  };

  const watchTrack = (granted: MediaStream) => {
    const track = audioTrackOf(granted);
    if (!track || typeof track.addEventListener !== 'function') return;
    watchedTrack = track;
    try { track.addEventListener('ended', onTrackEnded); } catch { /* ignore */ }
    try { track.addEventListener('mute', onTrackMuted); } catch { /* ignore */ }
    try { track.addEventListener('unmute', onTrackUnmuted); } catch { /* ignore */ }
  };

  const detachTrackWatch = () => {
    const track = watchedTrack;
    watchedTrack = null;
    if (!track || typeof track.removeEventListener !== 'function') return;
    try { track.removeEventListener('ended', onTrackEnded); } catch { /* ignore */ }
    try { track.removeEventListener('mute', onTrackMuted); } catch { /* ignore */ }
    try { track.removeEventListener('unmute', onTrackUnmuted); } catch { /* ignore */ }
  };

  /* ---- the silence endpointer ----------------------------------- */

  let speechFrames = 0;

  const startEndpointer = () => {
    stopEndpointer();
    try {
      // The SHARED context, not a fresh one: a context created in a promise
      // continuation is `suspended`, and a suspended graph returns silence —
      // the endpointer would then only ever fire on the max deadline.
      const ctx = createDefaultAudioContext();
      if (!ctx || !stream) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      source = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      levels = new Float32Array(analyser.fftSize);
      pollTimer = setInterval(() => {
        if (!analyser || !levels) return;
        const reading = streamAudioState(stream);
        const track = audioTrackOf(stream);
        // A dead track is the heartbeat's fact to name (`track-ended`); a
        // muted one belongs to the grace window (`track-muted`). Neither may
        // be re-read here as "the user stopped talking".
        if (!reading.live) return;
        if (track && Boolean((track as { muted?: boolean }).muted)) {
          silenceSince = null;
          speechFrames = 0;
          return;
        }
        // A suspended graph returns zeros and would look like an endless
        // silence. We cannot measure, so we do not decide.
        if (ctx.state !== 'running') return;
        analyser.getFloatTimeDomainData(levels);
        const level = rmsLevel(levels);
        const now = Date.now();
        // THE MEASUREMENT. Counted per turn and never reset by the teardown,
        // because `onstop` needs it to decide whether this recording is worth
        // uploading. `voicedFrames` is the same evidence that arms `sawSpeech`.
        measuredFrames = true;
        liveFrames += 1;
        if (firstLiveFrameAt === 0) firstLiveFrameAt = now;
        // Relative floor: only ease on quiet frames while speech is not open,
        // so his voice (or hers) never raises the bar against itself.
        const speechBar = vadThreshold(noiseFloor);
        if (level >= speechBar) {
          voicedFrames += 1;
          speechFrames += 1;
          // ONE click or the tail of her own voice is not speech. Only
          // sustained audio arms the endpointer, so a stray sample cannot turn
          // the next silence window into "he finished his sentence".
          if (speechFrames >= MIC_SPEECH_FRAMES) {
            sawSpeech = true;
            // J-154: arm live capture gain once speech is real, from the level
            // that cleared the bar — MediaRecorder already running on the tap.
            if (!recordGainArmed && recordTap) {
              recordTap.setGainFromPeak(level);
              recordGainArmed = true;
            }
          }
          silenceSince = null;
          return;
        }
        speechFrames = 0;
        if (!sawSpeech) {
          const eased = noiseFloor + (level - noiseFloor) * VAD_FLOOR_EASE;
          noiseFloor = Math.min(VAD_FLOOR_MAX, Math.max(0.0005, eased));
          // A ROUTE THAT NEVER DELIVERS ONE FRAME OF VOICE IS NOT "STILL
          // THINKING". The owner's Bluetooth ear ring recorded six silent
          // seconds and the service answered with invented words. Four
          // measured seconds of nothing is conclusive enough to name the
          // input device, and far better than making him wait for the 25 s
          // ceiling to say nothing at all.
          //
          // TURN ONLY: a probe is the gate's "can this device capture at
          // all?" self-test, where a quiet room is a PASS (it ends at 1.5 s
          // anyway). The gate path is fixed and must not gain this verdict.
          if (
            opts.intent === 'turn'
            && firstLiveFrameAt > 0
            && now - firstLiveFrameAt >= MIC_SILENT_ROUTE_MS
          ) {
            fail(
              'silent-route',
              `route:${routeLabel || 'unknown'} · voiced:0/${liveFrames} · after:${now - firstLiveFrameAt}ms`,
            );
          }
          return;
        }
        if (silenceSince === null) { silenceSince = now; return; }
        if (now - silenceSince >= silenceMs) {
          // The utterance ended the way it should: by silence, NAMED as such,
          // with the recording that exists uploaded. Never a silent close.
          requestStop('silence');
        }
      }, 120);
    } catch {
      // No endpointer (rare). The max deadline and the second tap still end it.
      analyser = null;
      levels = null;
    }
  };

  const stopEndpointer = () => {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = undefined; }
    try { source?.disconnect(); } catch { /* ignore */ }
    source = null;
    analyser = null;
    levels = null;
    sawSpeech = false;
    speechFrames = 0;
    silenceSince = null;
    noiseFloor = VAD_FLOOR_MIN / VAD_FLOOR_RATIO;
  };

  /* ---- the stream ------------------------------------------------ */

  /**
   * iOS can resolve `getUserMedia` with a track that is already `ended` for a
   * beat after the previous capture released the device. Attaching a recorder
   * to that corpse is a dead end. Stop it, give the device one beat, and ask
   * ONCE more — inside this turn, before any ladder descent.
   */
  /**
   * PREFER THE BUILT-IN INPUT ON A REAL TURN (owner measurement, 2026-12-09).
   *
   * `{ audio: true }` takes the SYSTEM DEFAULT route. On the owner's iPhone
   * that default was a Bluetooth ear ring that recorded pure silence while a
   * second run on `iPhone咪高風` transcribed him perfectly. iOS only reveals
   * labels after a grant, so the sequence is: open the default → read
   * `enumerateDevices()` → re-open pinned to the built-in `deviceId`.
   *
   * Never applied to a probe (the pre-chat gate is fixed and its 1.5 s budget
   * cannot afford a second `getUserMedia`), and never to a caller that already
   * named a device. Every step is best-effort: an ambiguous label, a refused
   * `deviceId` or a missing API all fall back to the stream that just opened.
   */
  const preferBuiltInInput = async (granted: MediaStream): Promise<MediaStream> => {
    if (opts.intent !== 'turn') return granted;
    if (namesInputDevice(opts.constraints)) return granted;
    const openedId = inputDeviceIdOf(granted);
    const md = (typeof navigator !== 'undefined' ? navigator : null) as
      | { mediaDevices?: MediaDevicesLike }
      | null;
    const preferred = await findPreferredInputId(md?.mediaDevices ?? null);
    if (!preferred || preferred === openedId) return granted;
    if (cancelled) return granted;
    // iOS keeps ONE capture session per page: the default route has to be
    // released before the built-in can be asked for.
    stopStreamTracks(granted);
    try {
      const explicit = await requestCaptureStream(
        lease,
        withInputDevice(opts.constraints ?? MIC_PLAIN_CONSTRAINTS, preferred),
      );
      if (cancelled) {
        stopStreamTracks(explicit);
        throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
      }
      if (streamAudioState(explicit).live) return explicit;
      stopStreamTracks(explicit);
    } catch {
      // A refused device selection (`OverconstrainedError` / `NotFoundError`)
      // is not a capture failure: reopen the default that JUST worked rather
      // than telling the owner the microphone broke.
      if (cancelled) throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
    }
    if (cancelled) throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
    return requestCaptureStream(lease, opts.constraints ?? MIC_PLAIN_CONSTRAINTS);
  };

  const acquireStream = async (): Promise<MediaStream> => {
    let dead: { label: string } | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (cancelled) throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
      const granted = await requestCaptureStream(lease, opts.constraints ?? MIC_PLAIN_CONSTRAINTS);
      if (cancelled) {
        stopStreamTracks(granted);
        throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
      }
      const reading = streamAudioState(granted);
      if (reading.live) {
        const routed = await preferBuiltInInput(granted);
        routeLabel = inputRouteLabel(routed);
        return routed;
      }
      stopStreamTracks(granted);
      dead = reading;
      if (attempt === 0) await new Promise<void>((r) => { setTimeout(r, MIC_STREAM_DEAD_RETRY_MS); });
    }
    throw Object.assign(new Error('dead stream'), {
      name: 'DeadStream',
      streamState: dead?.label ?? 'none',
    });
  };

  const onStream = (granted: MediaStream) => {
    stream = granted;
    watchTrack(granted);
    apply({ type: 'stream-open' });

    // J-155: PCM tap for STT (WAV + measured peak). MediaRecorder watches the
    // RAW mic for capture proof only — never a MediaStreamDestination.
    // Analyser / endpointer stay on `granted` (raw). Seed a quiet-iPhone boost
    // so the first syllables in the PCM buffer are not near silence; speech
    // arming may refine the gain from a measured frame.
    try { recordTap?.disconnect(); } catch { /* ignore */ }
    recordTap = createGainedRecordTap(granted);
    recordGainArmed = false;
    if (recordTap) {
      recordTap.setGainFromPeak(0.012);
      recordTap.clearPcm();
    }
    const recordStream = granted;

    const recorderOptions: MediaRecorderOptions | undefined = mime ? { mimeType: mime } : undefined;
    try {
      recorder = recorderOptions
        ? new RecorderCtor(recordStream, recorderOptions)
        : new RecorderCtor(recordStream);
    } catch (thrown) {
      // The chosen mime was refused even though isTypeSupported said yes. Retry
      // once with the browser default rather than failing the whole turn.
      const refusal = errorName(thrown) || 'NotSupportedError';
      try {
        recorder = new RecorderCtor(recordStream);
        mime = recorder.mimeType || mime;
      } catch {
        // PCM-only still uploads when MediaRecorder refuses.
        if (!recordTap) {
          fail('no-recorder', captureEvidence(refusal, streamAudioState(granted).label));
          return;
        }
        recorder = null;
      }
    }

    const chunks: Blob[] = [];
    if (recorder) {
      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = (event: Event) => {
        const raw = errorName((event as { error?: unknown }).error) || 'MediaRecorderError';
        fail('recorder-error', captureEvidence(raw, streamAudioState(stream).label));
      };
      recorder.onstop = () => {
        if (finished || cancelled) { cleanup(); return; }
        // A recorder that stopped on its own is still an upload; the orb must not
        // be left claiming to record.
        if (state.phase === 'live') apply({ type: 'stop', because: 'recorder-ended' });
        if (state.phase !== 'stopping') return;
        const cause = micStopCause(state);
        // J-155: prefer gained PCM WAV with a measured peak. AAC is fallback.
        const wav = recordTap?.takeWav();
        const type = wav ? 'audio/wav' : (mime || chunks[0]?.type || 'audio/mp4');
        const blob = wav?.blob ?? new Blob(chunks, { type });
        const measuredPeak = wav?.peak;
        const route = `route:${routeLabel || 'unknown'}`;
        if (blob.size === 0) {
          // NAMED: an empty recording after a silence-end is "he stopped
          // talking", not "the microphone is broken".
          fail('empty', `empty-blob · ${cause} · ${route}`);
          return;
        }
        // WE NEVER UPLOAD A RECORDING THE ROUTE PUT NO VOICE INTO.
        //
        // The owner's 2026-12-09 measurement: a Bluetooth ear ring recorded a
        // full 6 s clip that the service answered with 「字幕志愿者 李宗盛」 —
        // an invented line. Sending that to the chat as HIS words is worse than
        // saying the input route was silent. `measuredFrames` is false when the
        // analyser could not run (no AudioContext / suspended graph): then we
        // honestly cannot judge, so the blob is uploaded as before.
        //
        // TURN ONLY: for a probe, a quiet room is a PASS (device + permission +
        // relay all worked), which is the gate's existing contract.
        if (opts.intent === 'turn' && measuredFrames && voicedFrames < MIC_SPEECH_FRAMES) {
          fail('silent-route', `voiced:${voicedFrames}/${liveFrames} · ${cause} · ${route}`);
          return;
        }
        apply({ type: 'blob' });
        runTranscribe(blob, measuredPeak);
      };
    }

    if (recorder) {
      try {
        // A TIMESLICE, not a bare start: WebKit otherwise buffers the whole turn
        // and a track that dies mid-recording takes every byte with it.
        recorder.start(MIC_TIMESLICE_MS);
      } catch {
        try {
          recorder.start();
        } catch (thrown) {
          if (!recordTap) {
            fail(
              'no-recorder',
              captureEvidence(errorName(thrown) || 'MediaRecorder.start', streamAudioState(granted).label),
            );
            return;
          }
          recorder = null;
        }
      }
    }
    if (!recorder && !recordTap) {
      fail('no-recorder', captureEvidence('no-recorder', streamAudioState(granted).label));
      return;
    }
    // PCM-only: treat the tap as "recording" for the state machine / heartbeat.
    apply({ type: 'recorder-start' });
    if (!recorder && recordTap) {
      // Heartbeat proof needs something that looks live — mark proven after the
      // usual window once PCM has frames (see heartbeat).
    }
  };

  const runTranscribe = (blob: Blob, measuredPeak?: number) => {
    const run = opts.transcribe
      ?? ((b: Blob, l: string) => transcribeAudio(b, { lang: l, peak: measuredPeak }));
    void run(blob, opts.lang)
      .then((result) => {
        if (finished || cancelled) { cleanup(); return; }
        if (result.ok) {
          // Read the stop cause BEFORE the transition: `transcribed` resolves
          // to `off` and that state deliberately carries no cause.
          const stopCause = state.stoppedBy ?? undefined;
          const done = apply({ type: 'transcribed' });
          if (done.phase !== 'off') return;
          finish({
            text: result.text,
            ...(routeLabel ? { route: routeLabel } : {}),
            ...(stopCause ? { cause: stopCause } : {}),
          });
          return;
        }
        // The stop cause rides along: `empty · stt:empty · cause:silence`
        // tells the owner the mic closed because he stopped talking, not that
        // the device failed.
        const cause = micStopCause(state);
        fail(STT_CODE[result.error] ?? 'error', `stt:${result.error} · ${cause} · route:${routeLabel || 'unknown'}`);
      })
      .catch(() => {
        fail('network', 'stt:threw');
      });
  };

  const onStreamError = (err: unknown) => {
    if (cancelled) {
      cleanup();
      apply({ type: 'cancel' });
      finished = true;
      return;
    }
    const dead = (err as { streamState?: string }).streamState;
    if (dead) {
      fail('dead-stream', captureEvidence('DeadStream', dead), classifyMicError(err));
      return;
    }
    fail('capture-refused', captureEvidence(errorName(err) || 'getUserMedia'), classifyMicError(err));
  };

  // ---- the gesture task: ask for the microphone NOW -----------------------
  // `apply` announces `requesting` and arms the phase's deadline; the request
  // itself is issued in this task, which is what WebKit requires.
  apply({ type: 'request', strategy });
  void acquireStream().then(onStream, onStreamError);

  return {
    stop: () => requestStop('tap'),
    cancel,
    diagnostic: () => recorder?.state ?? 'no-recorder',
    state: () => state,
  };
}
