/**
 * Owner 2026-12-07, three defects on the start-up / pre-chat audio gate:
 *
 *   1. "I can hear the sound, and want to press the 'I can hear' button, but
 *      both hear buttons not working, just grey and not allow to press."
 *   2. "the top of the page got trimmed and only see the half of the language
 *      buttons and cannot see the top title."
 *   3. "the bottom button, Enter the room to chat, sound like very dirty talk,
 *      please simply use ENTER or NEXT or OK, button."
 *
 * These tests pin the fixes: the answers no longer wait on the probe chain or
 * the microphone, the page top cannot be flex-clipped, and the final button
 * says OK in all four languages without changing any other gate string.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hearAnswersEnabled } from '../components/PreChatAudioGate';
import { LANGS, t } from '../lib/prefs';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');
const gate = () => read('components/PreChatAudioGate.tsx');

describe('defect 1 — hear answers cannot be dead while the mic is blocked or the probe stalls', () => {
  it('is armed by the sample tap, not by the probe result', () => {
    // He hears the line while the TTS fallback chain is still unwinding.
    expect(
      hearAnswersEnabled({
        started: true,
        playing: true,
        soundTested: false,
        mic: 'blocked',
      }),
    ).toBe(true);
    // A mic permission failure is a separate concern and must never disable it.
    for (const mic of ['blocked', 'no-device', 'busy', 'error', 'asking'] as const) {
      expect(
        hearAnswersEnabled({ started: true, playing: true, soundTested: false, mic }),
        `mic=${mic}`,
      ).toBe(true);
    }
    // Once the probe completes the pair stays enabled.
    expect(
      hearAnswersEnabled({ started: true, playing: false, soundTested: true, mic: 'granted' }),
    ).toBe(true);
    // Before any sample there is nothing to answer yet.
    expect(
      hearAnswersEnabled({ started: false, playing: false, soundTested: false, mic: 'blocked' }),
    ).toBe(false);
  });

  it('arms inside the tap, before any await, and both buttons use that policy', () => {
    const src = gate();
    expect(src).toContain('const hearReady = hearAnswersEnabled(');
    const play = src.slice(
      src.indexOf('const playSample = useCallback'),
      src.indexOf('const stopSample = useCallback'),
    );
    const armed = play.indexOf('setHearArmed(true)');
    const awaited = play.indexOf('await testVoiceChain(');
    expect(armed).toBeGreaterThan(-1);
    expect(awaited).toBeGreaterThan(armed);

    // The hear block never reads the microphone or the probe result directly.
    const hear = src.slice(
      src.indexOf('data-testid="pre-chat-hear-ask"'),
      src.indexOf('Reserved feedback slot'),
    );
    expect(hear).toContain('disabled={!hearReady}');
    expect(hear).not.toMatch(/\bmic\b/);
    expect(hear).not.toContain('soundTested');
  });

  it('a confirmed "I can hear it" also clears the false sound-failed hint', () => {
    expect(gate()).toMatch(/const speakerOk =\s*\(soundTested \|\| heard === 'yes'\)/);
  });
});

describe('defect 2 — the gate top is never clipped on a short viewport', () => {
  it('safe-centers instead of plain flex-centering a tall child', () => {
    const src = gate();
    // dvh tracks the real toolbar-visible viewport; vh/100vh does not.
    expect(src).toContain('min-h-dvh');
    expect(src).not.toContain('min-h-screen');
    // `items-center` overflows above the scroll origin; `-safe` falls back to
    // flex-start exactly when the content is taller than the viewport.
    expect(src).toContain('items-center-safe');
    expect(src).not.toMatch(/fx-page flex min-h-dvh items-center justify-center/);
  });

  it('reserves room at the top for the notch and the back control', () => {
    const src = gate();
    expect(src).toContain('env(safe-area-inset-top');
    const back = src.slice(
      src.indexOf('data-testid="pre-chat-audio-back"'),
      src.indexOf('pre-chat-audio-back') + 400,
    );
    expect(back).toContain('safe-area-inset-top');
  });

  it('keeps the title and language row in that order inside the page', () => {
    const src = gate();
    const main = src.indexOf('data-testid="pre-chat-audio-gate"');
    const title = src.indexOf("t(lang, 'preChatGateTitle')");
    const langs = src.indexOf('data-testid="pre-chat-lang-chips"');
    expect(title).toBeGreaterThan(main);
    expect(langs).toBeGreaterThan(title);
  });
});

describe('defect 3 — the final gate button says OK in every language', () => {
  it('is exactly OK in en / yue / zh / ja', () => {
    for (const { id } of LANGS) {
      expect(t(id, 'preChatEnterChat'), id).toBe('OK');
    }
  });

  it('changed no other gate string (neighbouring copy untouched)', () => {
    expect(t('en', 'preChatGateTitle')).toBe('Turn on voice and microphone');
    expect(t('en', 'preChatGateLead')).toContain('Before you go into the chat room');
    expect(t('en', 'gateAudioTest')).toBe('Test my sound');
    expect(t('en', 'gateAudioYes')).toBe('Yes, I heard her');
    expect(t('en', 'gateAudioNo')).toBe('No, I heard nothing');
    expect(t('en', 'next')).toBe('Next');
    // The answer labels stay answers, not the new OK label.
    for (const { id } of LANGS) {
      expect(t(id, 'gateAudioYes'), id).not.toBe('OK');
      expect(t(id, 'gateAudioNo'), id).not.toBe('OK');
    }
  });
});
