/**
 * Owner report 2026-12-01: "the character keep talking when I enter the
 * character selection page, please make all sound and voice stop at character
 * select page and setting page."
 *
 * lib/audio-silence.ts is the ONE routine for that. These tests pin the two
 * properties the owner keeps losing:
 *   1. EVERY channel is stopped, not just speech (music beds, reaction SFX and
 *      the ambient scene bed are separate engines with separate state);
 *   2. the stop STICKS — a queued utterance or a queue that drains a task
 *      later is cancelled again after the first cancel, which is the
 *      "it starts talking again a beat later" regression class.
 *
 * The module is imported ONCE, before any fake clock exists. A cold dynamic
 * import per test (with fake timers already installed) stalled past the 5 s
 * default under full-suite load, and its abandoned late-cancel timers then
 * fired into the next test. Each test therefore normalises the shared state
 * (open gate, baseline counters) and drains its own timers in afterEach.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  stopSpeaking: vi.fn(),
  stopVoiceClip: vi.fn(),
  endPerformanceMusic: vi.fn(),
  ambientStop: vi.fn(),
  ambientStart: vi.fn(),
  holdAmbientForSettings: vi.fn(),
  releaseAmbientHold: vi.fn(),
  speechCancel: vi.fn(),
}));

vi.mock('../lib/voice', () => ({ stopSpeaking: mocks.stopSpeaking }));
vi.mock('../lib/play-voice-clip', () => ({ stopVoiceClip: mocks.stopVoiceClip }));
vi.mock('../lib/music', () => ({ endPerformanceMusic: mocks.endPerformanceMusic }));
vi.mock('../lib/sfx', () => ({
  ambientStop: mocks.ambientStop,
  ambientStart: mocks.ambientStart,
  holdAmbientForSettings: mocks.holdAmbientForSettings,
  releaseAmbientHold: mocks.releaseAmbientHold,
}));

type FakeWindow = {
  location: { pathname: string };
  localStorage: { getItem: (key: string) => string | null };
};

const g = globalThis as {
  window?: FakeWindow;
  speechSynthesis?: { cancel: () => void };
};

let audio!: typeof import('../lib/audio-silence');

// Real timers: nothing here should race the module graph.
beforeAll(async () => {
  audio = await import('../lib/audio-silence');
});

function installWindow(pathname = '/chat', backgroundSoundOptIn = true): void {
  g.window = {
    location: { pathname },
    // Background sound is OFF by default (`!== 'off'` means muted). The route
    // tests exercise the explicit opt-in; the opt-out case has its own test.
    localStorage: {
      getItem: (key: string) =>
        key === 'amoji.bgm-mute.v2' ? (backgroundSoundOptIn ? 'off' : 'on') : null,
    },
  };
  g.speechSynthesis = { cancel: mocks.speechCancel };
}

function removeWindow(): void {
  delete g.window;
  delete g.speechSynthesis;
}

describe('silenceAllAudio', () => {
  beforeEach(() => {
    for (const fn of Object.values(mocks)) fn.mockClear();
    installWindow();
    // Shared module state: every test starts from "chat is allowed to speak".
    audio.openChatAudio();
    vi.useFakeTimers();
  });

  afterEach(() => {
    // Drain the routine's own late cancels so they cannot leak into the next
    // test's spy counts.
    vi.runAllTimers();
    vi.useRealTimers();
    removeWindow();
  });

  it('stops speech, reaction SFX, music/singing and ambient in one pass', () => {
    const before = audio.audioSilenceState().count;
    audio.silenceAllAudio('left-chat');

    // Every channel, explicitly — a single stopX() is not enough.
    expect(mocks.stopSpeaking).toHaveBeenCalledTimes(1);
    expect(mocks.stopVoiceClip).toHaveBeenCalledTimes(1);
    expect(mocks.endPerformanceMusic).toHaveBeenCalledTimes(1);
    expect(mocks.ambientStop).toHaveBeenCalledTimes(1);

    const state = audio.audioSilenceState();
    expect(state.count).toBe(before + 1);
    expect(state.lastReason).toBe('left-chat');
    expect(state.lastAt).toBeGreaterThan(0);
  });

  it('cancels the browser speech queue again on later tasks (no late re-fire)', () => {
    audio.silenceAllAudio('left-chat');

    // stopSpeaking is mocked here, so any cancel() is the routine's own mop.
    expect(audio.audioSilenceState().pendingLateCancels).toBe(2);

    vi.advanceTimersByTime(0);
    expect(mocks.speechCancel).toHaveBeenCalledTimes(1);

    // The OS voice queue drains a task or two after cancel(); the queued
    // utterance that used to speak ~150 ms after the route change is cut here.
    vi.advanceTimersByTime(160);
    expect(mocks.speechCancel).toHaveBeenCalledTimes(2);
    expect(audio.audioSilenceState().pendingLateCancels).toBe(0);
  });

  it('closes the chat speech gate so a pending reply cannot enqueue behind the cut', async () => {
    const gate = await import('../lib/chat-speech-gate');
    expect(gate.chatSpeechGateOpen()).toBe(true);

    audio.silenceAllAudio('left-chat');
    expect(gate.chatSpeechGateOpen()).toBe(false);

    audio.openChatAudio();
    expect(gate.chatSpeechGateOpen()).toBe(true);
  });

  it('is idempotent and safe when nothing is playing', () => {
    const before = audio.audioSilenceState().count;
    audio.silenceAllAudio('settings-open');
    audio.silenceAllAudio('settings-open');
    expect(audio.audioSilenceState().count).toBe(before + 2);
    expect(audio.audioSilenceState().lastReason).toBe('settings-open');
    expect(mocks.ambientStop).toHaveBeenCalledTimes(2);
  });

  // t-bgmrestore (D4): opening Settings stops the bed AND holds it, so a
  // backdrop tapped inside the sheet cannot start sound underneath the sheet.
  // Leaving the chat room is a different thing: it must not leave a hold behind.
  it('opening Settings holds the bed; leaving chat releases any hold', () => {
    audio.silenceAllAudio('settings-open');
    expect(mocks.holdAmbientForSettings).toHaveBeenCalledTimes(1);
    expect(mocks.releaseAmbientHold).not.toHaveBeenCalled();

    for (const fn of Object.values(mocks)) fn.mockClear();
    audio.silenceAllAudio('left-chat');
    expect(mocks.ambientStop).toHaveBeenCalledTimes(1);
    expect(mocks.holdAmbientForSettings).not.toHaveBeenCalled();
    expect(mocks.releaseAmbientHold).toHaveBeenCalledTimes(1);
  });
});

describe('resumeAmbientAfterSettings', () => {
  beforeEach(() => {
    for (const fn of Object.values(mocks)) fn.mockClear();
    audio.openChatAudio();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.runAllTimers();
    vi.useRealTimers();
    removeWindow();
  });

  it('re-arms only the ambient bed, and only while still in the chat room', () => {
    installWindow('/chat');
    audio.resumeAmbientAfterSettings('indoor-rain');
    expect(mocks.ambientStart).toHaveBeenCalledWith('indoor-rain');
  });

  it('never re-arms ambient while background sound is OFF (default)', () => {
    installWindow('/chat', false);
    audio.resumeAmbientAfterSettings('indoor-rain');
    expect(mocks.releaseAmbientHold).toHaveBeenCalledTimes(1);
    expect(mocks.ambientStart).not.toHaveBeenCalled();
  });

  it('never re-arms ambient after the chat room has been left', () => {
    installWindow('/select');
    audio.resumeAmbientAfterSettings('indoor-rain');
    expect(mocks.ambientStart).not.toHaveBeenCalled();
  });

  it('never re-arms ambient while the speech gate is closed (left chat / sheet open)', () => {
    installWindow('/chat');
    audio.silenceAllAudio('left-chat');
    audio.resumeAmbientAfterSettings('indoor-rain');
    expect(mocks.ambientStart).not.toHaveBeenCalled();
  });

  // t-bgmrestore (D4): closing the sheet ends the hold even when the guards
  // refuse the restart — a stale hold would silence the scene for the session.
  it('releases the settings hold on close, before the route guard', () => {
    installWindow('/select');
    audio.resumeAmbientAfterSettings('indoor-rain');
    expect(mocks.releaseAmbientHold).toHaveBeenCalledTimes(1);
    expect(mocks.ambientStart).not.toHaveBeenCalled();

    for (const fn of Object.values(mocks)) fn.mockClear();
    installWindow('/chat');
    audio.resumeAmbientAfterSettings('indoor-rain');
    expect(mocks.releaseAmbientHold).toHaveBeenCalledTimes(1);
    expect(mocks.ambientStart).toHaveBeenCalledWith('indoor-rain');
  });

  it('recognises the chat room behind a GitHub Pages base path', () => {
    // Live builds serve /amoji-app/chat; a strict `=== '/chat'` silently never
    // re-armed the bed on the deployed app.
    installWindow('/amoji-app/chat');
    audio.resumeAmbientAfterSettings('indoor-rain');
    expect(mocks.ambientStart).toHaveBeenCalledWith('indoor-rain');
  });

  it('does not mistake a lookalike route for the chat room', () => {
    installWindow('/amoji-app/chatty');
    audio.resumeAmbientAfterSettings('indoor-rain');
    expect(mocks.ambientStart).not.toHaveBeenCalled();
  });
});
