/**
 * What THIS browser can actually do with audio — asked once, answered honestly.
 *
 * WHY THIS EXISTS
 * ---------------
 * The owner, 2026-12-07: "both voice and mic not working in my iphone safari,
 * but both working in my PC chrome". Two subsystems failed on one device and
 * neither said why, because the app inferred its abilities from a single
 * constructor:
 *
 *   - the mic path was assumed alive whenever `webkitSpeechRecognition`
 *     existed (`listenSupported()` in lib/listen.ts), and dead otherwise;
 *   - the speaker path was assumed alive because a silent `<audio>` had once
 *     played in a gesture.
 *
 * On iPhone Safari both inferences are wrong in opposite directions. Apple's
 * SpeechRecognition is prefix-only, needs the system Dictation service, and
 * ends a `continuous` session after the first utterance without reporting an
 * error — so the mic can look present and never deliver a word. And an
 * `<audio>` that played once is not a promise for the next line after the tab
 * was backgrounded.
 *
 * This module is the single place that answers "can this device speak?" and
 * "how can this device hear me?" from real feature detection, so the buttons
 * render a state that is true. It never guesses from a user-agent string alone
 * about an API: `isTypeSupported` and the constructors are asked directly.
 *
 * PURE MODULE: no React, no side effects, no module-level browser reads (the
 * live environment is read inside `detectAudioCapability()`), so tests can
 * drive any platform with a plain object.
 */

/** Which capture path the hero mic must use on this device. */
export type CapturePath =
  /** Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`). */
  | 'speech-recognition'
  /** `MediaRecorder` → our own transcription endpoint (lib/speech-to-text.ts). */
  | 'recorder'
  /** Nothing can capture on this browser — the button must say so. */
  | 'none';

/** Coarse device family, only used to pick a capture strategy + copy. */
export type AudioPlatform = 'ios' | 'android' | 'chrome-desktop' | 'other';

export type CaptureBlocked =
  /** no getUserMedia at all (insecure context, ancient WebView) */
  | 'no-capture'
  /** no way to turn captured audio into words */
  | 'no-transcriber'
  | null;

export interface AudioCapability {
  platform: AudioPlatform;
  /** An HTMLAudioElement can be created (every real browser). */
  audioOutput: boolean;
  /** `SpeechRecognition` / `webkitSpeechRecognition` constructor exists. */
  speechRecognition: boolean;
  /** `MediaRecorder` constructor exists. */
  mediaRecorder: boolean;
  /** A mime `MediaRecorder` will really accept, or null. */
  recorderMime: string | null;
  /** The one path the hero mic is allowed to use here. */
  capture: CapturePath;
  /** Why `capture` is 'none', for honest button copy. */
  captureBlocked: CaptureBlocked;
}

/** What we can observe about the environment. All optional for tests. */
export interface AudioEnv {
  userAgent: string;
  maxTouchPoints: number;
  hasSpeechRecognition: boolean;
  hasMediaRecorder: boolean;
  hasGetUserMedia: boolean;
  hasAudioElement: boolean;
  /** `MediaRecorder.isTypeSupported`, when present. */
  isTypeSupported?: ((mime: string) => boolean) | undefined;
}

/**
 * Mime candidates, most specific first. iOS Safari records ONLY `audio/mp4`
 * (it has no WebM encoder); Chrome/Chromium record `audio/webm;codecs=opus`
 * and may also accept mp4. Choosing with `isTypeSupported` is the only honest
 * way — a hard-coded mime makes `MediaRecorder` throw `NotSupportedError`,
 * which is exactly the "recorded nothing" failure we are replacing.
 */
export const RECORDER_MIME_CANDIDATES: readonly string[] = [
  'audio/mp4',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
];

/** Mime preference order for a platform (iOS leads with mp4, Chrome with webm). */
export function recorderMimeCandidates(platform: AudioPlatform): readonly string[] {
  if (platform === 'ios') {
    return [
      'audio/mp4',
      'audio/mp4;codecs=mp4a.40.2',
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
    ];
  }
  return [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
}

/** First mime the browser accepts, or null when it accepts none of them. */
export function chooseRecorderMime(
  platform: AudioPlatform,
  isTypeSupported?: ((mime: string) => boolean) | undefined,
): string | null {
  // No `isTypeSupported` means the browser exposes MediaRecorder without the
  // static helper (old Edge). Offer the platform default and let the
  // constructor decide — but say which one we tried.
  if (!isTypeSupported) return platform === 'ios' ? 'audio/mp4' : 'audio/webm';
  const order = recorderMimeCandidates(platform);
  for (const mime of order) {
    try {
      if (isTypeSupported(mime)) return mime;
    } catch {
      /* a throw is a "no" for this candidate */
    }
  }
  return null;
}

/** Device family from the user agent + touch points (iPadOS reports a Mac). */
export function audioPlatformOf(userAgent: string, maxTouchPoints = 0): AudioPlatform {
  const ua = userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  // iPadOS 13+ sends a desktop Safari UA; a Mac trackpad has maxTouchPoints 0.
  if (/Macintosh|Mac OS X/i.test(ua) && maxTouchPoints > 1) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  if (/Chrome\/|Chromium\//i.test(ua) && !/Mobile|iPhone|iPad|iPod|Android/i.test(ua)) {
    return 'chrome-desktop';
  }
  return 'other';
}

/** Read the live environment. Never throws; a locked-down browser reads false. */
export function readAudioEnv(): AudioEnv {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      userAgent: '',
      maxTouchPoints: 0,
      hasSpeechRecognition: false,
      hasMediaRecorder: false,
      hasGetUserMedia: false,
      hasAudioElement: false,
      isTypeSupported: undefined,
    };
  }
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
    MediaRecorder?: { isTypeSupported?: (mime: string) => boolean };
    Audio?: unknown;
  };
  const md = (navigator as { mediaDevices?: { getUserMedia?: unknown } }).mediaDevices;
  const Recorder = w.MediaRecorder;
  return {
    userAgent: navigator.userAgent || '',
    maxTouchPoints: navigator.maxTouchPoints || 0,
    hasSpeechRecognition: !!(w.SpeechRecognition || w.webkitSpeechRecognition),
    hasMediaRecorder: typeof Recorder === 'function',
    hasGetUserMedia: !!(md && typeof md.getUserMedia === 'function'),
    hasAudioElement: typeof w.Audio === 'function',
    isTypeSupported:
      typeof Recorder?.isTypeSupported === 'function'
        ? Recorder.isTypeSupported.bind(Recorder)
        : undefined,
  };
}

/**
 * The capability verdict.
 *
 * The capture decision, in order:
 *
 *  1. No `getUserMedia` → nothing can capture. Say so; never render a live mic.
 *  2. **iOS** → `recorder` whenever MediaRecorder exists, even if
 *     `webkitSpeechRecognition` is present. Apple's implementation is
 *     dictation-gated and single-utterance, so a `continuous` chat session
 *     cannot survive on it; using it produced a button that glowed and heard
 *     nothing. If MediaRecorder is absent on an old iOS, fall back to
 *     SpeechRecognition rather than pretending the mic is broken, and let the
 *     normal failure notice explain it.
 *  3. Everything else → `speech-recognition` when the constructor exists.
 *     This is the PC-Chrome path and it must stay byte-identical in behaviour.
 *  4. Otherwise `recorder` (Chrome always has it, so this is mostly Firefox).
 */
export function capabilityFromEnv(env: AudioEnv): AudioCapability {
  const platform = audioPlatformOf(env.userAgent, env.maxTouchPoints);
  const audioOutput = env.hasAudioElement;
  const recorderMime = env.hasMediaRecorder
    ? chooseRecorderMime(platform, env.isTypeSupported)
    : null;
  const recorderUsable = env.hasMediaRecorder && recorderMime !== null;

  let capture: CapturePath;
  let captureBlocked: CaptureBlocked = null;
  if (!env.hasGetUserMedia) {
    capture = 'none';
    captureBlocked = 'no-capture';
  } else if (platform === 'ios') {
    capture = recorderUsable ? 'recorder' : env.hasSpeechRecognition ? 'speech-recognition' : 'none';
    if (capture === 'none') captureBlocked = 'no-transcriber';
  } else if (env.hasSpeechRecognition) {
    capture = 'speech-recognition';
  } else if (recorderUsable) {
    capture = 'recorder';
  } else {
    capture = 'none';
    captureBlocked = 'no-transcriber';
  }

  return {
    platform,
    audioOutput,
    speechRecognition: env.hasSpeechRecognition,
    mediaRecorder: env.hasMediaRecorder,
    recorderMime,
    capture,
    captureBlocked,
  };
}

/** Live verdict for this browser. Cheap; call it, do not cache across loads. */
export function detectAudioCapability(): AudioCapability {
  return capabilityFromEnv(readAudioEnv());
}

/** True when the hero mic has a real path on this device. */
export function canCaptureAudio(cap: AudioCapability = detectAudioCapability()): boolean {
  return cap.capture !== 'none';
}

/**
 * True when the mic path needs the app's own transcription endpoint instead of
 * the browser's recognizer. The UI uses this to be honest about the extra hop.
 */
export function captureNeedsTranscriber(cap: AudioCapability = detectAudioCapability()): boolean {
  return cap.capture === 'recorder';
}
