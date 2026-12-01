/**
 * Wiring for owner report 2026-12-01 ("make all sound and voice stop at
 * character select page and setting page").
 *
 * lib/audio-silence.test.ts proves the routine stops every channel. This file
 * proves each SURFACE actually calls it, and that the select board never
 * speaks on arrival or on scroll (the old "many many hi and hello" report) —
 * a greeting there must stay tap-only.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, '..');

function source(rel: string): string {
  return readFileSync(path.join(webRoot, rel), 'utf8');
}

const chatPanel = source('components/ChatPanel.tsx');
const settingsSheet = source('components/SettingsSheet.tsx');
const selectionBoard = source('components/SelectionBoard.tsx');

function occurrences(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

function lastIndexOfBefore(haystack: string, needle: string, before: number): number {
  return haystack.lastIndexOf(needle, before);
}

describe('leaving the chat room (/chat → /select, /change, …)', () => {
  it('ChatPanel unmount cuts every audio channel, not just the mic', () => {
    expect(occurrences(chatPanel, "silenceAllAudio('left-chat')")).toBe(1);
    const open = chatPanel.indexOf('openChatAudio();');
    const cut = chatPanel.indexOf("silenceAllAudio('left-chat')");
    expect(open).toBeGreaterThan(-1);
    expect(cut).toBeGreaterThan(open);
    // Same effect: the cut lives in the cleanup right where the panel's own
    // mic/VAD teardown is, before the next effect's body.
    const between = chatPanel.slice(open, cut);
    expect(between).toContain('leaveVoiceChatAudioSession()');
    expect(chatPanel.slice(cut, cut + 600)).toContain('}, []);');
  });

  it('the select board mounts silent and cuts anything that was still playing', () => {
    const mount = selectionBoard.indexOf("silenceAllAudio('left-chat')");
    expect(mount).toBeGreaterThan(-1);
    const effectOpen = selectionBoard.lastIndexOf('useEffect(() => {', mount);
    const effectClose = selectionBoard.indexOf('}, []);', mount);
    expect(effectOpen).toBeGreaterThan(-1);
    expect(effectClose).toBeGreaterThan(mount);
    // Silent mount: no speech call in that effect.
    const body = selectionBoard.slice(effectOpen, effectClose);
    expect(body).not.toContain('speak(');
    expect(body).not.toContain('playVoiceGreeting');
  });

  it('leaving the select board re-opens speech for the rest of the app', () => {
    // Chat unmount closes the gate; without this cleanup every non-chat surface
    // that speaks (voice lab pages, the face embed) would stay silent for the
    // rest of the session. It only allows the NEXT line — nothing resumes.
    expect(occurrences(selectionBoard, 'openChatAudio()')).toBe(1);
    const cut = selectionBoard.indexOf("silenceAllAudio('left-chat')");
    const reopen = selectionBoard.indexOf('openChatAudio()', cut);
    expect(reopen).toBeGreaterThan(cut);
    expect(selectionBoard.slice(reopen, reopen + 120)).toContain('}, []);');
  });
});

describe('opening Settings while the chat room is underneath', () => {
  it('silences on open and re-arms ONLY the ambient bed on close', () => {
    expect(occurrences(settingsSheet, "silenceAllAudio('settings-open')")).toBe(1);
    const cut = settingsSheet.indexOf("silenceAllAudio('settings-open')");
    const close = settingsSheet.indexOf('openChatAudio();', cut);
    const ambient = settingsSheet.indexOf('resumeAmbientAfterSettings(', cut);
    expect(close).toBeGreaterThan(cut);
    expect(ambient).toBeGreaterThan(close);
    // Nothing mid-sentence resumes on close; only the continuous scene bed.
    expect(occurrences(settingsSheet, 'resumeAmbientAfterSettings(')).toBe(1);
    // The effect keys on `open` only, so picking a scene/voice inside the sheet
    // cannot re-run the cut and kill the preview the user just tapped.
    expect(settingsSheet.slice(ambient, ambient + 400)).toContain('}, [open]);');
    // Order matters: it must run before the closed-early-return render path.
    expect(settingsSheet.indexOf('if (!open) return null')).toBeGreaterThan(ambient);
  });

  it('the Help tap-a-line tutorial still speaks (deliberate tap re-opens speech)', () => {
    const gate = settingsSheet.indexOf('openChatAudio();', settingsSheet.indexOf("silenceAllAudio('settings-open')"));
    const speak = settingsSheet.indexOf('speak(line, prefs.character, lang);');
    expect(speak).toBeGreaterThan(-1);
    expect(settingsSheet.lastIndexOf('openChatAudio();', speak)).toBeGreaterThan(gate);
  });
});

describe('the select / change board never speaks on arrival or scroll', () => {
  it('greetings are tap-only (inside onConfirm, never onScroll)', () => {
    expect(selectionBoard).not.toContain('onScroll');
    const greet = 'playVoiceGreeting(';
    const count = occurrences(selectionBoard, greet);
    expect(count).toBe(2);
    let at = -1;
    for (let i = 0; i < count; i += 1) {
      at = selectionBoard.indexOf(greet, at + 1);
      const confirmAt = lastIndexOfBefore(selectionBoard, 'onConfirm={', at);
      const selectAt = lastIndexOfBefore(selectionBoard, 'onSelect={', at);
      // The nearest handler opened before this greet must be onConfirm, not
      // the row's onSelect (selection alone must stay silent).
      expect(confirmAt).toBeGreaterThan(selectAt);
      expect(confirmAt).toBeGreaterThan(-1);
    }
  });

  it('no effect on the board can speak', () => {
    const effects = selectionBoard.split('useEffect(').slice(1);
    for (const chunk of effects) {
      const body = chunk.slice(0, chunk.indexOf('}, ['));
      expect(body).not.toContain('speak(');
      expect(body).not.toContain('playVoiceGreeting');
      expect(body).not.toContain('sing(');
    }
  });
});
