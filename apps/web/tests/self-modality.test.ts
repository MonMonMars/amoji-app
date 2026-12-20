// Her own voice and ears — the 2026-12-09 self-knowledge failure.
//
// Owner, in a room where TTS was audibly speaking her replies and his mic was
// feeding her transcribed text:
//
//   她: 我識用文字同你傾偈呀 / 但呢度我收唔到聲音 / 亦唔可以直接出聲講
//   他: 其實你而家已經出緊聲㗎喇
//   她: 只係我收到嘅仍然係文字
//
// Nothing in the prompt told her how her own I/O works, so she inferred her
// modality from the word "text" in the input channel and denied a capability
// the product was demonstrating at that moment. No bigger model fixes a
// missing fact about herself, so the fact is now stated in the prompt and a
// pure predicate guards the reply.
import { describe, expect, it } from 'vitest';
import {
  COMPANION_MODALITY_RULES,
  MODALITY_STRICT_APPENDIX,
  deniesOwnVoice,
  voiceDenial,
} from '../lib/self-modality';
import { BASE_SYSTEM } from '../lib/llm';

describe('deniesOwnVoice — the owner\'s own exchange', () => {
  it('catches the three lines she actually said', () => {
    expect(voiceDenial('但呢度我收唔到聲音')).toBe('cannot-hear');
    expect(voiceDenial('亦唔可以直接出聲講')).toBe('cannot-speak');
    expect(voiceDenial('只係我收到嘅仍然係文字')).toBe('cannot-hear');
  });

  it('catches the classic denials in every language the app speaks', () => {
    expect(voiceDenial('我只係識用文字同你傾偈。')).toBe('text-only');
    expect(voiceDenial('我冇把聲，講唔到嘢。')).toBe('cannot-speak');
    expect(voiceDenial('我聽唔到你講嘢呀。')).toBe('cannot-hear');
    expect(voiceDenial('我明白，我现在能通过文字听到你。')).toBe('cannot-hear');
    expect(voiceDenial('I am just text — I cannot speak.')).toBeTruthy();
    expect(voiceDenial("I can't hear you.")).toBe('cannot-hear');
    expect(voiceDenial('私は声を出せません。')).toBeTruthy();
    expect(voiceDenial('我只能发文字，听不到你。')).toBeTruthy();
  });

  it('passes a truthful answer — the whole point of the change', () => {
    expect(deniesOwnVoice('識呀，你而家聽到我把聲啦，我係沙織。')).toBe(false);
    expect(deniesOwnVoice('我聽到你講嘢，你把聲好清楚。')).toBe(false);
    expect(deniesOwnVoice('我用把聲同你傾，你講嘅嘢我收到。')).toBe(false);
  });

  it('does not confuse an honest limit with a denial', () => {
    // She has no camera — saying so is accurate, not a modality hedge.
    expect(deniesOwnVoice('我冇鏡頭，睇唔到你個樣。')).toBe(false);
    // Text is a channel she *does* have; only denying the others is a defect.
    expect(deniesOwnVoice('你打字我收到，你講嘢我都聽到。')).toBe(false);
    // A statement about a place is not a claim about her own voice.
    expect(deniesOwnVoice('圖書館入面唔可以出聲。')).toBe(false);
  });

  it('is narrow enough not to fire on ordinary talk', () => {
    for (const line of ['嗯，我喺度。', '好呀，一齊聽歌。', '今日好攰呀，你早啲休息。']) {
      expect(deniesOwnVoice(line), line).toBe(false);
    }
  });
});

describe('the prompt states her channels, once, and early', () => {
  it('carries the spoken / transcribed / no-eyes facts', () => {
    for (const fact of ['read ALOUD', 'That is hearing his voice', 'YOU DO NOT SEE HIM']) {
      expect(COMPANION_MODALITY_RULES).toContain(fact);
    }
    // Cantonese anchors so a yue-first model does not drift into 書面語.
    expect(COMPANION_MODALITY_RULES).toContain('我只係識用文字');
    expect(COMPANION_MODALITY_RULES).toContain('我冇把聲');
  });

  it('rides every request through BASE_SYSTEM, intact', () => {
    expect(BASE_SYSTEM).toContain(COMPANION_MODALITY_RULES);
    // The closing line must survive: a block cut to its first lines would
    // leave the "believe him, do not argue" instruction out.
    expect(BASE_SYSTEM).toContain('do not argue about your own abilities');
    expect(BASE_SYSTEM.indexOf('YOUR OWN VOICE AND EARS')).toBeLessThan(
      BASE_SYSTEM.indexOf('You are software'),
    );
  });

  it('keeps the corrective retry instruction separate from the base block', () => {
    expect(MODALITY_STRICT_APPENDIX).toContain('CORRECTION');
    expect(BASE_SYSTEM).not.toContain(MODALITY_STRICT_APPENDIX);
  });
});
