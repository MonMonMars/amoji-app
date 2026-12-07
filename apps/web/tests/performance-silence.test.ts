/**
 * Owner 2026-11-26: "please don't talk while singing or music time" and then
 * "stop the music or song if need to talk."
 *
 * Two rules, both enforced here:
 *   1. she never speaks OVER an audible bed — the gate sits in `speak()`, the
 *      single choke point for every audible line;
 *   2. when a line must be heard (a poke reaction, a real user turn), the show
 *      YIELDS — the bed is stopped first, so the words are never layered on
 *      her song. Only non-essential lines (fillers, idle chatter, replay taps)
 *      are dropped instead of interrupting the music.
 *
 * The intro that announces a show is spoken BEFORE the bed starts; a real user
 * turn ends the bed via stopSpeakingForInterrupt → endPerformanceMusic.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const VOICE = read('lib/voice.ts');
const PANEL = read('components/ChatPanel.tsx');

describe('speak() is silent while a performance bed is audible', () => {
  it('gates at the single choke point on isLibraryClipAudible()', () => {
    const body = VOICE.slice(
      VOICE.indexOf('export function speak('),
      VOICE.indexOf('function performSpeak('),
    );
    expect(body).toContain('isLibraryClipAudible()');
    // The gate must return before the line is queued.
    const gate = body.indexOf('isLibraryClipAudible()');
    expect(gate).toBeGreaterThan(-1);
    expect(body.indexOf('enqueueSpeechJob')).toBeGreaterThan(gate);
  });

  it('a line that must be heard makes room instead of being dropped', () => {
    const body = VOICE.slice(
      VOICE.indexOf('export function speak('),
      VOICE.indexOf('function performSpeak('),
    );
    const gate = body.indexOf('if (isLibraryClipAudible())');
    expect(gate).toBeGreaterThan(-1);
    const branch = body.slice(gate, gate + 500);
    // Non-essential line → silent; a line that must be heard → end the bed, then
    // speak. Two intents qualify: `resumable` (a real conversation turn) and
    // `mustBeHeard` (a direct user action — a poke reaction, which stays a hard
    // cut and is therefore never resumable). Regression: a poke went silent
    // whenever this gate kept the old `!opts?.resumable`-only test.
    expect(branch).toMatch(/if \(!opts\?\.resumable && !opts\?\.mustBeHeard\) \{[\s\S]{0,240}return;/);
    expect(branch).toContain('endPerformanceMusic()');
    expect(body.indexOf('endPerformanceMusic()')).toBeLessThan(body.indexOf('enqueueSpeechJob'));
  });

  it('stops typing over the show for a real user turn', () => {
    // stopSpeakingForInterrupt ends the bed; send() calls it before replying.
    expect(VOICE).toMatch(/export function stopSpeakingForInterrupt\(\)[\s\S]{0,200}endPerformanceMusic\(\)/);
    // Scope to send() and strip comments: an earlier version of this assertion
    // was satisfied by a comment that merely NAMED the call.
    const send = PANEL
      .slice(PANEL.indexOf('const send = async'), PANEL.indexOf('const endVoiceMode'))
      .replace(/\/\/[^\n]*/g, '');
    expect(send).toContain('stopSpeakingForInterrupt()');
  });
});

describe('a show announces itself before its bed starts', () => {
  it('beginShow retires the previous bed before the intro line', () => {
    const body = PANEL.slice(
      PANEL.indexOf('const beginShow = ('),
      PANEL.indexOf('const playMusicPick ='),
    );
    const retire = body.indexOf('endPerformanceMusic()');
    const intro = body.indexOf('sayLocal(intro');
    expect(retire).toBeGreaterThan(-1);
    expect(intro).toBeGreaterThan(retire);
  });

  it('the dance reply is spoken before the bed, not over it', () => {
    const dance = PANEL.slice(PANEL.indexOf("if (mv === 'dance' && !isListenOnlyPerformance())"));
    const head = dance.slice(0, 700);
    // The beginShow call must be complete (no trailing callback that speaks
    // after the bed is already playing). 2026-12-07 adds the explicit dance
    // motion argument; the call still closes with `);` before the reply.
    expect(head).toContain("beginShow('dance'");
    expect(head).toContain('detectMusicStyle(userText)');
    expect(head).toContain("'dance');");
    expect(head).not.toMatch(/detectMusicStyle\(userText\),\s*\(\)\s*=>/);
  });
});

describe('a poke during a show keeps the show and only adds the impact', () => {
  it('never stops the bed for a poke', () => {
    const burstStart = VOICE.indexOf('export function playPokeBurst');
    const burstEnd = VOICE.indexOf('export function playLaughBurst');
    expect(burstStart).toBeGreaterThan(-1);
    const burst = VOICE.slice(burstStart, burstEnd);
    // Owner 2026-11-29: a poke must not derail what she is doing. A bed is
    // music, not her talking, so the impact goes out over it; since
    // 2026-12-07 it takes priority over SPOKEN lines and resumes the reply.
    expect(burst).not.toContain('endPerformanceMusic');
    expect(burst).toContain('isLibraryClipAudible');
    expect(burst).toContain('playPokeSfxPriority');
  });

  it('only the idle path speaks, and it is a must-heard line', () => {
    const burst = VOICE.slice(
      VOICE.indexOf('export function playPokeBurst'),
      VOICE.indexOf('export function playLaughBurst'),
    );
    expect(burst).toMatch(/speak\(line, characterId, lang[^;]*mustBeHeard: true/);
    // The speech is below the busy return, so a talking companion never reaches it.
    const busyGate = burst.indexOf('lineActive ||');
    expect(busyGate).toBeGreaterThan(-1);
    expect(burst.indexOf('speak(line, characterId, lang')).toBeGreaterThan(busyGate);
  });
});
