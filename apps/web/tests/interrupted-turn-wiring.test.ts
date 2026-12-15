/**
 * The resume half, wired — and pinned as SOURCE CONTRACTS.
 *
 * A pure suite cannot render `ChatPanel` (it needs the whole room, the model and
 * a WebGL canvas), so the wiring is proven the way this repo already proves
 * `chat-interrupt-wiring.test.ts`: the cut sites must call the record, and the
 * resume must act on it. Each assertion names the failure it prevents, because a
 * silent re-ordering here is exactly how "she resumes from the top" comes back.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('the interrupted turn is recorded wherever a cut happens', () => {
  const panel = read('components/ChatPanel.tsx');

  it('has ONE capture seam that snapshots the reply AND the bed before a cut', () => {
    const start = panel.indexOf('const preserveCutNow = () => {');
    expect(start).toBeGreaterThan(0);
    const fn = panel.slice(start, panel.indexOf('const send = async', start));
    // The reply: the existing hold is reused, its snapshot recorded, then dropped.
    expect(fn).toContain('pauseSpeechForOverlay()');
    expect(fn).toContain('interruptedSpeechSnapshot()');
    expect(fn).toContain('recordInterruptedAnswer(');
    expect(fn).toContain('dropSpeechHold()');
    // The song: a real offset, captured before `haltClip` destroys the element.
    expect(fn).toContain('snapshotPlayingBed()');
    expect(fn).toContain('recordInterruptedSong(');
    expect(fn).toContain('offsetSec: bed.offsetSec');
  });

  it('a typed send records the cut BEFORE it stops her', () => {
    const send = panel.slice(panel.indexOf('const send = async'), panel.indexOf('const beginVoiceMode = async'));
    const capture = send.indexOf('preserveCutNow()');
    const cut = send.indexOf('stopSpeakingForInterrupt()', capture);
    expect(capture).toBeGreaterThan(0);
    // Recording after the cut would capture a silent room: the position is gone.
    expect(cut).toBeGreaterThan(capture);
  });

  it('a barge-in with a new question keeps the answer it retires', () => {
    const apply = panel.slice(panel.indexOf('const applyInterruption ='), panel.indexOf('const resumeInterrupted ='));
    const switchRow = apply.slice(apply.indexOf('// interrupt-switch'));
    expect(switchRow.indexOf('preserveCutNow()')).toBeGreaterThanOrEqual(0);
    expect(switchRow.indexOf('preserveCutNow()')).toBeLessThan(switchRow.indexOf('dropSpeechHold()'));
  });

  it('an explicit stop word does NOT leave a resumable answer behind', () => {
    const apply = panel.slice(panel.indexOf('const applyInterruption ='), panel.indexOf('const resumeInterrupted ='));
    const stopRow = apply.slice(apply.indexOf("decision.action === 'stop'"), apply.indexOf("decision.action === 'queue'"));
    // A deliberate stop is a stop: only the song keeps its position.
    expect(stopRow).toContain('clearInterruptedTurn()');
    expect(stopRow).toContain('preserveCutNow()');
  });
});

describe('the resume acts on the record, not on a boolean', () => {
  const panel = read('components/ChatPanel.tsx');

  it('runs his words before any model work, and consumes the record once', () => {
    const send = panel.slice(panel.indexOf('const send = async'), panel.indexOf('const beginVoiceMode = async'));
    const resume = send.indexOf('resumeInterrupted(text)');
    expect(resume).toBeGreaterThan(0);
    // Before the wait phase / brain, so a resume costs no model turn.
    expect(resume).toBeLessThan(send.indexOf('startWaitingPhase('));
    expect(send).toContain('noteUnrelatedTurn()');
  });

  it('a song resumes the SAME clip at the rewound offset, never at 0', () => {
    const fn = panel.slice(panel.indexOf('const resumeInterrupted ='), panel.indexOf('const waitForModelReady ='));
    expect(fn).toContain('takeInterruptedTurn({ characterId, target })');
    expect(fn).toContain('resumeLibraryBedAt(point, turn.resumeSec)');
    // The raw cut offset is only a diagnostic; the resume uses the rewind.
    expect(fn).not.toContain('resumeLibraryBedAt(point, turn.offsetSec)');
  });

  it('an answer is spoken from the rewound sentence, with the heard fragment as context', () => {
    // The speak itself lives in one helper so the immediate backchannel resume
    // (no new bubble) and a later 「繼續」 (new bubble) cannot drift apart.
    const helper = panel.slice(panel.indexOf('const speakAnswerResume ='), panel.indexOf('const resumeInterrupted ='));
    expect(helper).toContain('answerRemainder(turn)');
    expect(helper).toContain('resumeContextFragment(turn)');
    expect(helper).toContain('speak(spoken, characterId, lang');
    // A later resume posts the bubble; the backchannel one does not duplicate it.
    expect(helper).toContain('if (addBubble)');
    const resume = panel.slice(panel.indexOf('const resumeInterrupted ='), panel.indexOf('const waitForModelReady ='));
    expect(resume).toContain('speakAnswerResume(turn, true)');
  });

  it('has NO continue chip — resume is spoken only (owner 2026-12-15)', () => {
    // J-152 product correction: continue fires when he says 「繼續」 / keep going
    // / resume the song to the LLM, not when he taps a button.
    expect(panel).not.toContain('data-testid="resume-chip"');
    expect(panel).not.toContain('resumeChipLabel(');
    expect(panel).not.toMatch(/setResumeChip/);
    // The spoken path is still the one that owns the cut: send → resumeInterrupted.
    expect(panel).toContain('resumeInterrupted(text)');
    expect(panel).toContain('resumeTargetOf(said)');
  });
});

describe('every cut site records, not only the policy table', () => {
  const panel = read('components/ChatPanel.tsx');

  it('the PC recognizer lane records before it cuts (start edge AND interim)', () => {
    // This lane has no `lib/mic-interruption.ts` row: it cuts her on the first
    // speech of a burst, so each of its two cut sites must snapshot first.
    const sites = panel.split('stopSpeakingForInterrupt();');
    const guarded = sites.filter((before) => before.includes('preserveCutNow();'));
    // send(), the stop-word row, interrupt-switch, onSpeechStart, onInterim,
    // and the iPhone recorder turn.
    expect(guarded.length).toBeGreaterThanOrEqual(6);
    const start = panel.slice(panel.indexOf('onSpeechStart: () => {'), panel.indexOf('onInterim: (partial)'));
    expect(start.indexOf('preserveCutNow()')).toBeGreaterThan(0);
    expect(start.indexOf('preserveCutNow()')).toBeLessThan(start.indexOf('stopSpeakingForInterrupt()'));
    const interim = panel.slice(panel.indexOf('onInterim: (partial)'), panel.indexOf('onFinal: (said)'));
    expect(interim.indexOf('preserveCutNow()')).toBeLessThan(interim.indexOf('stopSpeakingForInterrupt()'));
  });

  it('the iPhone recorder turn records before the iOS teardown', () => {
    const tap = panel.slice(panel.indexOf('const wasPlaying = isSpeaking()'), panel.indexOf('settleCaptureAfterPlayback({'));
    expect(tap).toContain('preserveCutNow()');
    expect(tap.indexOf('preserveCutNow()')).toBeLessThan(tap.indexOf('stopSpeakingForInterrupt()'));
  });

  it('a NEW song retires a stored SONG, and leaves a stored ANSWER alone', () => {
    // The whole show entry point, from its opening brace to the bed teardown
    // that follows the supersede check.
    const start = panel.indexOf('const beginShow = (');
    expect(start).toBeGreaterThan(0);
    const fn = panel.slice(start, panel.indexOf('endPerformanceMusic();', start));
    expect(fn).toContain("pending?.kind === 'song'");
    expect(fn).toContain('clearInterruptedTurn()');
    // The answer survives: talking, then resuming the music, is his scenario.
    expect(fn).not.toContain("pending?.kind === 'answer'");
  });
});

describe('the music seam can actually seek', () => {
  const music = read('lib/music.ts');

  it('both playback paths accept a start offset', () => {
    expect(music).toContain('startAtSec = 0');
    // HTMLAudio: seek on metadata, because currentTime is not settable before it.
    expect(music).toContain("audio.addEventListener('loadedmetadata', seek)");
    // BufferSource: skip into the buffer instead of starting at 0.
    expect(music).toContain('src.start(0, from)');
  });

  it('snapshots the live bed (id + offset) and resumes it by id', () => {
    expect(music).toContain('export function snapshotPlayingBed()');
    expect(music).toContain('export function resumeLibraryBedAt(');
    expect(music).toContain('offsetSec');
  });
});

describe('the speech hold exposes the cut reply', () => {
  const voice = read('lib/voice.ts');

  it('records which sentence was cut, and whether it was mid-clause', () => {
    const hold = voice.slice(voice.indexOf('export function pauseSpeechForOverlay'), voice.indexOf('export function resumeSpeechAfterOverlay'));
    expect(hold).toContain('cutMidClause: activeStarted');
    expect(hold).toContain('cutIndex:');
    expect(hold).toContain('text: active.replyText');
  });

  it('exposes it read-only to the room, and a named way to drop it', () => {
    expect(voice).toContain('export function interruptedSpeechSnapshot()');
    expect(voice).toContain('export function dropSpeechHold()');
  });
});
