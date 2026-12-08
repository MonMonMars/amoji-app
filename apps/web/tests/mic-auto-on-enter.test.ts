import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

describe('chat mic auto-on + external audio duck', () => {
  it('opens voice mode on chat enter when mic is not blocked', () => {
    const chat = read('components/ChatPanel.tsx');
    expect(chat).toContain('micAutoArmedRef');
    expect(chat).toContain('beginVoiceMode');
    expect(chat).toContain('cutCompanion: false');
    expect(chat).toContain('micPreflightGrantedThisSession');
    expect(chat).toMatch(/micDelay[\s\S]*?beginVoiceMode\(\{ cutCompanion: false \}\)/);
    expect(chat).toContain('const micDelay = 0');
    // Stale denied must not hard-block; only unsupported skips auto-open.
    expect(chat).toContain("rec?.mic === 'unsupported'");
    expect(chat).not.toContain("rec?.mic === 'denied'");
    // After a hard refresh, iPhone must not auto-open outside a this-session gesture.
    expect(chat).toContain('isAppleTouchDevice');
    expect(chat).toMatch(/if \(!preflight\)[\s\S]*isAppleTouchDevice\(\)/);
    // Must not wait for open cheer before arming the mic.
    expect(chat).not.toMatch(/micDelay[\s\S]*?OPEN_CHEER_MS/);
    expect(chat).toContain('micOpenedThisMountRef');
  });

  it('manual mic on re-acquires getUserMedia and leaves session clean on off', () => {
    const chat = read('components/ChatPanel.tsx');
    const micPre = read('lib/mic-preflight.ts');
    const listen = read('lib/listen.ts');
    const vad = read('lib/vad.ts');
    expect(chat).toContain('reacquireMicForVoiceMode');
    expect(chat).toContain('leaveVoiceChatAudioSession()');
    expect(chat).toContain('micSessionGenRef');
    expect(chat).toMatch(/endVoiceMode[\s\S]*?leaveVoiceChatAudioSession\(\)/);
    expect(chat).toMatch(/const mic = \(\) => \{[\s\S]*?reacquireMicForVoiceMode\(\)/);
    expect(chat).toMatch(/const mic = \(\) => \{[\s\S]*?primeAudioForChatEnter\(\)/);
    expect(micPre).toContain('export async function reacquireMicForVoiceMode');
    expect(micPre).toContain('getUserMedia');
    // The in-tap getUserMedia probe must start BEFORE the VAD-release await
    // (a denied-with-no-prompt regression when the await came first), and the
    // previous Silero stream must be stopped first so DeviceInUse cannot race.
    expect(micPre).toMatch(/releaseMicCaptureNow\(\);[\s\S]*?const first = probeMic\(\);[\s\S]*?await released;/);
    expect(micPre).toContain('waitForVadRelease');
    expect(listen).toMatch(/stop: \(\) => \{[\s\S]*?rec\?\.abort\(\)/);
    expect(vad).toContain('destroyActiveVad');
    expect(vad).toContain('await destroyActiveVad()');
    expect(vad).toContain('export function waitForVadRelease');
    expect(micPre).toContain('waitForVadRelease');
    expect(chat).toContain('await waitForVadRelease()');
    expect(chat).toContain('micAutoScopeRef');
    expect(chat).not.toMatch(/micDelay[\s\S]*?enterVoiceChatAudioSession\(\);[\s\S]*?pauseForeignPageMedia/);
  });

  it('gate Enter re-probes mic in the same gesture for default-open chat', () => {
    const gate = read('components/PreChatAudioGate.tsx');
    expect(gate).toContain('requestMic');
    expect(gate).toContain('setMicPreflightSession(true)');
    // Enter path must await requestMic (gesture-tied), not only read prior state.
    const enterIdx = gate.indexOf('const enter = useCallback');
    const enterBlock = gate.slice(enterIdx, enterIdx + 1200);
    expect(enterBlock).toContain('await requestMic()');
    expect(enterBlock).toContain('setMicPreflightSession(true)');
  });

  it('Start / ENTER STORY also re-probes mic in the same gesture', () => {
    expect(read('components/SelectionBoard.tsx')).toContain('beginMicPreflightFromGesture');
    expect(read('components/SetupFlow.tsx')).toContain('beginMicPreflightFromGesture');
    expect(read('components/StorySetupPanel.tsx')).toContain('beginMicPreflightFromGesture');
  });

  it('routes companion TTS through playback while mic keeps play-and-record', () => {
    const focus = read('lib/voice-chat-focus.ts');
    expect(focus).toContain('markMicCommsRoutingLatch');
    expect(focus).toContain('isAppleTouchDevice');
    expect(focus).toContain('companionPlaybackSession');
    expect(focus).toContain('pauseForeignPageMedia');
    expect(focus).toContain('bindVoiceChatFocusLifecycle');
    // The session type is written through ONE owner since `.385`: an iPhone
    // whose page declared `playback` gets `InvalidStateError` from
    // getUserMedia (w3c/audio-session#46), so no module may set the type
    // directly any more. Playback is still requested here; the guard defers it
    // while a capture is live.
    expect(focus).toContain('requestPlaybackAudioSession()');
    expect(focus).toContain('requestPlayAndRecordAudioSession()');
    expect(focus).not.toContain('audioSession.type =');
    expect(read('lib/audio-session.ts')).toContain("writeAudioSessionType('play-and-record')");
    expect(read('lib/voice.ts')).toContain('duckExternalAudioForCompanion');
    expect(read('lib/voice.ts')).toContain('primeDefaultSpeakerBeforeSynth');
  });
});
