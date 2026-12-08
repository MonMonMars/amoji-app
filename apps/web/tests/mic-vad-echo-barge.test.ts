import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Rewritten 2026-12-08 with the voice-session rewrite (Bible rule 16).
 *
 * WHAT THIS FILE USED TO PIN
 * --------------------------
 * r87 started a Silero VAD *beside* the recognizer and these tests guarded the
 * VAD's barge-in against speaker echo. That second `getUserMedia` is precisely
 * the chat-room half of the owner's "mic still not working on iPhone": two
 * capture clients over one audio session.
 *
 * WHAT IT PINS NOW
 * ----------------
 * The chat room runs ONE capture client (the recognizer, under a lease from
 * `lib/voice-session.ts`), so there is no VAD block to echo-guard. The echo
 * guards that protect her own voice on the recognizer path must survive: the
 * old failure was "greeting works, then every reply goes silent".
 */
const panel = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');
const session = readFileSync(join(__dirname, '../lib/voice-session.ts'), 'utf8');

describe('the chat room has exactly one capture client', () => {
  it('does not start a VAD (a second getUserMedia) beside the recognizer', () => {
    // startVad() opens its own stream. With a recognizer session live that is
    // the double capture that wedges a phone's audio session.
    expect(panel).not.toContain('void startVad({');
    expect(panel).not.toContain('vadGraceRef');
    expect(panel).not.toContain('vadStopRef');
    // And it says why, so the next agent does not "restore" it.
    expect(panel).toMatch(/NO SECOND CAPTURE CLIENT/);
  });

  it('opens recognition through the session lease, never a raw recognizer', () => {
    // The engine's named session (`startMicSession`) wraps `listenContinuous`
    // byte for byte; the capture lease is still the only way in.
    expect(panel).toContain('startMicSession(lang,');
    expect(panel).not.toMatch(/new webkitSpeechRecognition/);
    // The session is the only place a recognizer is constructed.
    expect(session).toContain('export function constructRecognizer');
    expect(session).toContain('assertLiveLease(lease, \'recognition\')');
  });

  it('keeps speaker-echo barge-in guarded on the recognizer path', () => {
    const listenStart = panel.indexOf('startMicSession(lang,');
    expect(listenStart).toBeGreaterThan(0);
    const listenBlock = panel.slice(listenStart, panel.indexOf('micStopRef.current = micHandle', listenStart));
    // While she talks, onSpeechStart waits for interim text (echo often has
    // no user words yet) and never cuts her on a bare speech signal.
    expect(listenBlock).toMatch(/onSpeechStart:[\s\S]*isSpeaking\(\)\s*\|\|\s*speechPending\(\)/);
    expect(listenBlock).toContain('isCompanionEcho');
    expect(listenBlock).toMatch(/onFinal:[\s\S]*isCompanionEcho[\s\S]*enqueueVoiceTurn/);
    // Real user words still cut her once interim text is not her own line.
    expect(listenBlock).toMatch(/onInterim:[\s\S]*isCompanionEcho[\s\S]*stopSpeakingForInterrupt\(\)/);
  });
});
