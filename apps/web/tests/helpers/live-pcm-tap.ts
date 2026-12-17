/**
 * Live PCM tap for phone-shaped harnesses (no real Web Audio graph).
 * J-160 refuses turn capture without a proven tap (`pcm-dead`); CI stubs
 * omit ScriptProcessor / AudioWorklet, so tests inject this instead.
 *
 * `takeWav` / `peekWav` stay null → MediaRecorder remains the STT bytes path
 * the older suites assert. `pcmFrames` > 0 satisfies the liveness proof.
 */
import type { GainedRecordTap } from '../../lib/mic-capture-gain';

export function livePcmTapStub(stream?: MediaStream): GainedRecordTap {
  return {
    stream:
      stream
      ?? ({ getTracks: () => [], getAudioTracks: () => [] } as unknown as MediaStream),
    backend: () => 'script',
    phase: () => 'live',
    gain: () => 1,
    setGainFromPeak: () => 1,
    clearPcm: () => {},
    pcmFrames: () => 128,
    peekWav: () => null,
    takeWav: () => null,
    disconnect: () => {},
  };
}
