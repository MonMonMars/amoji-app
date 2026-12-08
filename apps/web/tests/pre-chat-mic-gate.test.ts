/**
 * Owner 2026-12-05 (third report): "The mic still not working. Please show a
 * pop up of mic on to turn on all voice and mic before enter the chat room"
 *
 * This pins the door contract that used to be a single ambiguous button:
 *  - three named items (voice, microphone, location), each with a real button;
 *  - the mic asks the browser from inside the tap, and reports idle / asking /
 *    on / blocked / no device / busy honestly;
 *  - blocked shows plain Chrome + iPhone guidance; busy is NEVER "blocked";
 *  - entry is never disabled by a denied mic;
 *  - item 1 actually turns her voice on and clears a stored master mute.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { micUiFromProbe, speechUiFromProbe } from '../components/PreChatAudioGate';
import { LANGS, t } from '../lib/prefs';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');
const gate = () => read('components/PreChatAudioGate.tsx');

describe('pre-chat gate: voice + microphone at the door', () => {
  it('shows a visible, labelled mic control that asks the browser', () => {
    const src = gate();
    expect(src).toContain('data-testid="pre-chat-mic-section"');
    expect(src).toContain('data-testid="pre-chat-mic-allow"');
    expect(src).toContain("aria-pressed={mic === 'granted'}");
    expect(src).toContain("t(lang, 'gateMicAllowAria')");
    expect(src).toContain("t(lang, 'gateMicReaskAria')");
    expect(src).toContain('aria-describedby="pre-chat-mic-status"');
    // A native button is keyboard reachable; state is text, not colour only.
    expect(src).toContain('<button');
    expect(src).toContain('role="status"');
    expect(src).toContain('aria-live="polite"');
    // The label the owner reads says it turns the mic on.
    expect(t('en', 'gateMicAllow').toLowerCase()).toContain('turn on');
  });

  it('starts capture inside the tap, before any await', () => {
    const src = gate();
    const allow = src.slice(
      src.indexOf('const allowMic = useCallback'),
      src.indexOf('const turnOnVoice = useCallback'),
    );
    // PC / Android / desktop: the get-and-release probe. By construction it
    // runs inside reacquireMicForVoiceMode(), which has no await before its
    // getUserMedia, and the caller awaits its promise.
    const start = allow.indexOf('const probeTask = reacquireMicForVoiceMode();');
    const firstAwait = allow.indexOf('await probeTask');
    expect(start).toBeGreaterThan(-1);
    expect(firstAwait).toBeGreaterThan(start);
    // Apple: the recorder self-test IS the probe, and it now runs the engine's
    // capture-strategy ladder (`{ audio: true }` first). `await probeMicInput({`
    // must be the FIRST await in the handler — the ladder's first rung opens
    // the microphone in the tap's own task, which WebKit requires.
    const appleCapture = allow.indexOf('await probeMicInput({');
    expect(appleCapture).toBeGreaterThan(-1);
    // Assert on code, not comments: the comment above the call explains the rule.
    const code = allow.slice(0, appleCapture)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*/g, '');
    expect(code).not.toMatch(/\bawait\b/);
    expect(appleCapture).toBeLessThan(start);
  });

  it('shows blocked guidance for Chrome and iPhone only in the blocked state', () => {
    const src = gate();
    expect(src).toContain('data-testid="pre-chat-mic-help"');
    // Either getUserMedia or the recognizer can be blocked; both get the path.
    expect(src).toContain("{mic === 'blocked' || speechTest === 'blocked' ? (");
    expect(src).toContain("t(lang, 'gateMicFixChrome')");
    expect(src).toContain("t(lang, 'gateMicFixIphone')");
    expect(t('en', 'gateMicFixChrome').toLowerCase()).toContain('chrome');
    expect(t('en', 'gateMicFixIphone').toLowerCase()).toContain('iphone');
    // The everyday copy must not tell the owner his settings are the problem.
    expect(t('en', 'gateMicFixNote').toLowerCase()).toContain('nothing else needs changing');
  });

  it('runs a visible speech self-test from the same mic tap', () => {
    const src = gate();
    expect(src).toContain('probeSpeechInput');
    expect(src).toContain('data-testid="pre-chat-speech-result"');
    expect(src).toContain('data-state={speechTest}');
    // The self-test belongs to the explicit button tap; the sound check's
    // preOpenExtras must not start a recognizer over her own voice.
    expect(src).toContain('allowMic({ testSpeech: true })');
    expect(src).toContain('opts?.testSpeech');
    // A granted permission is not proof; the probe can still fail, and the
    // detail form keeps the recognizer's own reason separate from a block.
    expect(src).toMatch(/probe\.outcome === 'granted'[\s\S]*?probeSpeechInputDetail\(lang\)/);
  });

  it('states each self-test outcome in every language', () => {
    const states = [
      'gateSpeechIdle',
      'gateSpeechChecking',
      'gateSpeechOk',
      'gateSpeechBlocked',
      'gateSpeechUnsupported',
      'gateSpeechBusy',
      'gateSpeechNoDevice',
      'gateSpeechUnreachable',
      'gateSpeechError',
    ] as const;
    for (const key of states) {
      for (const { id } of LANGS) expect(t(id, key).trim(), `${key}.${id}`).not.toBe('');
      for (const lang of ['yue', 'zh', 'ja'] as const) {
        expect(t(lang, key), `${key}.${lang}`).not.toBe(t('en', key));
      }
    }
    expect(t('en', 'gateSpeechUnreachable').toLowerCase()).toContain('speech service');
    expect(t('en', 'gateSpeechUnsupported')).toContain('Safari');
  });

  it('never renders a busy device as blocked, and keeps one classifier', () => {
    expect(micUiFromProbe({ outcome: 'denied', issue: 'busy' })).toBe('busy');
    expect(micUiFromProbe({ outcome: 'denied', issue: 'no-device' })).toBe('no-device');
    expect(micUiFromProbe({ outcome: 'denied', issue: 'denied' })).toBe('blocked');
    expect(micUiFromProbe({ outcome: 'denied', issue: 'error' })).toBe('error');
    expect(micUiFromProbe({ outcome: 'granted', issue: null })).toBe('granted');
    expect(micUiFromProbe({ outcome: 'unsupported', issue: 'insecure' })).toBe('unsupported');
    // One classifier only: the gate consumes the probe's already-classified
    // `issue` through micUiFromProbe(), and does not touch DOMException itself.
    expect(gate()).toContain('reacquireMicForVoiceMode');
    expect(micUiFromProbe({ outcome: 'denied', issue: 'constraint' })).toBe('error');
    // The speech self-test keeps a service failure separate from a block.
    expect(speechUiFromProbe({ outcome: 'granted', issue: null })).toBe('ok');
    expect(speechUiFromProbe({ outcome: 'denied', issue: 'service-unreachable' })).toBe('unreachable');
    expect(speechUiFromProbe({ outcome: 'denied', issue: 'denied' })).toBe('blocked');
    expect(speechUiFromProbe({ outcome: 'denied', issue: 'busy' })).toBe('busy');
  });

  it('does not hard-block entry on a denied mic', () => {
    const src = gate();
    const enter = src.slice(
      src.indexOf('const enter = useCallback'),
      src.indexOf('const continueLabel'),
    );
    expect(enter).toContain('await requestMic()');
    // Failure still falls through to the record + navigation.
    expect(enter).toContain('passEntryGate');
    expect(enter).toContain('markChatAudioReady');
    expect(enter).toContain("micOutcomeFromUi(mic)");
    // The Enter button can never be disabled by the mic state.
    expect(src).not.toMatch(/pre-chat-enter-chat[\s\S]{0,120}disabled/);
    expect(src).not.toContain('disabled={!micOk}');
  });

  it('turns voice on and clears master mute from item 1', () => {
    const src = gate();
    expect(src).toContain('data-testid="pre-chat-voice-section"');
    expect(src).toContain('data-testid="pre-chat-voice-on"');
    expect(src).toContain('data-testid="pre-chat-voice-state"');
    expect(src).toContain('setMasterMuted(false)');
    expect(src).toContain('setVoiceEnabled(true)');
    expect(src).toContain('voiceEnabled()');
    expect(src).toContain('isMasterMuted()');
    // Tapping unmutes inside the gesture, not after an await.
    const turn = src.slice(
      src.indexOf('const turnOnVoice = useCallback'),
      src.indexOf('const allowLocation = useCallback'),
    );
    expect(turn).not.toMatch(/\bawait\b/);
  });

  it('keeps location as the third item', () => {
    const src = gate();
    expect(src).toContain('data-testid="pre-chat-location-section"');
    expect(src).toContain('data-testid="pre-chat-location-allow"');
  });

  it('has genuine copy for every new key in all four languages', () => {
    const keys = [
      'preChatChecklistTitle',
      'preChatChecklistNote',
      'gateVoiceTitle',
      'gateVoiceStateOn',
      'gateVoiceStateOff',
      'gateVoiceOn',
      'gateMicGateBody',
      'gateMicStateIdle',
      'gateMicStateAsking',
      'gateMicStateBusy',
      'gateMicStateNoDevice',
      'gateMicStateError',
      'gateMicFixTitle',
      'gateMicFixChrome',
      'gateMicFixIphone',
      'gateMicFixNote',
      'gateMicBusyHint',
      'gateMicNoDeviceHint',
      'gateMicErrorHint',
    ] as const;
    for (const key of keys) {
      for (const { id } of LANGS) expect(t(id, key).trim()).not.toBe('');
    }
    // Cantonese must read as Cantonese, not as copied English.
    expect(t('yue', 'gateMicStateBusy')).not.toBe(t('en', 'gateMicStateBusy'));
    expect(t('yue', 'gateMicFixChrome')).toMatch(/[\u3400-\u9fff]/);
    expect(t('yue', 'gateMicFixIphone')).toMatch(/[\u3400-\u9fff]/);
  });
});
