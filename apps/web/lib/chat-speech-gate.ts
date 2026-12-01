// Is the chat room allowed to start a spoken line right now?
//
// Leaf state on purpose — NO imports. `lib/voice.ts` (the single speak()
// choke point) and `lib/audio-silence.ts` (which imports voice, music, sfx and
// play-voice-clip) both read it, so putting the flag in audio-silence.ts would
// make voice.ts part of an import cycle.
//
// Owner report 2026-12-01: "the character keep talking when I enter the
// character selection page." Half of that bug is React lifecycle (ChatPanel
// unmount never cut the speech queue). The other half is module state: a slow
// reply promise, an idle-cadence timer or a queued job from the unmounted chat
// panel can still reach speak() a beat AFTER the route changed. A one-shot
// stop cannot prevent that, so leaving the room CLOSES this gate and the next
// speak()/sing() is dropped at the choke point.
//
// Default is open: the chat room is the app's normal state, and a test that
// never closes the gate must behave exactly as before.
//
// What re-opens it:
//   • ChatPanel mount (entering the chat room);
//   • Settings close / a deliberate Settings audition (SettingsSheet);
//   • nothing else — the select board's card greetings never go through
//     speak(), they use the audition path (playVoiceGreeting /
//     previewVoiceChoice) which this gate deliberately does not cover.

let open = true;

export function openChatSpeechGate(): void {
  open = true;
}

export function closeChatSpeechGate(): void {
  open = false;
}

export function chatSpeechGateOpen(): boolean {
  return open;
}
