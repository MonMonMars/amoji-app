/**
 * ONE AUDIO PROBLEM, ONE MESSAGE (owner, 2026-12-09; speaker gate folded in
 * J-093, owner 2026-12-11: 「few voice not turned on pop up … but actually the
 * voice working fine」).
 *
 * Surfaces that could show at once — the room's `mic-issue` notice, the iPhone
 * `speaker-gated` notice and `RequireChatAudio`'s `chat-sound-off` banner — all
 * take ONE slot with fixed precedence:
 *
 *     mic  >  speaker  >  sound
 *
 * The mic notice wins (most specific, names the path back); the speaker gate is
 * a real one-tap fix but yields to it; the sound banner is the least specific
 * note. These tests pin the precedence, both call sites and the render
 * predicates, so no surface can bypass the store (M-5).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  audioAttentionAllows,
  audioAttentionHides,
  audioAttentionOwner,
  claimAudioAttention,
  releaseAudioAttention,
  subscribeAudioAttention,
  __resetAudioAttentionForTests,
  type AudioAttentionClaim,
  type AudioAttentionOwner,
} from '../lib/audio-attention';

const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8');

/** What a claim is rendered as, so a winner can be asserted by testid. */
const TESTID: Record<AudioAttentionClaim, string> = {
  mic: 'mic-issue',
  replay: 'replay-hint',
  speaker: 'speaker-gated',
  sound: 'chat-sound-off',
};

const ALL: readonly AudioAttentionClaim[] = ['mic', 'replay', 'speaker', 'sound'];

/** The notices that would render for `wanted` under the real precedence. */
function visibleTestIds(
  wanted: readonly AudioAttentionClaim[],
  owner: AudioAttentionOwner,
): string[] {
  return wanted.filter((claim) => audioAttentionAllows(claim, owner)).map((claim) => TESTID[claim]);
}

describe('the audio-attention slot', () => {
  beforeEach(() => __resetAudioAttentionForTests());
  afterEach(() => __resetAudioAttentionForTests());

  it('is empty until something claims it', () => {
    expect(audioAttentionOwner()).toBe('none');
    expect(audioAttentionHides('sound')).toBe(false);
    expect(audioAttentionAllows('speaker')).toBe(true);
  });

  it('the mic notice outranks the sound banner, whichever claims first', () => {
    claimAudioAttention('sound');
    expect(audioAttentionOwner()).toBe('sound');
    claimAudioAttention('mic');
    expect(audioAttentionOwner()).toBe('mic');
    expect(audioAttentionHides('sound')).toBe(true);
    // The mic notice can never be hidden by the lower-ranked claim.
    expect(audioAttentionHides('mic')).toBe(false);
  });

  it('the speaker gate ranks between the mic notice and the sound banner', () => {
    claimAudioAttention('sound');
    claimAudioAttention('speaker');
    expect(audioAttentionOwner()).toBe('speaker');
    // The speaker gate is a real one-tap fix, so it wins over the note...
    expect(audioAttentionHides('sound')).toBe(true);
    expect(audioAttentionHides('speaker')).toBe(false);
    // ...but a failed capture is more specific and outranks it.
    claimAudioAttention('mic');
    expect(audioAttentionOwner()).toBe('mic');
    expect(audioAttentionHides('speaker')).toBe(true);
    releaseAudioAttention('mic');
    expect(audioAttentionOwner()).toBe('speaker');
    expect(audioAttentionHides('speaker')).toBe(false);
    expect(audioAttentionHides('sound')).toBe(true);
  });

  it('precedence is total and stable for every pair, in both claim orders', () => {
    const rank: Record<AudioAttentionClaim, number> = { sound: 1, speaker: 2, replay: 3, mic: 4 };
    for (const a of ALL) {
      for (const b of ALL) {
        if (a === b) continue;
        const expected = rank[a] > rank[b] ? a : b;
        for (const order of [[a, b], [b, a]] as const) {
          __resetAudioAttentionForTests();
          for (const claim of order) claimAudioAttention(claim);
          expect(audioAttentionOwner(), `${a} vs ${b} (${order.join(' then ')})`).toBe(expected);
          const visible = visibleTestIds([a, b], audioAttentionOwner());
          expect(visible, `${a} vs ${b} (${order.join(' then ')})`).toEqual([TESTID[expected]]);
        }
      }
    }
  });

  it('J-215: the replay hint ranks below a real mic failure and above the vaguer banners', () => {
    claimAudioAttention('sound');
    claimAudioAttention('replay');
    expect(audioAttentionOwner()).toBe('replay');
    expect(audioAttentionHides('sound')).toBe(true);
    expect(audioAttentionHides('replay')).toBe(false);
    claimAudioAttention('mic');
    expect(audioAttentionOwner()).toBe('mic');
    expect(audioAttentionHides('replay')).toBe(true);
    releaseAudioAttention('mic');
    releaseAudioAttention('replay');
    expect(audioAttentionOwner()).toBe('sound');
  });

  it('with all four wanting the slot, exactly one notice renders — the mic', () => {
    claimAudioAttention('mic');
    claimAudioAttention('replay');
    claimAudioAttention('speaker');
    claimAudioAttention('sound');
    expect(audioAttentionOwner()).toBe('mic');
    expect(visibleTestIds(ALL, audioAttentionOwner())).toEqual(['mic-issue']);
  });

  it('with only the speaker gate and the sound banner, exactly one renders', () => {
    claimAudioAttention('speaker');
    claimAudioAttention('sound');
    expect(visibleTestIds(['speaker', 'sound'], audioAttentionOwner())).toEqual(['speaker-gated']);
  });

  it('falls back to the sound banner when every higher notice clears', () => {
    claimAudioAttention('sound');
    claimAudioAttention('speaker');
    claimAudioAttention('mic');
    releaseAudioAttention('mic');
    expect(audioAttentionOwner()).toBe('speaker');
    expect(visibleTestIds(['speaker', 'sound'], audioAttentionOwner())).toEqual([
      'speaker-gated',
    ]);
    releaseAudioAttention('speaker');
    expect(audioAttentionOwner()).toBe('sound');
    expect(visibleTestIds(['sound'], audioAttentionOwner())).toEqual(['chat-sound-off']);
    releaseAudioAttention('sound');
    expect(audioAttentionOwner()).toBe('none');
  });

  it('`allows` is the exact complement of `hides` for every claimant and owner', () => {
    const owners: AudioAttentionOwner[] = ['none', 'sound', 'speaker', 'replay', 'mic'];
    for (const owner of owners) {
      for (const claim of ALL) {
        expect(audioAttentionAllows(claim, owner)).toBe(!audioAttentionHides(claim, owner));
      }
    }
  });

  it('is idempotent and notifies only on a real change', () => {
    let calls = 0;
    const stop = subscribeAudioAttention(() => { calls += 1; });
    claimAudioAttention('sound');
    claimAudioAttention('sound');
    expect(calls).toBe(1);
    releaseAudioAttention('sound');
    releaseAudioAttention('sound');
    expect(calls).toBe(2);
    stop();
    claimAudioAttention('mic');
    expect(calls).toBe(2);
  });

  it('a throwing subscriber cannot break the room', () => {
    const stop = subscribeAudioAttention(() => { throw new Error('boom'); });
    expect(() => claimAudioAttention('mic')).not.toThrow();
    expect(audioAttentionOwner()).toBe('mic');
    stop();
  });
});

describe('every surface reads the one store (M-5)', () => {
  const chat = read('components/ChatPanel.tsx');
  const gate = read('components/RequireChatAudio.tsx');

  it('the room claims the mic notice and renders it through the store', () => {
    expect(chat).toContain("claimAudioAttention('mic')");
    expect(chat).toContain("releaseAudioAttention('mic')");
    // J-102: still through the store, and now behind the evidence policy.
    expect(chat).toMatch(
      /micIssue && micCopy && micNoticeAllowed && audioAttentionAllows\('mic', audioAttention\)/,
    );
  });

  it('J-215: the replay hint also claims the one slot instead of floating over the mic', () => {
    expect(chat).toContain("claimAudioAttention('replay')");
    expect(chat).toContain("releaseAudioAttention('replay')");
    expect(chat).toMatch(/replayHint && audioAttentionAllows\('replay', audioAttention\)/);
    expect(chat).not.toContain('absolute -top-11');
  });

  it('the speaker banner is retired: one tap anywhere, not a second panel (J-102)', () => {
    expect(chat).not.toContain("claimAudioAttention('speaker')");
    expect(chat).not.toContain('speakerGateWanted');
    expect(chat).not.toContain('data-testid="speaker-gated"');
    // The useful half survives: a refused line arms the tap-to-replay chip.
    expect(chat).toContain('armReplayForGesture(');
  });

  it('the sound banner claims its slot and yields to higher notices', () => {
    expect(gate).toContain("claimAudioAttention('sound')");
    expect(gate).toContain("releaseAudioAttention('sound')");
    expect(gate).toContain("audioAttentionHides('sound')");
    expect(gate).toContain('if (hidden || suppressed) return null;');
  });

  it('the room subscribes to the store so the slot re-renders when it changes hands', () => {
    expect(chat).toContain('subscribeAudioAttention');
    expect(chat).toContain('audioAttentionOwner');
    expect(chat).toContain('useSyncExternalStore(');
  });

  it('the mic trace is a quiet caption, not a notice', () => {
    // No live region and no box: it must not read as another audio popup.
    expect(chat).not.toMatch(/data-testid="mic-turn-trace"[\s\S]{0,120}role="status"/);
    expect(chat).not.toMatch(/data-testid="mic-turn-trace"[\s\S]{0,160}border/);
    expect(chat).toMatch(/data-testid="mic-turn-trace"[\s\S]{0,200}text-white\/40/);
  });
});
