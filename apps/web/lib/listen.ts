'use client';
// Speech-to-text via the browser's built-in Web Speech API — free, no key,
// and on-device on Apple platforms. Cantonese maps to zh-HK (Apple's
// Cantonese recognizer).
//
// r2026-10-03.13: listenContinuous() adds ChatGPT-style voice mode — the mic
// stays open across utterances and auto-restarts through silences, while
// onSpeechStart fires the moment REAL talking is detected (the API never
// emits results for background noise), so the caller can barge-in and cut
// the companion's voice instantly.
// r2026-10-04.81: ChatGPT/Grok-live-transcript parity — onInterim streams the
// half-heard words to the UI the instant they land, and a ~1.1s silence
// timer force-finalizes the utterance (stop() flushes pending results as
// final), so the message sends the moment you stop talking, not when the
// browser eventually decides to.
// r2026-10-04.87: a real VAD (lib/vad.ts, Silero) can take over endpointing —
// pass externalEndpoint to disarm the internal silence timer, then flush
// finished utterances yourself through the returned handle's flush().

import { collectSpeechUpdate } from './speech-finals';
import { restoreYueHeardCaption } from './yue-heard-caption';
import {
  beginCapture,
  constructRecognizer,
  speechRecognitionAvailable,
  tryBeginCapture,
  type RecognitionLike,
} from './voice-session';

const LANG_MAP: Record<string, string> = {
  yue: 'zh-HK',
  zh: 'zh-CN',
  ja: 'ja-JP',
  en: 'en-US',
};

import { ENDPOINT_MS } from './mic-utterance';

export { ENDPOINT_MS };

/**
 * Every recognizer in this app is constructed by `lib/voice-session.ts` under
 * a capture lease. This module keeps only the *behaviour* of the recognizer
 * (results, restart, endpointing) — never a second capture client.
 */
export function listenSupported(): boolean {
  return speechRecognitionAvailable();
}

/**
 * What a short "can this browser actually start speech input?" probe found.
 * Deliberately small and honest: we can prove the service refused or never
 * came up; we cannot prove a silent room would transcribe.
 */
export type SpeechInputProbe =
  | 'ok' // recognizer attached and did not report a service/capture failure
  | 'unsupported' // no SpeechRecognition in this browser (iPhone Chrome)
  | 'blocked' // not-allowed / service-not-allowed (permission or dictation)
  | 'busy' // capture device held by another app (audio-capture)
  | 'unreachable' // 'network' — the speech service did not answer
  | 'error'; // start() threw or the recognizer never attached

/**
 * Start a recognizer just long enough to learn whether it can attach.
 *
 * The pre-chat gate uses this after `getUserMedia` succeeds: permission "on"
 * does not mean speech input works. Chrome's recognizer needs Google's online
 * service, so a granted mic plus a blocked service used to look identical to a
 * working mic that never hears anything. This probe turns that into a visible
 * sentence the owner can act on. It is a check, never a block: chat entry and
 * typing stay available whatever it returns.
 */
export function probeSpeechInput(
  lang: string,
  opts?: { settleMs?: number; timeoutMs?: number },
): Promise<SpeechInputProbe> {
  return probeSpeechInputDetail(lang, opts).then((detail) => detail.state);
}

/**
 * The same probe with the recognizer's raw error code attached, so the gate can
 * tell a per-site permission block (`not-allowed`) from the recognizer's own
 * service being switched off (`service-not-allowed`). Both used to collapse to
 * one "blocked" sentence, which sent the owner to the wrong settings screen.
 */
export interface SpeechInputProbeDetail {
  state: SpeechInputProbe;
  /** recognizer error code, when one was reported */
  code?: string;
}

export function probeSpeechInputDetail(
  lang: string,
  opts?: { settleMs?: number; timeoutMs?: number },
): Promise<SpeechInputProbeDetail> {
  // One short recognition lease. If a capture is already live the honest
  // answer is "busy" — never "no device", which sent the owner to hardware
  // settings for a microphone another client was holding.
  const lease = beginCapture('recognition', 'listen:probe-speech');
  if (!lease) return Promise.resolve({ state: 'busy', code: 'audio-capture' });
  const rec = constructRecognizer(lease);
  if (!rec) {
    lease.release();
    return Promise.resolve({ state: 'unsupported' });
  }
  const settleMs = opts?.settleMs ?? 1_200;
  const timeoutMs = opts?.timeoutMs ?? 4_000;
  return new Promise<SpeechInputProbeDetail>((resolve) => {
    rec.lang = LANG_MAP[lang] ?? 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    let settled = false;
    let started = false;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    let hardTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = (state: SpeechInputProbe, code?: string) => {
      if (settled) return;
      settled = true;
      if (settleTimer) clearTimeout(settleTimer);
      if (hardTimer) clearTimeout(hardTimer);
      try { rec.abort(); } catch { /* already ended */ }
      // The device must be free before the next capture (the next probe, a
      // chat session, or the recorder test) can open.
      lease.release();
      resolve(code ? { state, code } : { state });
    };
    rec.onstart = () => {
      started = true;
      // A service failure ('network') usually follows start() immediately;
      // give it a moment before calling this attach healthy.
      settleTimer = setTimeout(() => finish('ok'), settleMs);
    };
    rec.onresult = () => finish('ok');
    rec.onerror = (e) => {
      const code = e?.error ?? 'error';
      if (code === 'no-speech') { finish('ok'); return; }
      if (code === 'aborted') return;
      if (code === 'network') { finish('unreachable', code); return; }
      if (code === 'not-allowed' || code === 'service-not-allowed') { finish('blocked', code); return; }
      if (code === 'audio-capture') { finish('busy', code); return; }
      finish('error', code);
    };
    rec.onend = () => {
      // Ending with no error and no words is a normal quiet stretch once the
      // recognizer attached; attaching is the thing this probe tests.
      if (!settled) finish(started ? 'ok' : 'error');
    };
    hardTimer = setTimeout(() => finish(started ? 'ok' : 'error'), timeoutMs);
    try {
      rec.start();
    } catch (thrown) {
      const reason = recognitionReasonFromThrown(thrown);
      finish(
        reason === 'not-allowed' ? 'blocked' : reason === 'audio-capture' ? 'busy' : 'error',
        reason === 'not-allowed' ? 'not-allowed' : undefined,
      );
    }
  });
}

export interface ListenOptions {
  onStart?: (rec: { stop: () => void }) => void;
}

/** Listen for one utterance; resolves with the transcript, rejects on error/no-speech. */
export function listenOnce(lang: string, opts?: ListenOptions): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const lease = beginCapture('recognition', 'listen:once');
    if (!lease) { reject(new Error('audio-capture')); return; }
    const rec = constructRecognizer(lease);
    if (!rec) { lease.release(); reject(new Error('unsupported')); return; }
    rec.lang = LANG_MAP[lang] ?? 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    let settled = false;
    const finish = (fn: () => void) => {
      if (!settled) { settled = true; lease.release(); fn(); }
    };
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      const heard = restoreYueHeardCaption(transcript ?? '', lang);
      finish(() => (heard ? resolve(heard) : reject(new Error('empty'))));
    };
    rec.onerror = (e) => finish(() => reject(new Error(e?.error ?? 'error')));
    rec.onend = () => finish(() => reject(new Error('no-speech')));
    opts?.onStart?.({ stop: () => rec.stop() });
    try { rec.start(); } catch (err) { finish(() => reject(err instanceof Error ? err : new Error(String(err)))); }
  });
}

export interface ContinuousListenOptions {
  /** fired each time the recognizer actually starts capturing */
  onStart?: () => void;
  /**
   * First REAL talking detected in the current burst of speech. The Web
   * Speech API only produces results for actual human speech — background
   * noise, music and TV never fire this — so this is a trustworthy
   * voice-activity signal. Use it to barge-in: cut the companion's voice
   * off the instant the user starts talking, exactly like ChatGPT.
   */
  onSpeechStart?: () => void;
  /**
   * r81 — the half-heard words, live. Fired on every result with whatever
   * the recognizer currently holds as not-yet-final (empty string once the
   * burst finalizes). The UI paints this as the user's in-progress bubble.
   */
  onInterim?: (text: string) => void;
  /** each finished utterance — typically fed straight into the chat send() */
  onFinal: (text: string) => void;
  /** mode ended permanently (unsupported / mic permission denied) */
  onEnd?: (reason?: string) => void;
  /**
   * r87 — a real VAD (lib/vad.ts) owns endpointing: the internal ~1.1s
   * silence timer stands down, and the caller flushes finished utterances
   * explicitly through the returned handle's flush().
   *
   * NOT USED by the chat room any more (r2026-12-07.381): the VAD was a second
   * `getUserMedia` beside the recognizer, which an iPhone cannot run. The
   * chat room now leaves this unset so the recognizer's own endpoint sends.
   * Kept for any future in-session endpointer that does not capture audio.
   */
  externalEndpoint?: boolean;
}

/** r87 — what listenContinuous() hands back: stop() ends the session,
 * flush() force-finalizes the pending words right now (VAD-driven send). */
export interface ContinuousListenHandle {
  stop(): void;
  flush(): void;
}

/**
 * ChatGPT-style voice mode: the mic stays open and keeps listening across
 * utterances. Browsers silently drop continuous sessions after a silence —
 * this restarts the recognizer automatically until you call stop() (or the
 * mic errors out for good).
 *
 * r81 — endpointing: if ~1.1s pass with uncommitted words in the buffer, we
 * call stop(), which makes the browser flush those words as a FINAL result —
 * so the message sends right after you stop talking, like ChatGPT/Grok,
 * regardless of how slowly the recognizer would have decided on its own.
 *
 * r87 — with externalEndpoint, that timer is disarmed and the caller's VAD
 * triggers flush() instead; the returned handle is { stop, flush }.
 *
 * r2026-12-05 — attach escalation: a quiet stretch must keep restarting
 * forever, but a device that CANNOT attach (no microphone captured, start()
 * throwing, recognizer service down) used to retry every 250ms indefinitely
 * while the UI still showed "listening". That is the owner's "mic does not
 * work": a glowing button over a dead recognizer, and the next tap is spent
 * turning the (nonexistent) session off. After a few consecutive failed
 * attaches with no recognized word in between, end the session with the real
 * reason so the caller can explain it and reset to an OFF, tappable mic.
 */
/** Consecutive failed attaches (no words in between) before we give up. */
const MAX_ATTACH_FAILURES = 4;

/**
 * Consecutive 'network' errors (no words in between) before we give up.
 *
 * Chrome's recognizer depends on an online speech service. On a network that
 * blocks it, every attach errors with `network` and restarts — forever, under a
 * glowing "listening" orb, with no transcript. That is the owner's "user cannot
 * speak". A single blip must still recover (so the streak resets on any word),
 * but a service that never answers has to end with the real reason.
 */
const MAX_NETWORK_FAILURES = 3;

/** Map a thrown start() onto a Web Speech `onerror` code (same vocabulary). */
function recognitionReasonFromThrown(thrown: unknown): string {
  const name = (thrown as { name?: string } | null | undefined)?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'not-allowed';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return 'audio-capture';
  }
  return 'error';
}

export function listenContinuous(lang: string, opts: ContinuousListenOptions): ContinuousListenHandle {
  // THE chat-room capture client. One lease for the whole session; every
  // restart re-uses it, and no probe / VAD / recorder may open a second
  // stream while it is live (lib/voice-session.ts enforces that).
  const lease = tryBeginCapture('recognition', 'listen:continuous');
  if (!lease) {
    // Something else holds the microphone. Say "busy" — do not light an orb
    // over a session that never started.
    opts.onEnd?.('audio-capture');
    return { stop: () => {}, flush: () => {} };
  }
  let active = true;
  let rec: RecognitionLike | null = null;
  let bargeInFired = false;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;
  /** Consecutive attaches that produced no recognized word at all. */
  let failedAttaches = 0;
  /** Consecutive 'network' errors with no recognized word in between. */
  let networkFailures = 0;

  const giveUp = (reason: string) => {
    active = false;
    if (restartTimer) clearTimeout(restartTimer);
    lease.release();
    opts.onEnd?.(reason);
  };

  const start = () => {
    if (!active) return;
    const next = constructRecognizer(lease);
    if (!next) { giveUp('unsupported'); return; }
    rec = next;
    rec.lang = LANG_MAP[lang] ?? 'en-US';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = true;
    let endpointTimer: ReturnType<typeof setTimeout> | undefined;
    const armEndpoint = () => {
      if (opts.externalEndpoint) return; // r87 — the VAD owns endpointing
      if (endpointTimer) clearTimeout(endpointTimer);
      endpointTimer = setTimeout(() => {
        // quiet for ENDPOINT_MS with words still uncommitted — flush them:
        // stop() forces the browser to deliver the pending result as final
        try { rec?.stop(); } catch { /* already ended */ }
      }, ENDPOINT_MS);
    };
    const disarmEndpoint = () => {
      if (endpointTimer) { clearTimeout(endpointTimer); endpointTimer = undefined; }
    };
    rec.onresult = (e) => {
      // Words arrived — this attach is healthy, so the failure streak resets.
      failedAttaches = 0;
      networkFailures = 0;
      // Only finals the browser reports as NEW (resultIndex) are a new
      // utterance. Folding from 0 re-emitted every previous final on each
      // later event — the chat then re-sent the same user message forever.
      const { finalText, interim } = collectSpeechUpdate(e.results, e.resultIndex);
      const heard = (finalText + interim).trim();
      // any recognized text means a real voice (noise never reaches here),
      // so barge-in exactly once per burst of talking
      if (heard && !bargeInFired) { bargeInFired = true; opts.onSpeechStart?.(); }
      // r81 — stream the half-heard words to the UI (empty once finalized)
      opts.onInterim?.(restoreYueHeardCaption(interim, lang));
      if (interim.trim()) armEndpoint();
      else disarmEndpoint();
      const said = restoreYueHeardCaption(finalText, lang);
      if (said) { bargeInFired = false; disarmEndpoint(); opts.onFinal(said); }
    };
    rec.onerror = (e) => {
      const err = e?.error ?? 'error';
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        active = false;
        opts.onEnd?.(err);
        return;
      }
      // 'no-speech' is the normal end of a quiet stretch and 'aborted' is our
      // own stop(): both keep the old restart-forever behaviour.
      if (err === 'no-speech' || err === 'aborted') return;
      // 'network' is the recognizer SERVICE being unreachable, not this device
      // failing to open the mic. A blip must keep restarting (the old behaviour
      // that saved healthy sessions), but a service that never answers used to
      // restart forever under a "listening" button with no transcript — the
      // owner's "user cannot speak". After a consecutive streak with no words,
      // end with the real reason so the UI can say it.
      if (err === 'network') {
        networkFailures += 1;
        if (networkFailures >= MAX_NETWORK_FAILURES) giveUp('network');
        return;
      }
      // 'audio-capture' / anything else means this device could not attach.
      // Retry a few times (transient), then say so instead of spinning
      // invisibly under a "listening" button.
      failedAttaches += 1;
      if (failedAttaches >= MAX_ATTACH_FAILURES) giveUp(err);
    };
    rec.onend = () => {
      disarmEndpoint();
      if (!active) return;
      restartTimer = setTimeout(start, 250);
    };
    try {
      rec.start();
      opts.onStart?.();
    } catch (thrown) {
      failedAttaches += 1;
      if (failedAttaches >= MAX_ATTACH_FAILURES) {
        giveUp(recognitionReasonFromThrown(thrown));
        return;
      }
      restartTimer = setTimeout(start, 500);
    }
  };
  start();

  return {
    stop: () => {
      active = false;
      if (restartTimer) clearTimeout(restartTimer);
      // abort() releases the mic faster than stop() so off→on can re-acquire
      // (Chrome/Safari often keep the stream briefly after stop()).
      try { rec?.abort(); } catch {
        try { rec?.stop(); } catch { /* already stopped */ }
      }
      rec = null;
      // The device is free again only once this lease is released; the next
      // tap (or the recorder path) can then take it.
      lease.release();
    },
    // r87 — force the browser to deliver whatever words are pending as a
    // FINAL result immediately; onend restarts the session fresh after it
    flush: () => {
      try { rec?.stop(); } catch { /* already ended */ }
    },
  };
}
