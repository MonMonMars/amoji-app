/**
 * ONE AUDIO PROBLEM, ONE MESSAGE (owner, 2026-12-09).
 *
 * 「It has a pop up of mic not working on the top. And another pop up of mic
 *  not working at bottom.」
 *
 * Two surfaces could show at once — the room's `mic-issue` notice (bottom) and
 * `RequireChatAudio`'s `chat-sound-off` banner (top). The mic notice wins; the
 * sound banner returns when the mic notice clears. These tests pin the
 * precedence and the two call sites, so neither can bypass the store (M-5).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  audioAttentionHides,
  audioAttentionOwner,
  claimAudioAttention,
  releaseAudioAttention,
  subscribeAudioAttention,
  __resetAudioAttentionForTests,
} from '../lib/audio-attention';

const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8');

describe('the audio-attention slot', () => {
  beforeEach(() => __resetAudioAttentionForTests());
  afterEach(() => __resetAudioAttentionForTests());

  it('is empty until something claims it', () => {
    expect(audioAttentionOwner()).toBe('none');
    expect(audioAttentionHides('sound')).toBe(false);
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

  it('falls back to the sound banner when the mic notice clears', () => {
    claimAudioAttention('sound');
    claimAudioAttention('mic');
    releaseAudioAttention('mic');
    expect(audioAttentionOwner()).toBe('sound');
    expect(audioAttentionHides('sound')).toBe(false);
    releaseAudioAttention('sound');
    expect(audioAttentionOwner()).toBe('none');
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

describe('both surfaces read the one store', () => {
  it('the room claims the mic notice', () => {
    const chat = read('components/ChatPanel.tsx');
    expect(chat).toContain("claimAudioAttention('mic')");
    expect(chat).toContain("releaseAudioAttention('mic')");
  });

  it('the sound banner claims and yields', () => {
    const gate = read('components/RequireChatAudio.tsx');
    expect(gate).toContain("claimAudioAttention('sound')");
    expect(gate).toContain("releaseAudioAttention('sound')");
    expect(gate).toContain("audioAttentionHides('sound')");
    expect(gate).toContain('if (hidden || suppressed) return null;');
  });
});
