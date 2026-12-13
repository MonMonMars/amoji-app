/**
 * J-103 — the room needs its OWN zero for her voice.
 *
 * Owner 2026-12-13: 「Seems the app overrides the iPhone volume control and it
 * cannot turn the volume down to zero.」
 *
 * Diagnosis (his answers: hardware buttons, and the HUD SNAPS BACK): the room
 * declares `play-and-record` for as long as anything captures (J-101's always-on
 * mic, the barge-in he asked for three times), and an active capture is a
 * call-like route on iOS — that route's volume has no zero, so the rocker
 * rebounds. Nothing in the app was secretly raising a gain.
 *
 * The fix therefore cannot be "make the hardware rocker behave": it has to give
 * him a control that really reaches zero while he keeps the mic. That control is
 * the SAME switch as Settings → Voice replies (`setVoiceEnabled`), not a second
 * volume model — it stops the audible line at once and refuses later ones, while
 * the mic, barge-in, captions and the sound effects are untouched (Mute All owns
 * those). Pinned here: the switch exists in the room, it is honest about its
 * state, and it can never be confused with the mic button.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const panel = read('components/ChatPanel.tsx');
const voice = read('lib/voice.ts');
const prefs = read('lib/prefs.ts');

describe('her-voice switch — a true zero that does not cost the mic', () => {
  it('the room renders the switch and wires it to the ONE voice switch', () => {
    expect(panel).toContain('data-testid="her-voice-toggle"');
    // One owner: Settings → Voice replies. No second volume model.
    expect(panel).toMatch(/const toggleHerVoice = \(\) => \{[\s\S]{0,220}?setVoiceEnabled\(!next\)/);
    expect(voice).toMatch(/export function setVoiceEnabled\(on: boolean\): void \{[\s\S]{0,220}?if \(!on\) stopSpeaking\(\)/);
  });

  it('it reports its state instead of being a silent button', () => {
    expect(panel).toContain('aria-pressed={herVoiceOff}');
    expect(panel).toContain("data-voice-off={herVoiceOff ? '1' : undefined}");
    expect(panel).toContain("herVoiceOff ? t(lang, 'herVoiceOn') : t(lang, 'herVoiceMute')");
    // The state is read from the persisted switch on mount, so a reload does not
    // lie about whether she is audible.
    expect(panel).toMatch(/useEffect\(\(\) => \{ setHerVoiceOff\(!voiceEnabled\(\)\); \}, \[\]\);/);
  });

  it('it is not the mic button and not Mute All', () => {
    const toggle = panel.slice(panel.indexOf('data-testid="her-voice-toggle"'));
    const block = toggle.slice(0, toggle.indexOf('</button>'));
    // The mic seam is untouched: no mic() call, no mic state writes.
    expect(block).not.toContain('mic()');
    expect(block).not.toContain('setMicState');
    expect(block).not.toContain('micDismissed');
    // Master mute stays its own surface.
    expect(block).not.toContain('setMasterMuted');
  });

  it('both strings exist in every language the room speaks', () => {
    for (const key of ['herVoiceMute', 'herVoiceOn'] as const) {
      const at = prefs.indexOf(`${key}: {`);
      expect(at, key).toBeGreaterThan(-1);
      const line = prefs.slice(at, prefs.indexOf('\n', at));
      for (const locale of ['en:', 'yue:', 'zh:', 'ja:']) {
        expect(line, `${key} ${locale}`).toContain(locale);
      }
    }
  });
});
