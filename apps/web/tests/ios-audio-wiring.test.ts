// The 2026-12-07 iPhone Safari wiring — pinned as source contracts.
//
// Owner: "both voice and mic not working in my iphone safari, but both working
// in my PC chrome". Every assertion here is a load-bearing line of that fix:
// if a refactor drops one, the phone goes silent again and no runtime test
// would notice (there is no iPhone in CI). The behaviour itself is unit-tested
// in audio-capability / audio-unlock / mic-recorder; this file guards the
// WIRING between them and the chat room.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const web = join(__dirname, '..');
const read = (p: string) => readFileSync(join(web, p), 'utf8');

const chat = read('components/ChatPanel.tsx');
const voice = read('lib/voice.ts');
const gtts = read('lib/gtts.ts');
const edge = read('lib/edge-tts.ts');
const openai = read('lib/openai-tts.ts');
const stt = read('lib/speech-to-text.ts');

describe('the chat microphone on iPhone Safari records and uploads', () => {
  it('reads the real capability once instead of trusting one constructor', () => {
    expect(chat).toContain("import { detectAudioCapability");
    expect(chat).toContain('detectAudioCapability()');
    expect(chat).toContain("const micPath = audioCap.capture");
  });

  it('routes the recorder path through the engine in the tap itself', () => {
    // .386: the tap's decision table is `planMicTap` (lib/mic-tap.ts). The
    // recorder path must still be RECOGNISED here and executed in this task.
    expect(chat).toContain('planMicTap({');
    expect(chat).toMatch(/path: micPath === 'none' \? 'none' : micPath === 'recorder' \? 'recorder'/);
    expect(chat).toContain('beginRecorderTurn()');
    // The turn comes from the ENGINE (`startRecorderTurn`), whose first rung
    // calls `startRecording` — and therefore `getUserMedia` — synchronously.
    // (.393 made this async so a live playback teardown can SETTLE first; the
    // claim is the same — this function is the recorder entry, not a new path.)
    expect(chat).toMatch(/const beginRecorderTurn = (?:async )?\(\) => \{[\s\S]*?startRecorderTurn\(\{/);
    // The mime is the engine's decision per rung (mp4 via `recorderMime` on
    // Safari), never a literal in the component.
    expect(chat).not.toContain('mime: audioCap.recorderMime');
  });

  it('a second tap stops the recording; the orb only glows while it records', () => {
    // .386: "is this tap a stop?" is `plan.kind === 'stop'`, which the pure
    // table answers only for a handle whose mirrored phase IS `recording`.
    // The old direct `isRecorderPhaseLive(...)` call also had a silent
    // cancel-and-return for every other phase — that is what wedged the ref.
    expect(chat).toContain('if (plan.kind === \'stop\') {');
    expect(chat).toContain('recorderRef.current?.stop();');
    expect(chat).toMatch(/phase === 'recording'[\s\S]*?dispatchMic\(\{ type: 'opened' \}\)/);
    expect(chat).toMatch(/phase === 'uploading'[\s\S]*?dispatchMic\(\{ type: 'turn-off' \}\)/);
  });

  it('delivers the transcript as a real user turn, and a failure as a notice', () => {
    // J-080: the gate sits between the recogniser and `send()`, so the turn is
    // the ACCEPTED transcript (`verdict.text`). The raw `result.text` must not
    // be enqueued directly any more — that is the line that let
    // 「字幕志愿者 李宗盛」 become a chat turn.
    expect(chat).toContain('enqueueVoiceTurn(verdict.text)');
    expect(chat).not.toContain('enqueueVoiceTurn(result.text)');
    // The engine already classified the reason; the room dispatches it and
    // keeps the raw detail for `data-mic-detail`.
    expect(chat).toContain('const issue = result.error ?? \'error\'');
    expect(chat).toContain('setMicDetail(result.detail');
    expect(chat).toContain("dispatchMic({ type: 'fail', issue })");
  });

  it('never auto-opens the phone microphone without a tap', () => {
    expect(chat).toContain("if (micPath !== 'speech-recognition') return;");
  });

  it('stops the microphone when voice mode is turned off', () => {
    expect(chat).toMatch(/recorderRef\.current\?\.cancel\(\)/);
  });

  it('renders an honest notice only when there is genuinely no capture path', () => {
    expect(chat).toMatch(/if \(micPath !== 'none'\) return;/);
  });
});

describe('speech is played from a gesture-unlocked element', () => {
  it('primeAudioForChatEnter primes the warm element FIRST, synchronously', () => {
    const body = voice.slice(voice.indexOf('export function primeAudioForChatEnter'));
    const prime = body.indexOf('primeAudioUnlockInGesture()');
    const legacy = body.indexOf('unlockAudio(true)');
    expect(prime).toBeGreaterThan(-1);
    expect(prime).toBeLessThan(legacy);
  });

  it('every TTS tier takes its element from the pool (Chrome still gets new Audio)', () => {
    for (const [name, src] of [['gtts', gtts], ['edge', edge], ['openai', openai]] as const) {
      expect(src, name).toContain('acquireTtsAudioElement(');
      expect(src, name).not.toMatch(/const audio = new Audio\(/);
    }
  });

  it('a refused line is recorded as a state, not swallowed', () => {
    expect(gtts).toContain('notePlayRejected(err)');
    expect(edge).toContain('notePlayRejected(err)');
    expect(openai).toContain('notePlayRejected(err)');
    // J-102: the refusal is no longer its own banner — the fix was always one
    // tap anywhere, so the room arms the tap-to-replay chip instead.
    expect(chat).not.toContain('data-testid="speaker-gated"');
    expect(chat).toContain('armReplayForGesture(');
  });

  it('a real audible line retires the one-tap chip (J-093/J-102)', () => {
    // The ONE audio-start choke point is where the refusal is disproven.
    const start = voice.indexOf('function markVoiceStarted()');
    const end = voice.indexOf('export function voiceStartedSince');
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    expect(voice.slice(start, end)).toContain('noteAudioPlayed()');
    expect(voice).toContain('noteAudioPlayed');
    // The room arms the chip only for a real refusal ('unsupported' cannot be
    // fixed by a tap, so it must not promise one) and never on mount.
    expect(chat).toContain("if (state.phase !== 'blocked') return;");
    expect(chat).toContain("if (state.reason === 'unsupported') return;");
    expect(chat).not.toContain('setSpeakerGated');
  });
});

describe('the transcription hop', () => {
  it('posts the recorded mime to the worker /stt route', () => {
    expect(stt).toContain("export const STT_PATH = '/stt'");
    // J-151 may re-encode quiet clips as WAV; Content-Type follows the upload
    // blob (boosted or original), never a hard-coded mime.
    expect(stt).toContain("'Content-Type': upload.type || blob.type || 'audio/mp4'");
    expect(stt).toContain('STT_MAX_BYTES');
  });

  it('names every failure instead of inventing words', () => {
    for (const err of ["'no-service'", "'network'", "'empty'", "'too-long'", "'rejected'"]) {
      expect(stt).toContain(err);
    }
  });
});
