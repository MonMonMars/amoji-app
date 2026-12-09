/**
 * THE ROOM HOLDS ONE AUDIO SESSION (owner, 2026-12-09).
 *
 * 「How about the mic can always working whatever the character is talking or
 *  not.」
 *
 * iOS gives a page ONE exclusive audio session. Per the W3C audio-session work
 * item, setting a type other than `play-and-record`/`auto` ends the microphone
 * track — so every write of `playback` while a capture is alive is destructive.
 *
 * `lib/audio-session.ts` already refuses to write `playback` while a capture
 * hold exists; it remembers the request and applies it at the last release.
 * The defect was the SCOPE of that hold: one turn, not the room. Between turns
 * the app wrote `playback`, and every companion utterance / visibility return
 * queued another one.
 *
 * These tests pin the room-scoped contract, from the outside:
 *   - with the room hold, no companion/visibility path may write `playback`;
 *   - the same holds on a simulated utterance and a simulated visibilitychange;
 *   - the desktop platform is untouched (no Audio Session API → no writes);
 *   - and the call site really takes the hold (M-5: a future refactor cannot
 *     quietly drop it).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  captureAudioSessionHeld,
  holdCaptureAudioSession,
  releaseCaptureAudioSession,
  requestPlaybackAudioSession,
  __resetAudioSessionForTests,
} from '../lib/audio-session';
import {
  bindVoiceChatFocusLifecycle,
  companionPlaybackSession,
  duckExternalAudioForCompanion,
  enterVoiceChatAudioSession,
  leaveVoiceChatAudioSession,
} from '../lib/voice-chat-focus';
import { ensureCompanionPlaybackRoute, resetSharedAudioContextForTests } from '../lib/audio-output';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1';

function installIphone() {
  const session = { type: 'auto' };
  vi.stubGlobal('navigator', {
    userAgent: IPHONE_UA,
    maxTouchPoints: 5,
    mediaDevices: {},
    audioSession: session,
  });
  return session;
}

/** Every helper the companion-speech and lifecycle paths can reach. */
function everyPlaybackPath(): void {
  enterVoiceChatAudioSession();
  companionPlaybackSession();
  duckExternalAudioForCompanion();
  ensureCompanionPlaybackRoute();
  requestPlaybackAudioSession();
  leaveVoiceChatAudioSession();
}

describe('the room hold keeps play-and-record for the whole session', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    __resetAudioSessionForTests();
    resetSharedAudioContextForTests();
  });

  afterEach(() => {
    __resetAudioSessionForTests();
    resetSharedAudioContextForTests();
    vi.unstubAllGlobals();
  });

  it('is the ONLY thing that keeps the type: without it, the paths write playback', () => {
    // This is the pre-fix world, reproduced: the same calls that run on entry
    // and on every companion line. It proves the paths are live, so the test
    // below cannot pass vacuously.
    const session = installIphone();
    everyPlaybackPath();
    expect(session.type).toBe('playback');
  });

  it('no companion or visibility path can write `playback` while the room holds', () => {
    const session = installIphone();
    const hold = holdCaptureAudioSession('chat-room');
    expect(session.type).toBe('play-and-record');

    everyPlaybackPath();
    expect(session.type).toBe('play-and-record');

    // A per-turn capture stacking on top must not change the answer either.
    const turn = holdCaptureAudioSession('voice-session:recorder');
    everyPlaybackPath();
    expect(session.type).toBe('play-and-record');

    releaseCaptureAudioSession(turn);
    expect(session.type).toBe('play-and-record');

    // Only the room's own release ends the hold.
    releaseCaptureAudioSession(hold);
    expect(captureAudioSessionHeld()).toBe(false);
  });

  it('a simulated visibility return cannot move the session while held', () => {
    const session = installIphone();
    const hold = holdCaptureAudioSession('chat-room');
    const detach = bindVoiceChatFocusLifecycle();
    // `document.hidden` is what the real listener reads. jsdom-free tests use a
    // stub, so the listener is driven through the same document object.
    const doc = (globalThis as unknown as {
      document?: { hidden: boolean; dispatchEvent?: (e: Event) => boolean };
    }).document;
    if (doc) {
      doc.hidden = false;
      doc.dispatchEvent?.(new Event('visibilitychange'));
    }
    expect(session.type).toBe('play-and-record');
    detach();
    // `detach()` calls leaveVoiceChatAudioSession(); still held by the room.
    expect(session.type).toBe('play-and-record');
    releaseCaptureAudioSession(hold);
  });

  it('desktop has no Audio Session API and is never touched', () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/131', maxTouchPoints: 0 });
    const hold = holdCaptureAudioSession('chat-room');
    everyPlaybackPath();
    expect(hold).toBeNull();
    expect(captureAudioSessionHeld()).toBe(false);
    expect(() => releaseCaptureAudioSession(hold)).not.toThrow();
  });

  it('the room really takes the hold and the always-on engine (call site)', () => {
    const chat = readFileSync(join(__dirname, '..', 'components/ChatPanel.tsx'), 'utf8');
    // One session type for the room, taken on mount and released on unmount.
    expect(chat).toContain("holdCaptureAudioSession('chat-room')");
    expect(chat).toContain('releaseCaptureAudioSession(hold)');
    // …and it must be inside the Apple-touch-guarded effect, not the desktop path.
    expect(chat).toMatch(/if \(!isAppleTouchDevice\(\)\) return;\s*const hold = holdCaptureAudioSession\('chat-room'\)/);
  });
});
