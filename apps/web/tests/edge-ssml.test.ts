import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TTS_PROXY, buildEdgeSsml, edgeStyleFor, getTtsProxy, resolveEdgeVoice, resolveTtsProxy, setTtsProxy,
} from '../lib/edge-tts';
import { isFemaleNeuralVoice, isMaleNeuralVoice } from '../lib/voice-catalog';

// r2026-10-06.131 — the free readaloud socket accepts mstts:express-as
// emotional styles; these tests pin the SSML the app actually sends:
// style choice per voice+emotion, styledegree only on zh voices, the mstts
// namespace appearing only when a style is used, escaping, melody + style
// coexistence, and the proxy URL round-trip.

describe('edgeStyleFor — voice × emotion style resolution (r131)', () => {
  it('want-list Cantonese uses a zh-HK female voice and keeps male characters male', () => {
    // Two female Cantonese neurals ship now (HiuGaai + HiuMaan), alternating
    // across the 77-character cast; either is female, WanLung is not.
    const female = buildEdgeSsml('你好呀', { lang: 'yue', gender: 'female', character: 'a01-shino' });
    expect(female).toMatch(/voice name='zh-HK-(?:HiuGaai|HiuMaan)Neural'/);
    expect(female).not.toContain("voice name='zh-HK-WanLungNeural'");
    expect(female).toContain("xml:lang='zh-HK'");
    // Delivery gender must match — opts.gender wins (male pin → WanLung).
    const male = buildEdgeSsml('你好呀', { lang: 'yue', gender: 'male', character: 'a98-ethan' });
    expect(male).toContain("voice name='zh-HK-WanLungNeural'");
    expect(male).not.toContain('HiuMaan');
    expect(male).not.toContain('HiuGaai');
  });

  it('joy on a zh-CN female voice resolves to cheerful', () => {
    expect(edgeStyleFor('zh-CN-XiaoxiaoNeural', 'joy')).toBe('cheerful');
  });

  it('excitement prefers excited over cheerful', () => {
    expect(edgeStyleFor('zh-CN-XiaoxiaoNeural', 'excitement')).toBe('excited');
  });

  it('Cantonese voices get the HK style set — fear becomes worried', () => {
    expect(edgeStyleFor('zh-HK-HiuGaaiNeural', 'fear')).toBe('worried');
    expect(edgeStyleFor('zh-HK-HiuMaanNeural', 'sadness')).toBe('sad');
    expect(edgeStyleFor('zh-HK-WanLungNeural', 'anger')).toBeNull(); // WanLung has no express-as set
  });

  it('embarrassment on a shy-capable voice resolves to shy', () => {
    expect(edgeStyleFor('zh-CN-XiaoyiNeural', 'embarrassment')).toBe('shy');
  });

  it('fear on Xiaoxiao picks her terrified style', () => {
    expect(edgeStyleFor('zh-CN-XiaoxiaoNeural', 'fear')).toBe('terrified');
  });

  it('Japanese voices ship no styles — always null', () => {
    expect(edgeStyleFor('ja-JP-NanamiNeural', 'joy')).toBeNull();
    expect(edgeStyleFor('ja-JP-KeitaNeural', 'anger')).toBeNull();
  });

  it('neutral and unknown emotions never produce a style', () => {
    expect(edgeStyleFor('zh-CN-XiaoxiaoNeural', 'neutral')).toBeNull();
    expect(edgeStyleFor('zh-CN-XiaoxiaoNeural', 'cosmic_dread')).toBeNull();
  });

  it('unlisted voices stay style-free', () => {
    expect(edgeStyleFor('en-US-JennyNeural', 'joy')).toBeNull();
    expect(edgeStyleFor('en-HK-SamNeural', 'sadness')).toBeNull();
  });

  it('English Aria resolves only her documented set', () => {
    expect(edgeStyleFor('en-US-AriaNeural', 'joy')).toBe('cheerful');
    expect(edgeStyleFor('en-US-AriaNeural', 'sadness')).toBe('sad');
    expect(edgeStyleFor('en-US-AriaNeural', 'anger')).toBeNull(); // angry ∉ Aria's set
  });
});

describe('buildEdgeSsml — the SSML the socket receives (r131)', () => {
  const base = { lang: 'zh', gender: 'female' as const };

  it('does not wrap an emotional line in mstts:express-as — it costs a retry', () => {
    // Measured 2026-11-25: ANY <mstts:express-as> body makes upstream end the
    // turn with zero audio frames; the relay repairs it and answers on attempt
    // 2, and the repaired audio has the same byte length as the plain body —
    // the style never reaches the mp3. So the builder stays prosody-only and
    // attempt 1 (verbatim) succeeds. edgeStyleFor() still resolves the style
    // for a future re-enable.
    const ssml = buildEdgeSsml('你今天好嗎？', { ...base, character: 'juno', emotion: 'joy' });
    expect(ssml).not.toContain('express-as');
    expect(ssml).not.toContain('xmlns:mstts');
    // `juno` is a legacy id (not on the live roster), so it still resolves
    // through the edge-tts CAST matrix. Its zh row is the Taiwan female now:
    // Mandarin females are deliberately spread over zh-CN and zh-TW so every
    // female character is not the one mainline speaker (owner: "all female
    // voices sound the same in mandarin"). The SSML shape is what this test
    // pins — the exact id is asserted so a silent recast is visible here.
    expect(ssml).toContain("voice name='zh-TW-HsiaoChenNeural'");
    expect(ssml).toMatch(/<prosody[^>]*volume='\+0%'/);
  });

  it('English Aria resolves a style without emitting one', () => {
    const ssml = buildEdgeSsml('I missed you!', { lang: 'en', gender: 'female', character: 'sky', emotion: 'love' });
    // love prefs (tender, sweet, friendly, calm) ∩ Aria's set → friendly
    expect(edgeStyleFor('en-US-AriaNeural', 'love')).toBe('friendly');
    expect(ssml).not.toContain('express-as');
    expect(ssml).not.toContain('styledegree');
  });

  it('neutral lines carry no express-as and no mstts namespace', () => {
    const ssml = buildEdgeSsml('你好。', { ...base, character: 'juno' });
    expect(ssml).not.toContain('express-as');
    expect(ssml).not.toContain('xmlns:mstts');
  });

  it('Japanese lines stay prosody-only even when emotional', () => {
    const ssml = buildEdgeSsml('会えて嬉しい！', { lang: 'ja', gender: 'female', character: 'juno', emotion: 'excitement' });
    expect(ssml).not.toContain('express-as');
    expect(ssml).toContain('<prosody'); // the contour still rides
  });

  it('drops voiced symbols instead of escaping them into the audio', () => {
    const ssml = buildEdgeSsml("don't say A & B < C！", { ...base, character: 'juno', emotion: 'joy' });
    // An all-Latin line gets ASCII punctuation (see latinPunctuation), so the
    // full-width bang arrives as '!'.
    expect(ssml).toContain('don&apos;t say A B C!');
    expect(ssml).not.toContain('&amp;');
    expect(ssml).not.toContain('&lt;');
    expect(ssml).not.toContain('A & B');
  });

  it('keeps clause punctuation as the pause and sends no break', () => {
    const ssml = buildEdgeSsml('Haha, you got my head. Still playing?', {
      lang: 'en', gender: 'female', character: 'sky', emotion: 'joy',
    });
    const spoken = ssml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    // t771: TTS poke-laugh tokens stripped — laughs are SFX only
    expect(spoken).not.toMatch(/\bhaha\b/i);
    expect(spoken).toContain('you got my head.');
    expect(spoken).toContain('Still playing?');
    // The period is the pause now; the endpoint rejects/strips <break>.
    expect(ssml).not.toContain('<break');
  });

  it('drops poke-laugh lead from SSML (t771 — laughs are SFX only)', () => {
    const ssml = buildEdgeSsml('Haha, you got my head. Still playing?', {
      lang: 'en', gender: 'female', character: 'sky', emotion: 'joy',
      pitchDelta: 0.16,
      lead: { text: 'Haha!', pitch: 0.33, rate: 0.08 },
    });
    // Laugh lead must not enter Edge SSML; body keeps its own contour.
    expect(ssml).not.toMatch(/>Haha</i);
    expect(ssml).not.toContain("pitch='+33%'");
    expect(ssml).not.toContain("pitch='+8%'");
    expect(ssml).toContain('you got my head');
    expect(ssml).toContain('Still playing?');
  });

  it('singing mode still fits the two-span budget', () => {
    const ssml = buildEdgeSsml('啦啦啦，啦啦啦。', { ...base, character: 'juno', emotion: 'joy', melody: [0.1, 0.2, 0.15] });
    expect(ssml.match(/<prosody/g)!.length).toBe(2); // one span per clause (≤2)
    expect(ssml).not.toContain('express-as');
  });

  it('a leading tic is folded into the first span, before the words', () => {
    const ssml = buildEdgeSsml('真的嗎？', {
      ...base, character: 'juno', emotion: 'surprise',
      lead: { text: '哇！', pitch: 0.3, rate: 0.15 },
    });
    const ticAt = ssml.indexOf('哇');
    const bodyAt = ssml.indexOf('真的嗎？');
    expect(ticAt).toBeGreaterThan(-1);
    expect(ticAt).toBeLessThan(bodyAt);
    // Folding keeps the whole utterance inside one prosody — no tic <break>.
    expect(ssml.match(/<prosody/g)!.length).toBe(1);
    expect(ssml).not.toContain('<break');
    expect(ssml).not.toContain('express-as');
    // clampLeadProsody: +30%/+15% → +8%/+6% (poke squeak safety).
    expect(ssml).toContain("pitch='+8%'");
    expect(ssml).toContain("rate='+6%'");
    expect(ssml).not.toContain("pitch='+30%'");
  });

  it('an English poke cheer is not spelled as punctuation; lead stays under a squeak', () => {
    const ssml = buildEdgeSsml('Haha, you got my head. I nearly sat down laughing — still playing?', {
      lang: 'en', gender: 'female', character: 'juno', emotion: 'joy',
      rateDelta: 0.15, pitchDelta: 0.3,
      lead: { text: 'Haha!', pitch: 0.18, rate: 0.08 },
    });
    expect(ssml).not.toMatch(/[~～—，]/);
    expect(ssml).not.toMatch(/tilde|ellipsis|exclamation/i);
    // Lead tic is clampLeadProsody-capped; body may carry intentional tier
    // pitchDelta (deep/bright) up to the widened ±48% speech ceiling.
    expect(ssml).not.toContain("pitch='+50%'");
    const pitches = [...ssml.matchAll(/pitch='([+-]?\d+)%'/g)].map((m) => Math.abs(Number(m[1])));
    expect(pitches.length).toBeGreaterThan(0);
    for (const p of pitches) expect(p).toBeLessThanOrEqual(48);
  });

  it('pitch-tier deltas survive SSML (deep≪bright — not crushed to ±18%)', () => {
    const deep = buildEdgeSsml('Hello there.', {
      lang: 'en', gender: 'male', voiceId: 'en-US-GuyNeural', forcePlain: true,
      pitchDelta: -0.36, rateDelta: -0.28,
    });
    const bright = buildEdgeSsml('Hello there.', {
      lang: 'en', gender: 'male', voiceId: 'en-US-GuyNeural', forcePlain: true,
      pitchDelta: 0.40, rateDelta: 0.30,
    });
    const deepPitch = Number(deep.match(/pitch='([+-]?\d+)%'/)![1]);
    const brightPitch = Number(bright.match(/pitch='([+-]?\d+)%'/)![1]);
    const deepRate = Number(deep.match(/rate='([+-]?\d+)%'/)![1]);
    const brightRate = Number(bright.match(/rate='([+-]?\d+)%'/)![1]);
    expect(brightPitch - deepPitch).toBeGreaterThanOrEqual(60);
    expect(brightRate - deepRate).toBeGreaterThanOrEqual(45);
    expect(deepPitch).toBeLessThanOrEqual(-30);
    expect(brightPitch).toBeGreaterThanOrEqual(30);
  });

  it('expressiveness widens the two-span contour', () => {
    const line = '你好呀，今天好嗎？還好嗎？';
    const opts = { ...base, character: 'juno', forcePlain: true } as const;
    const calm = buildEdgeSsml(line, { ...opts, expressiveness: 0.6 });
    const wild = buildEdgeSsml(line, { ...opts, expressiveness: 1.8 });
    const spread = (s: string) => {
      const pitches = [...s.matchAll(/pitch='([+-]?\d+)%'/g)].map((m) => Number(m[1]));
      return Math.max(...pitches) - Math.min(...pitches);
    };
    expect(spread(wild)).toBeGreaterThan(spread(calm));
    // Still two spans, never three.
    expect(calm.match(/<prosody/g)!.length).toBe(2);
    expect(wild.match(/<prosody/g)!.length).toBe(2);
  });
});

describe('per-character Edge voices', () => {
  it('gives neighboring companions different neural voices', () => {
    const shino = resolveEdgeVoice({ lang: 'en', gender: 'female', character: 'a01-shino' });
    const shibu = resolveEdgeVoice({ lang: 'en', gender: 'female', character: 'a02-shibu' });
    expect(shino.name).toBe('en-US-JennyNeural');
    expect(shibu.name).toBe('en-GB-SoniaNeural');
    expect(shino.name).not.toBe(shibu.name);
    expect(resolveEdgeVoice({ lang: 'zh', gender: 'female', character: 'a01-shino' }).name).toBe('zh-CN-XiaoxiaoNeural');
    expect(resolveEdgeVoice({ lang: 'zh', gender: 'female', character: 'a02-shibu' }).name).toBe('zh-CN-XiaoyiNeural');
    expect(resolveEdgeVoice({ lang: 'yue', gender: 'female', character: 'a02-shibu' }).name).toBe('zh-HK-HiuMaanNeural');
    expect(isMaleNeuralVoice(resolveEdgeVoice({ lang: 'en', gender: 'male', character: 'a24-hairsample-male' }).name)).toBe(true);
    expect(isMaleNeuralVoice(resolveEdgeVoice({ lang: 'en', gender: 'male', character: 'a107-dm-office-casual' }).name)).toBe(true);
    expect(isMaleNeuralVoice(resolveEdgeVoice({ lang: 'en', gender: 'male', character: 'a93-edokko' }).name)).toBe(true);
    // Delivery gender wins over companion cast — female pin on a male id → female neural.
    expect(isFemaleNeuralVoice(resolveEdgeVoice({ lang: 'en', gender: 'female', character: 'a93-edokko' }).name)).toBe(true);
    expect(isMaleNeuralVoice(resolveEdgeVoice({ lang: 'en', gender: 'male', character: 'a77-sasha' }).name)).toBe(true);
    expect(isMaleNeuralVoice(resolveEdgeVoice({ lang: 'en', gender: 'male', character: 'a98-ethan' }).name)).toBe(true);
    expect(isFemaleNeuralVoice(resolveEdgeVoice({ lang: 'en', gender: 'female', character: 'a75-sorano' }).name)).toBe(true);
    expect(resolveEdgeVoice({ lang: 'en', gender: 'female' }).name).toBe('en-US-JennyNeural');
    // Male pin on a female companion must resolve a male Edge voice (R10 root cause).
    expect(isMaleNeuralVoice(resolveEdgeVoice({ lang: 'en', gender: 'male', character: 'a01-shino' }).name)).toBe(true);
    expect(isMaleNeuralVoice(resolveEdgeVoice({ lang: 'yue', gender: 'male', character: 'a01-shino' }).name)).toBe(true);
  });

  it('speaks male companions with a male Edge voice and never styles WanLung', () => {
    const langs = ['yue', 'zh', 'ja', 'en'] as const;
    for (const lang of langs) {
      for (const id of [
        'a03-fumiriya',
        'a105-serizawa-aoi',
        'a107-dm-office-casual',
        'a24-hairsample-male',
        'a77-sasha',
        'a93-edokko',
        'a98-ethan',
      ]) {
        const voice = resolveEdgeVoice({ lang, gender: 'male', character: id });
        expect(isMaleNeuralVoice(voice.name), `${id} ${lang} ${voice.name}`).toBe(true);
        expect(isFemaleNeuralVoice(voice.name), `${id} ${lang}`).toBe(false);
        const ssml = buildEdgeSsml('你好呀', { lang, gender: 'male', character: id, emotion: 'joy' });
        expect(ssml).toContain(`voice name='${voice.name}'`);
        if (voice.name === 'zh-HK-WanLungNeural' || voice.name === 'ja-JP-KeitaNeural') {
          expect(ssml, `${id} ${lang}`).not.toContain('express-as');
        } else if (ssml.includes('express-as')) {
          const style = edgeStyleFor(voice.name, 'joy');
          expect(style, `${voice.name} joy`).toBeTruthy();
          expect(ssml).toContain(`style='${style}'`);
        }
      }
    }
  });

  it('separates the two Cantonese males by pitch when only WanLung exists', () => {
    const first = resolveEdgeVoice({ lang: 'yue', gender: 'male', character: 'a24-hairsample-male' });
    const second = resolveEdgeVoice({ lang: 'yue', gender: 'male', character: 'a98-ethan' });
    expect(first.name).toBe('zh-HK-WanLungNeural');
    expect(second.name).toBe('zh-HK-WanLungNeural');
    expect(first.pitch).not.toBe(second.pitch);
    expect(first.pitch).toBeLessThanOrEqual(0);
    expect(second.pitch).toBeLessThanOrEqual(0);
  });
});

describe('TTS proxy URL (r131)', () => {
  it('set/get round-trips, and null clears', () => {
    setTtsProxy('https://amoji-tts.example.workers.dev/');
    expect(getTtsProxy()).toBe('https://amoji-tts.example.workers.dev');
    setTtsProxy(null);
    expect(getTtsProxy()).toBeNull();
  });

  it('defaults to the built-in worker when nothing is saved and no env is set', () => {
    // r2026-11-24 — real users get the verified neural relay without setup.
    expect(resolveTtsProxy(undefined, null, undefined)).toBe(DEFAULT_TTS_PROXY);
    expect(resolveTtsProxy(undefined, null, '')).toBe(DEFAULT_TTS_PROXY);
    expect(resolveTtsProxy(undefined, null, '  ')).toBe(DEFAULT_TTS_PROXY);
  });

  it('an explicit empty value still forces a direct connection', () => {
    // Session clear and a saved '' are both a deliberate opt-out, and neither
    // may resurrect the env URL or the default worker.
    expect(resolveTtsProxy(null, null, undefined)).toBeNull();
    expect(resolveTtsProxy('', null, undefined)).toBeNull();
    expect(resolveTtsProxy(undefined, '', undefined)).toBeNull();
    expect(resolveTtsProxy(undefined, '', 'https://pages.example.workers.dev/')).toBeNull();
    expect(resolveTtsProxy(null, null, 'https://pages.example.workers.dev/')).toBeNull();
  });

  it('saved and env values outrank the default', () => {
    expect(resolveTtsProxy('https://saved.example/', null, undefined)).toBe('https://saved.example');
    expect(resolveTtsProxy(undefined, 'https://stored.example/', undefined)).toBe('https://stored.example');
    expect(resolveTtsProxy(undefined, 'https://stored.example/', 'https://pages.example.workers.dev/')).toBe('https://stored.example');
    expect(resolveTtsProxy(undefined, null, 'https://pages.example.workers.dev/')).toBe('https://pages.example.workers.dev');
  });
});

describe('clause pauses in SSML (punctuation, no break)', () => {
  it('keeps clause punctuation and emits at most two prosody spans', () => {
    const ssml = buildEdgeSsml('你好呀，今天好吗？还好吗？', {
      lang: 'yue', gender: 'male', character: 'a98-ethan', forcePlain: true,
    });
    expect(ssml).not.toContain('<break');
    expect(ssml.match(/<prosody/g)!.length).toBe(2);
    // The comma/period/! are the pauses now and must survive the merge.
    expect(ssml).toContain('你好呀，今天好吗？');
    expect(ssml).toContain('还好吗？');
  });

  it('keeps paragraph punctuation without a 750ms break', () => {
    const cases: Array<[string, string, string]> = [
      ['zh', '第一段说完。\n\n第二段再讲。', '第一段说完。'],
      ['en', 'First paragraph ends.\n\nSecond paragraph begins.', 'First paragraph ends.'],
      ['ja', '会えたね。\n\n元気だった？', '会えたね。'],
    ];
    for (const [lang, line, opening] of cases) {
      const ssml = buildEdgeSsml(line, { lang, gender: 'female', character: 'juno', forcePlain: true });
      expect(ssml, lang).not.toContain('<break');
      expect(ssml, lang).toContain(opening);
    }
  });
});

describe('additive SSML contour (human feel on flat deltas)', () => {
  it('multi-clause neutral lines still warble pitch when rate/pitch deltas are 0', () => {
    const ssml = buildEdgeSsml('你好呀，今天好吗？还好吗？', {
      lang: 'yue', gender: 'male', character: 'a98-ethan', forcePlain: true, expressiveness: 1.15,
    });
    const pitches = [...ssml.matchAll(/pitch='([+-]?\d+)%'/g)].map((m) => Number(m[1]));
    expect(pitches.length).toBeGreaterThan(1);
    expect(new Set(pitches).size).toBeGreaterThan(1);
    for (const p of pitches) expect(Math.abs(p)).toBeLessThanOrEqual(18);
  });

  it('Japanese emotional lines keep a non-flat prosody wave without express-as', () => {
    const ssml = buildEdgeSsml('会えて嬉しい！元気？', {
      lang: 'ja', gender: 'female', character: 'juno', emotion: 'excitement',
      rateDelta: 0, pitchDelta: 0, expressiveness: 1.2,
    });
    expect(ssml).not.toContain('express-as');
    const pitches = [...ssml.matchAll(/pitch='([+-]?\d+)%'/g)].map((m) => Number(m[1]));
    expect(pitches.length).toBeGreaterThan(0);
    expect(pitches.some((p) => p !== 0)).toBe(true);
  });
});

describe('forcePlain SSML (voice hotfix)', () => {
  it('forcePlain and the default body match while express-as is disabled', () => {
    const styled = buildEdgeSsml('你好呀', { lang: 'zh', gender: 'female', character: 'a01-shino', emotion: 'joy' });
    const plain = buildEdgeSsml('你好呀', { lang: 'zh', gender: 'female', character: 'a01-shino', emotion: 'joy', forcePlain: true });
    expect(styled).toBe(plain);
    expect(styled).not.toContain('mstts:express-as');
    expect(styled).toContain('voice name=');
    expect(styled).not.toContain('<break');
  });
});
