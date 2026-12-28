/**
 * J-228 — "no reply at all / stays still / cannot detect my voice after around
 * few reply / reply very slow" (owner Pixel, 2026-12-28, verbatim).
 *
 * THE TWO STALLS THIS FILE PINS
 * -----------------------------
 * 1. DEAF MIC AFTER A FEW REPLIES. During her TTS the mic hears speaker bleed
 *    (~0.05 RMS). That is below `echoThreshold`, so `voiced` is false — and the
 *    old `vadStep` treated every such frame as a quiet room frame and ratcheted
 *    `state.floor` up to VAD_FLOOR_MAX (0.09). The speech bar became ~0.198 RMS,
 *    above normal speech (0.02–0.08), so the armed mic could no longer detect
 *    him. `freezeFloor` (speaking || echo guard) keeps the floor on the room,
 *    not on her own output.
 * 2. SILENT/STALLED TURNS. A leftover unanswered user row used to make the
 *    idempotency guard drop the next identical ask forever; an empty cleaned
 *    reply set `answered = true` so the finally block retired the placeholder
 *    without speaking any failure line; a stale turn was kept alive while her
 *    TTS was audible, leaking its watchdog + free-lane requests; and a tapped
 *    close timeline carried its first `tapAt` across every later hands-free
 *    turn. Each is now an explicit per-turn reset.
 *
 * Latency: `streamDraft` state (only used for scroll-follow) is coalesced to
 * ~8 renders/s instead of every token re-rendering the whole panel, and the
 * echo guard restarts from the REAL audio start (`companionAudioSeq`) instead
 * of expiring during the TTS fetch gap.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createVad,
  vadStep,
  vadThreshold,
  VAD_END_MS,
  VAD_FLOOR_MIN,
  VAD_FLOOR_RATIO,
} from '../lib/voice-activity';
import { createAlwaysOnCapture } from '../lib/mic-always-on';
import {
  accountClose,
  createCloseTimeline,
  markCloseClosed,
  markCloseSpeech,
  markCloseTap,
} from '../lib/mic-close';
import { appendUserTurn, hasPendingUserTurn, type ChatTurn } from '../lib/chat-turn-log';
import type { GainedRecordTap } from '../lib/mic-capture-gain';

const PANEL = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');
const ALWAYS_ON = readFileSync(join(__dirname, '../lib/mic-always-on.ts'), 'utf8');
const SPEECH = readFileSync(join(__dirname, '../lib/speech.ts'), 'utf8');

function fakeRecordTap(): GainedRecordTap {
  const chunks: Float32Array[] = [new Float32Array(128).fill(0.2)];
  return {
    stream: { getTracks: () => [], getAudioTracks: () => [] } as unknown as MediaStream,
    backend: () => 'script',
    phase: () => 'live',
    gain: () => 1,
    setGainFromPeak: () => 1,
    clearPcm: () => { chunks.length = 0; chunks.push(new Float32Array(128).fill(0.2)); },
    pcmFrames: () => chunks.reduce((n, c) => n + c.length, 0),
    peekWav: () => ({
      blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/wav' }),
      peak: 0.4, rms: 0.1, frames: 128, sampleRate: 48_000, gain: 1,
    }),
    takeWav: () => ({
      blob: new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/wav' }),
      peak: 0.4, rms: 0.1, frames: 128, sampleRate: 48_000, gain: 1,
    }),
    disconnect: () => {},
  };
}

function harness(opts: { speaking: () => boolean; audioSeq?: () => number }) {
  const ticks: Array<() => void> = [];
  let level = 0.0005;
  let now = 0;
  const track = { label: 'iPhone咪高風', readyState: 'live', stop: vi.fn() };
  const getUserMedia = vi.fn(async () => ({
    getTracks: () => [track],
    getAudioTracks: () => [track],
  }));
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  const segments: Array<{ cause: string }> = [];
  const starts: number[] = [];
  const barges: number[] = [];
  const engine = createAlwaysOnCapture({
    getStream: async () => getUserMedia() as unknown as MediaStream,
    readLevel: () => level,
    createRecordTap: async () => fakeRecordTap(),
    isCompanionSpeaking: opts.speaking,
    companionAudioSeq: opts.audioSeq,
    onBargeIn: () => barges.push(now),
    onSpeechStart: () => starts.push(now),
    onSegment: (s) => segments.push({ cause: s.cause }),
    now: () => now,
    setIntervalFn: (fn) => { ticks.push(fn); return ticks.length; },
    clearIntervalFn: () => { ticks.length = 0; },
    frameMs: 100,
  });
  const run = (frames: number) => {
    for (let i = 0; i < frames; i += 1) {
      now += 100;
      for (const tick of [...ticks]) tick();
    }
  };
  return {
    engine, starts, barges, segments, run,
    setLevel: (n: number) => { level = n; },
  };
}

const SEED = VAD_FLOOR_MIN / VAD_FLOOR_RATIO;

afterEach(() => { vi.unstubAllGlobals(); });

describe('J-228 (1) her echo must never deafen the mic floor', () => {
  it('pure vadStep: quiet frames learn the floor, frozen frames do not', () => {
    let s = createVad();
    // 0.005 is under the initial 0.006 bar: a quiet standing tone, no segment.
    for (let i = 0; i < 100; i += 1) s = vadStep(s, i * 100, 0.005).state;
    expect(s.floor).toBeGreaterThan(0.004);
    expect(s.inSpeech).toBe(false);

    // Frozen: 500 frames of level 0.008 (still under threshold) cannot move
    // the floor at all. Without freezeFloor these would ease it up to 0.008.
    const before = { ...s };
    const beforeThreshold = vadThreshold(before.floor);
    for (let i = 0; i < 500; i += 1) {
      s = vadStep(s, 10_000 + i * 100, 0.008, beforeThreshold, { freezeFloor: true }).state;
    }
    expect(s.floor).toBe(before.floor);
    expect(s.inSpeech).toBe(false);
  });

  it('after 10 replies of speaker bleed, a new spoken turn is still detected every time', async () => {
    // Her echo is in the mic, and the SAME level (0.05) is what his thinner
    // voice exposes on the quiet floor. Before J-228 the floor climbed toward
    // 0.05–0.09 and the 0.04 RMS user voice stopped clearing the bar after a
    // few replies.
    let speaking = false;
    const h = harness({ speaking: () => speaking });
    await h.engine.start();

    for (let turn = 1; turn <= 10; turn += 1) {
      speaking = true;
      h.setLevel(0.05); // her TTS speaker bleed
      h.run(20); // 2 s reply
      expect(h.starts, `turn ${turn}: echo opened a segment`).toHaveLength(turn - 1);

      speaking = false;
      h.setLevel(0.0005);
      h.run(12); // quiet room (closes any segment + settles guard)

      // A normal conversational voice (0.04 RMS = ~-28 dBFS).
      h.setLevel(0.04);
      h.run(4);
      expect(h.starts, `turn ${turn}: mic went deaf`).toHaveLength(turn);
      expect(h.barges, `turn ${turn}: echo self-barged`).toHaveLength(0);

      h.setLevel(0.0005);
      h.run(Math.ceil(VAD_END_MS / 100) + 2);
      h.setLevel(0.04);
    }
  });

  it('the floor stays at the room seed across 20 replies (never ratchets to VAD_FLOOR_MAX)', async () => {
    let speaking = false;
    const h = harness({ speaking: () => speaking });
    await h.engine.start();
    for (let turn = 1; turn <= 20; turn += 1) {
      speaking = true;
      h.setLevel(0.05);
      h.run(15);
      speaking = false;
      h.setLevel(0.0005);
      h.run(8);
    }
    // We cannot read the engine's private VAD state; the next utterance at
    // 0.015 RMS (quieter than a normal voice, JUST above the room bar 0.006)
    // proves the floor never rose past ~0.007.
    h.setLevel(0.015);
    h.run(4);
    expect(h.starts).toHaveLength(1);
  });

  it('restarts the echo guard at the REAL audio start, not at text commit', async () => {
    // TTS text commits 800 ms before audio arrives (fetch delay). The guard
    // from commit used to expire; when the first real audio frames arrived they
    // cleared the unmeasured bar and self-barged. `companionAudioSeq` restarts
    // the guard on the actual start.
    let speaking = false;
    let seq = 0;
    const h = harness({ speaking: () => speaking, audioSeq: () => seq });
    await h.engine.start();

    speaking = true; // text committed, TTS still fetching
    h.setLevel(0.0005);
    h.run(8); // 800 ms of silence: old guard long expired

    seq += 1; // audio genuinely plays now
    h.setLevel(0.05);
    h.run(3); // first 300 ms: guard beat, measured not judged
    expect(h.starts).toHaveLength(0);
    expect(h.barges).toHaveLength(0);
    h.run(12); // her echo measured; still no self-barge
    expect(h.starts).toHaveLength(0);
    expect(h.barges).toHaveLength(0);

    h.setLevel(0.4); // he really speaks over her
    h.run(5);
    expect(h.barges).toHaveLength(1);
  });
});

describe('J-228 (2) 20 consecutive turns reset state and never swallow the next ask', () => {
  it('appendUserTurn(force) accepts the same ask after a previous turn ended unanswered, 20x', () => {
    let log: ChatTurn[] = [];
    for (let turn = 1; turn <= 20; turn += 1) {
      // Previous turn timed out / failed: user row with only a provisional '…'
      if (turn > 1) log = [...log, { role: 'assistant', content: '…' }];
      const next = appendUserTurn(log, 'hello again', { force: true, now: 1000 + turn });
      expect(next.length, `turn ${turn}`).toBe(log.length + 1);
      log = next;
      // While this turn is in flight, a duplicate final without force is dropped.
      expect(appendUserTurn(log, 'hello again', { now: 1000 + turn }).length).toBe(log.length);
    }
    expect(log.filter((m) => m.role === 'user')).toHaveLength(20);
    // Still unanswered tail → guard true, force path is what makes it safe.
    expect(hasPendingUserTurn(log, 'hello again')).toBe(true);
  });

  it('ChatPanel send() only drops an IN-FLIGHT duplicate and forces a fresh idle turn', () => {
    const send = PANEL.slice(PANEL.indexOf('const send = async'), PANEL.indexOf('const endVoiceMode'));
    expect(send).toContain('if (busyRef.current && hasPendingUserTurn(historyRef.current, text)) return;');
    expect(send).toContain('const openingFreshTurn = !busyRef.current;');
    expect(send).toMatch(/appendUserTurn\(historyRef\.current, text, \{[\s\S]{0,120}?force: openingFreshTurn/);
    // Every busy turn is superseded, even while her TTS is audible: no stale
    // lane/watchdog/duplicate free-request can outlive the new intent.
    expect(send).toMatch(/if \(busyRef\.current\) \{[\s\S]{0,400}?supersedeStaleTurn\(\);/);
    expect(send).not.toContain('busyRef.current && !companionTalking');
  });

  it('empty cleaned replies fall through to the honest failure line, never silent', () => {
    const send = PANEL.slice(PANEL.indexOf('const send = async'), PANEL.indexOf('const endVoiceMode'));
    // In both lanes an empty reply still leaves `answered` false and the
    // placeholder row in place, so finally's speakFailureLine replaces it.
    const browser = send.slice(send.indexOf('const browserLane ='), send.indexOf('const commitServer ='));
    const serverStart = send.indexOf('const commitServer =');
    const server = send.slice(serverStart, send.indexOf('try {', serverStart));
    for (const lane of [browser, server]) {
      const empty = lane.slice(lane.indexOf('if (!cleanedReply.trim())') >= 0
        ? lane.indexOf('if (!cleanedReply.trim())')
        : lane.indexOf('if (!reply.trim())'));
      const branch = empty.slice(0, empty.indexOf('return;') + 8);
      expect(branch).not.toContain('answered = true');
    }
    expect(send).toContain('speakFailureLine(replyTimeoutLine(lang));');
  });

  it('one close timeline per utterance: a later hands-free turn has no stale tap/lead', () => {
    const tl = createCloseTimeline();
    markCloseTap(tl, 1_000);
    markCloseSpeech(tl, 1_500);
    markCloseClosed(tl, 2_000);
    expect(accountClose(tl).leadMs).toBe(500);

    // Next turn is hands-free, minutes later. Old tapAt must be gone.
    markCloseSpeech(tl, 61_500);
    expect(tl.tapAt).toBeNull();
    expect(accountClose(tl).leadMs).toBeNull();

    // A fresh tap on a later turn still measures its own lead.
    const next = createCloseTimeline();
    markCloseTap(next, 70_000);
    markCloseSpeech(next, 70_400);
    expect(accountClose(next).leadMs).toBe(400);
  });
});

describe('J-228 (3) latency / jank wiring', () => {
  it('streamDraft repaint is coalesced instead of re-rendering every token', () => {
    const send = PANEL.slice(PANEL.indexOf('const send = async'), PANEL.indexOf('const endVoiceMode'));
    expect(send).toContain('streamPaintAtRef');
    expect(send).toMatch(/paintNow - streamPaintAtRef\.current < \d+/);
    // Set/clear of state stays in the same place (tests slice to it).
    expect(send).toContain('setStreamDraft(clean');
  });

  it('the always-on capture and panel use the single explicit floor/guard seam', () => {
    expect(ALWAYS_ON).toContain('freezeFloor: speaking || inGuard');
    expect(ALWAYS_ON).toContain('companionAudioSeq');
    expect(PANEL).toContain('companionAudioSeq: () => speechAudioStartSeq()');
    expect(SPEECH).toContain('export function speechAudioStartSeq');
    expect(PANEL).toContain('speechAudioStartSeq');
    // Guard restart is by real audio start, not a bare rising edge.
    expect(ALWAYS_ON).toMatch(/audioSeq !== lastCompanionAudioSeq[\s\S]{0,220}?echoGuardUntil = now \+ guardMs/);
  });

  it('threshold derivation keeps her echo above the floor (no false self-barge)', () => {
    expect(vadThreshold(SEED)).toBe(VAD_FLOOR_MIN);
  });
});
