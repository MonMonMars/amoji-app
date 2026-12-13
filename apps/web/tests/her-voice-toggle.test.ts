/**
 * J-114 — the chat room has exactly ONE audio-off control, and it is the
 * top-right speaker/Mute button.
 *
 * Owner 2026-12-13, verbatim:
 *   「the speaker icon on the top right is already a mute button, why add a
 *   extra one on the bottom right? I prefer use the one on the top right is
 *   good enough」
 *
 * What existed: two controls.
 *   • `components/MuteButton.tsx` in the chat header (top right) — the MASTER
 *     mute (`setMasterMuted`): TTS, SFX, poke, music, ambient, clips.
 *   • J-103's `her-voice-toggle` beside the composer (bottom right) — the
 *     persisted Settings → Voice replies switch (`setVoiceEnabled`), which
 *     only silences her spoken lines and leaves SFX/mic untouched.
 * They were genuinely different behaviours. The owner asked for the top-right
 * one only; it silences her voice too (silenceAllOutputs stops speech and
 * suspends the shared audio context), and the narrower voice switch still
 * lives in Settings → Voice replies. J-103's separate surface is what this
 * test retires — not the capability.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const panel = read('components/ChatPanel.tsx');
const page = read('app/chat/page.tsx');
const muteButton = read('components/MuteButton.tsx');
const masterMute = read('lib/master-mute.ts');
const settings = read('components/SettingsSheet.tsx');

describe('J-114 — one audio-off control in the chat room', () => {
  it('renders the master MuteButton exactly once, in the top bar', () => {
    expect(page.match(/<MuteButton\b/g) ?? []).toHaveLength(1);
    expect(page).toContain('<MuteButton lang={prefs.lang} compact />');
    // The one button is in the top-right chrome block: after the status plate
    // and before the settings gear.
    const top = page.indexOf('absolute inset-x-0 top-0');
    const mute = page.indexOf('<MuteButton');
    const gear = page.indexOf("data-dev=\"S1\"");
    expect(top).toBeGreaterThan(-1);
    expect(mute).toBeGreaterThan(top);
    expect(gear).toBeGreaterThan(mute);
  });

  it('does not render the bottom-right her-voice toggle any more', () => {
    expect(panel).not.toContain('her-voice-toggle');
    expect(panel).not.toContain('herVoiceOff');
    expect(panel).not.toContain('toggleHerVoice');
    expect(panel).not.toContain('setVoiceEnabled');
    // The composer's only trailing controls are send (and the mic lives above).
    expect(panel).not.toContain('data-voice-off');
  });

  it('the surviving button still actually mutes — it routes to setMasterMuted', () => {
    expect(muteButton).toContain('data-testid="master-mute"');
    expect(muteButton).toContain('setMasterMuted(next)');
    expect(muteButton).toContain("mutedOn ? t(lang, 'unmuteAll') : t(lang, 'muteAll')");
    // Master mute silences her spoken voice as well, which is why one surface
    // is enough: the silence pass stops speech, music, SFX and suspends audio.
    expect(masterMute).toContain('stopSpeaking()');
    expect(masterMute).toContain('suspendSharedAudioOutput()');
  });

  it('keeps the narrower voice-only switch where it always lived — Settings', () => {
    // J-103's capability is not deleted; it is the Settings → Voice replies
    // switch, and it is still wired to setVoiceEnabled.
    expect(settings).toContain('setVoiceEnabled(next)');
    expect(settings).toContain("voiceReplies");
  });
});
