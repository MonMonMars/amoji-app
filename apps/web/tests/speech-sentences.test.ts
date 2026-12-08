/**
 * Sentence boundaries for the poke resume (owner 2026-12-07: "the phase
 * restart from beginning … start from the point the phase got stopped").
 *
 * The resume unit must be a SENTENCE, not a TTS clause and not the whole
 * reply. These cases pin the boundaries that would otherwise repeat or drop
 * half a clause.
 */
import { describe, expect, it } from 'vitest';
import { splitSpeechSentences } from '../lib/speech-sentences';

describe('splitSpeechSentences', () => {
  it('splits a four-sentence English reply, one sentence per job', () => {
    expect(splitSpeechSentences('One. Two. Three. Four.')).toEqual([
      'One.',
      'Two.',
      'Three.',
      'Four.',
    ]);
  });

  it('does not split a decimal, ticker or domain', () => {
    expect(splitSpeechSentences('It is 3.14 today. Stock 08400.HK is up. See unwire.hk now.')).toEqual([
      'It is 3.14 today.',
      'Stock 08400.HK is up.',
      'See unwire.hk now.',
    ]);
  });

  it('splits Cantonese on 。！？ with no spaces', () => {
    expect(splitSpeechSentences('第一句。第二句！第三句？')).toEqual([
      '第一句。',
      '第二句！',
      '第三句？',
    ]);
  });

  it('keeps commas inside a sentence (a comma is not a resume point)', () => {
    expect(splitSpeechSentences('Well, I think, maybe. Then we go.')).toEqual([
      'Well, I think, maybe.',
      'Then we go.',
    ]);
  });

  it('keeps a closing quote with the sentence it closes', () => {
    expect(splitSpeechSentences('She said "hello." Then she left.')).toEqual([
      'She said "hello."',
      'Then she left.',
    ]);
  });

  it('returns one entry for a single unpunctuated line and none for empty', () => {
    expect(splitSpeechSentences('just one thought')).toEqual(['just one thought']);
    expect(splitSpeechSentences('   ')).toEqual([]);
  });
});
