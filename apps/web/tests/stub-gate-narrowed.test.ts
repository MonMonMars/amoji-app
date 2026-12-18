/**
 * The wait-cue gate silences the OLD bare cue — never a sentence that merely
 * contains its word.
 *
 * `loadingFillerKind()` (lib/voice-clips.ts) is what `performSpeak` consults
 * before TTS: a non-null kind means "this line is a wait stub, play no voice",
 * and `loadingFillerKind()` non-null in `speak()` means the line is not even
 * captioned. Its old think/search test was "the compacted line is at most 24
 * (or 32) characters and CONTAINS 諗下 / 想想 / 上網 / 調べ / letmethink".
 * That is not a bare stub — it is any short reply that mentions one of those
 * words, so a real answer was discarded whole and the owner heard nothing.
 *
 * The fix narrows the predicate to a whole-utterance anchor. These assertions
 * are the four sentences that were swallowed (they fail on the old code, which
 * is the point of the file), the bare stubs that must stay silent (the owner
 * was annoyed by spoken stubs), and the two waiting banks, every line of which
 * must survive the gate or the waiting phase would be inaudible.
 */
import { describe, expect, it } from 'vitest';
import { loadingFillerKind } from '../lib/voice-clips';
import { WAITING_BANKS, WAITING_LOCALES, type WaitingAction } from '../lib/waiting-phase';

const ACTIONS: readonly WaitingAction[] = ['search', 'think'];

function flatBank(action: WaitingAction, locale: string): string[] {
  return WAITING_BANKS[action][locale as 'en' | 'yue' | 'zh' | 'ja'].flat();
}

describe('a real reply that mentions thinking or looking up is spoken', () => {
  // Each of these is a natural answer a Cantonese / Japanese companion gives.
  // On the old "contains the word, under 24–32 chars" test every one of them
  // returned 'think' / 'search' and was dropped without TTS or caption.
  const SPOKEN = [
    '我諗下先。',
    '好，我上網搵下。',
    '我諗下先，你想食咩？',
    '等我調べるね。',
  ];

  for (const line of SPOKEN) {
    it(`speaks: ${line}`, () => {
      expect(loadingFillerKind(line), line).toBeNull();
    });
  }
});

describe('a line that IS a bare wait stub stays silent', () => {
  it('silences bare vocalisations (laugh/smile stubs remap to um)', () => {
    for (const line of ['um', 'um……', 'hmm', '嗯', 'えっと', 'ha……', 'haha', 'hehe', '哈哈']) {
      expect(loadingFillerKind(line), line).not.toBeNull();
    }
    expect(loadingFillerKind('um……')).toBe('um');
    expect(loadingFillerKind('嗯')).toBe('um');
  });

  it('silences a whole utterance that is only the think / search cue', () => {
    expect(loadingFillerKind('let me think')).toBe('think');
    expect(loadingFillerKind('let me search the web')).toBe('search');
    // The shipped cue texts (FILLER_CLIP_TEXT / LOADING_STUBS) are still cues.
    expect(loadingFillerKind('嗯……等我諗下。')).toBe('think');
    expect(loadingFillerKind('嗯……让我想想。')).toBe('think');
    expect(loadingFillerKind('うーん……考えさせて。')).toBe('think');
    expect(loadingFillerKind('嗯……等我上網搵下。')).toBe('search');
    expect(loadingFillerKind('嗯……让我上网查一下。')).toBe('search');
    expect(loadingFillerKind('うーん……ネットで調べるね。')).toBe('search');
    expect(loadingFillerKind('um…… let me think.')).toBe('think');
    expect(loadingFillerKind('um…… let me search the web.')).toBe('search');
  });
});

describe('the waiting banks survive the narrowed gate', () => {
  it('bank lines outside owner wait phrases stay off the silence gate', () => {
    // J-170 / Bible 39: owner phrases ("Um… let me think", "I am loading",
    // "Let me search online") may match loadingFillerKind; voice.ts speaks
    // them only when SpeechJob.waitingLine sets allowWaitingPhrase.
    const ownerAllowed = /um…\s*let me think|i am loading|let me search online/i;
    for (const action of ACTIONS) {
      for (const locale of WAITING_LOCALES) {
        for (const line of flatBank(action, locale)) {
          const kind = loadingFillerKind(line);
          if (kind === null) continue;
          expect(ownerAllowed.test(line), `${action}/${locale}: ${line}`).toBe(true);
        }
      }
    }
  });

  it('the Cantonese search bank uses the natural 上網 wording, and it is spoken', () => {
    const yueSearch = flatBank('search', 'yue');
    const internet = yueSearch.filter((line) => line.includes('上網'));
    expect(internet.length, 'search bank must say 上網, not the 網上 workaround').toBeGreaterThan(0);
    for (const line of internet) {
      expect(loadingFillerKind(line), line).toBeNull();
    }
    // The candidate line, asserted directly so the bank wording is proven too.
    expect(yueSearch).toContain('等我上網搵下先。');
    expect(loadingFillerKind('等我上網搵下先。')).toBeNull();
  });
});
