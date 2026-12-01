/**
 * The gate itself, against the REAL lib/voice.ts (no mocks): the point of
 * lib/chat-speech-gate.ts is that a line requested AFTER the room was left is
 * dropped at the single choke point every chat line goes through, so a reply
 * that resolves late (or an idle timer firing on the select board) cannot put
 * a queued utterance behind the silence — the exact regression class the owner
 * keeps hitting.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.useRealTimers();
  vi.resetModules();
});

// lib/voice.ts pulls in every TTS engine, so a cold dynamic import can take a
// few seconds on a loaded CI box; the default 5 s flaked exactly there.
describe('chat speech gate', { timeout: 30_000 }, () => {
  it('drops speak() and sing() while closed, and allows them once re-opened', async () => {
    // Import the engines BEFORE freezing timers: a top-level prime that settles
    // on setTimeout would otherwise stall the import itself.
    const gate = await import('../lib/chat-speech-gate');
    const voice = await import('../lib/voice');
    vi.useFakeTimers();

    // Leaving the room closes the gate.
    gate.closeChatSpeechGate();
    voice.stopSpeaking();
    expect(voice.speechPending()).toBe(false);

    // A late reply / idle line arriving on the select board: dropped, silently.
    voice.speak('Hello there, I was still talking', 'aiko', 'en');
    expect(voice.speechPending()).toBe(false);
    voice.sing('la la la', 'aiko', 'en');
    expect(voice.speechPending()).toBe(false);

    // Back in the chat room: real lines enqueue again.
    gate.openChatSpeechGate();
    voice.speak('Hello again', 'aiko', 'en');
    expect(voice.speechPending()).toBe(true);

    voice.stopSpeaking();
    expect(voice.speechPending()).toBe(false);
  });

  it('defaults open so the first chat entry is unaffected', async () => {
    const gate = await import('../lib/chat-speech-gate');
    expect(gate.chatSpeechGateOpen()).toBe(true);
  });

  it('re-closing after a re-open cuts a pending line', async () => {
    const gate = await import('../lib/chat-speech-gate');
    const voice = await import('../lib/voice');
    vi.useFakeTimers();
    gate.openChatSpeechGate();
    voice.speak('one more thing', 'aiko', 'en');
    expect(voice.speechPending()).toBe(true);
    gate.closeChatSpeechGate();
    voice.stopSpeaking();
    expect(voice.speechPending()).toBe(false);
  });
});
