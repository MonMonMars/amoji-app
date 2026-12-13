/**
 * J-114 — ONE speaker button in the room, the top-right one.
 *
 * Owner 2026-12-13: 「actually the speaker icon on the top right is already a
 * mute button, why add a extra one on the bottom right? I prefer use the one on
 * the top right is good enough」
 *
 * This replaces the J-103 `her-voice-toggle` test. That button (beside Send,
 * driving Settings → Voice replies through `setVoiceEnabled`) is deleted; the
 * top-right `MuteButton` (lib/master-mute) is the room's one mute control. It
 * is NOT a regression of J-103's need: master mute calls `stopSpeaking()` and
 * pauses every media element, so it is still a TRUE zero while the mic keeps
 * capturing. Her-voice-only on/off stays in Settings → Voice replies.
 *
 * Pinned here, so the duplicate cannot come back and the survivor cannot lose
 * its state or its reach:
 *   · ChatPanel renders no second speaker control;
 *   · MuteButton is the one control and owns master mute itself (it does not
 *     delegate its icon/logic to anything in ChatPanel);
 *   · every screen that shows the room's bottom bar also shows the top-right
 *     mute — no screen is left without a mute control.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const panel = read('components/ChatPanel.tsx');
const page = read('app/chat/page.tsx');
const mute = read('components/MuteButton.tsx');

describe('the room has exactly one mute control', () => {
  it('the duplicate bottom-right speaker button is gone (markup, state, handler)', () => {
    expect(panel).not.toContain('data-testid="her-voice-toggle"');
    expect(panel).not.toContain('herVoiceOff');
    expect(panel).not.toContain('toggleHerVoice');
    // And it did not leave a dead import behind.
    expect(panel).not.toMatch(/\bvoiceEnabled\b/);
    expect(panel).not.toMatch(/\bsetVoiceEnabled\b/);
  });

  it('the remaining control is the top-right one, on the chat room itself', () => {
    expect(page).toContain("import MuteButton from '../../components/MuteButton';");
    expect(page).toMatch(/\{bootReady && <MuteButton lang=\{prefs\.lang\} compact \/>\}/);
    // One mount in the room, and it sits in the chrome row that is not the bottom bar.
    expect(page.split('<MuteButton').length - 1).toBe(1);
  });

  it('the survivor owns master mute itself — icon and handler, no delegation', () => {
    expect(mute).toContain("import { isMasterMuted, setMasterMuted, subscribeMasterMute } from '../lib/master-mute'");
    expect(mute).toContain('data-testid="master-mute"');
    expect(mute).toContain('aria-pressed={ready ? mutedOn : undefined}');
    expect(mute).toContain('setMasterMuted(next)');
    // The icon is driven by the same state a tap writes.
    expect(mute).toMatch(/mutedOn \? '🔇' : '🔊'/);
    // It does not need ChatPanel to do anything.
    expect(mute).not.toContain('voiceEnabled');
  });

  it('master mute is a true zero for speech, not just a gain — J-103 need kept', () => {
    const master = read('lib/master-mute.ts');
    expect(master).toMatch(/export async function silenceAllOutputs\(\)[\s\S]{0,900}?stopSpeaking\(\)/);
    expect(master).toMatch(/export function setMasterMuted\(muted: boolean\)[\s\S]{0,600}?silenceAllOutputs\(\)/);
    // The speech-only switch still exists where it belongs.
    expect(read('components/SettingsSheet.tsx')).toMatch(/setVoiceEnabled\(next\)/);
  });

  it('no screen shows the room bottom bar without the top-right mute', () => {
    // Both hang off one flag: the top-right chrome row is `!chromeHidden`, and
    // ChatPanel renders NO bottom bar while the chrome is hidden (the star field
    // returns null, a mini-game replaces the whole panel, and the mini-game
    // chrome flag is set from exactly that state).
    expect(page).toContain("const chromeHidden = gameChromeHidden || starScene;");
    expect(page).toContain('{!chromeHidden && (');
    expect(panel).toContain('if (starSceneActive) return null;');
    expect(panel).toContain('setMiniGameChromeHidden(actionGame != null);');
    // The composer/bottom bar is outside the chrome gate, so the only way it can
    // be gone is the two early returns above.
    expect(page).toMatch(/absolute inset-x-0 bottom-0 z-10[\s\S]{0,300}\{bootReady && <ChatPanel/);
  });

  it('the two dead i18n keys left with the button', () => {
    const prefs = read('lib/prefs.ts');
    expect(prefs).not.toContain('herVoiceMute');
    expect(prefs).not.toContain('herVoiceOn');
  });
});
