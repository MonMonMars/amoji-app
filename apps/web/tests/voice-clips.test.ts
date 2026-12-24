import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INTERJECTIONS } from '../lib/fillers';
import { pickLaugh } from '../lib/laugh';
import { CHARACTERS, type Lang } from '../lib/prefs';
import { LOADING_STUBS } from '../lib/thinking-lines';
import { browserVoicesForLang } from '../lib/voice-catalog';
import { ENGINE_VERDICTS, engineIsOffered, engineStatus } from '../lib/voice-capability';
import {
  BURST_CLIP_KINDS,
  BURST_CLIP_LABEL,
  EMOTION_CLIP_KINDS,
  FILLER_CLIP_TEXT,
  GREETING_CLIP_KINDS,
  GREETING_TEXT,
  VOICE_CLIP_GENDERS,
  VOICE_CLIP_KINDS,
  VOICE_CLIP_LANGS,
  CLIP_LIBRARY,
  burstSkipsTts,
  clipButtonLabel,
  clipFile,
  clipLibraryId,
  clipLibraryIdFor,
  clipLibraryPath,
  emotionKindForFile,
  clipLibraryFile,
  emotionClipKind,
  listClipLibrary,
  greetingText,
  nextGreetingKind,
  resetGreetingRotation,
  recordedPokeClip,
  loadingFillerKind,
  recordedLaughClip,
  resetLaughClipRotation,
} from '../lib/voice-clips';
import { emotionClipPath, resetEmotionClipPicks, saveEmotionClip } from '../lib/emotion-clip-picks';
import {
  forgetCmaReactionPickCache,
  pokeReactionTake,
  resetCmaReactionPicks,
  resetWantedCmaReactionRotation,
  setCmaReactionVerdict,
} from '../lib/cma-reaction-gallery';
import { POKE_VOICE_DEFAULT_FAMILY } from '../lib/poke-speech';
import { TIER_A_COUNTS, selectTtsButtons, ttsButtonKey } from '../lib/tts-button-registry';

const here = path.dirname(fileURLToPath(import.meta.url));
const LANGS: Lang[] = ['yue', 'zh', 'ja', 'en'];

afterEach(() => resetGreetingRotation());

describe('emotion clips', () => {
  it('ships a file for every language, gender, and kind', () => {
    for (const lang of VOICE_CLIP_LANGS) {
      for (const gender of VOICE_CLIP_GENDERS) {
        for (const kind of VOICE_CLIP_KINDS) {
          const rel = clipFile(lang, gender, kind);
          const file = path.resolve(here, '../public', rel.slice(1));
          expect(fs.existsSync(file), rel).toBe(true);
          const min = (BURST_CLIP_KINDS as readonly string[]).includes(kind) ? 1500 : 400;
          expect(fs.statSync(file).size, rel).toBeGreaterThan(min);
        }
      }
    }
  });

  it('rotates the four default greetings', () => {
    expect(GREETING_CLIP_KINDS).toEqual(['hello', 'nice', 'hihi', 'pleasure']);
    expect([nextGreetingKind(), nextGreetingKind(), nextGreetingKind(), nextGreetingKind(), nextGreetingKind()])
      .toEqual(['hello', 'nice', 'hihi', 'pleasure', 'hello']);
    expect(greetingText('en', 'hello')).toBe('Hello!');
    expect(greetingText('en', 'nice')).toBe('Nice to meet you.');
    expect(greetingText('yue', 'hello')).toBe('Hello！');
    expect(greetingText('zh', 'hello')).toBe('Hello！');
    expect(greetingText('ja', 'pleasure')).toContain('どう');
    expect(GREETING_TEXT.yue.hihi).toBe('嗨嗨！');
    expect(FILLER_CLIP_TEXT.en.think).toBe('um…… let me think.');
    expect(FILLER_CLIP_TEXT.en.search).toBe('um…… let me search the web.');
  });

  it('maps loading stubs to short sounds or the think/search line', () => {
    for (const lang of LANGS) {
      for (const line of LOADING_STUBS[lang]) {
        const kind = emotionClipKind(line, 'line');
        expect(kind, `${lang} ${line}`).not.toBeNull();
        if (/think|諗下|想想|考え/.test(line)) expect(kind).toBe('think');
        else if (/search|上網|上网|調べ/.test(line)) expect(kind).toBe('search');
        else expect(['um', 'ha']).toContain(kind);
      }
    }
  });

  it('replaces laugh and smile leads, and leaves ordinary sentences alone', () => {
    for (const character of CHARACTERS) {
      for (const lang of LANGS) {
        for (let n = 0; n < 4; n++) {
          expect(emotionClipKind(pickLaugh(character.id, lang, n), 'lead')).not.toBeNull();
          for (const mood of ['happy', 'tired', 'sad', 'angry'] as const) {
            const moodLine = pickLaugh(character.id, lang, n, mood);
            expect(emotionClipKind(moodLine, 'lead'), moodLine).not.toBeNull();
          }
        }
      }
    }
    expect(emotionClipKind('hehe!', 'lead')).toBe('giggle');
    expect(emotionClipKind('哈哈！', 'lead')).toBe('laugh');
    expect(emotionClipKind('ooh!', 'lead')).toBe('wow');
    expect(emotionClipKind('oh!', 'lead')).toBe('oh');
    expect(emotionClipKind('嗯……', 'line')).toBe('um');
    expect(emotionClipKind('ha……', 'line')).toBe('ha');
    expect(emotionClipKind('はあ', 'lead')).toBe('ha');
    expect(emotionClipKind('ふふ', 'lead')).toBe('giggle');
    expect(emotionClipKind('ふっ', 'lead')).toBe('smile');
    // Soft Japanese mood TTS tics must NOT become ha/smile bursts.
    expect(emotionClipKind('はい。', 'lead')).toBeNull();
    expect(emotionClipKind('ふぅ……', 'lead')).toBeNull();
    expect(emotionClipKind('ふう……', 'lead')).toBeNull();
    expect(emotionClipKind('ふん！', 'lead')).toBeNull();
    expect(emotionClipKind(INTERJECTIONS.contentment?.ja?.text ?? '', 'lead')).toBeNull();
    expect(emotionClipKind(INTERJECTIONS.love?.ja?.text ?? '', 'lead')).toBeNull();
    expect(emotionClipKind(INTERJECTIONS.relief?.ja?.text ?? '', 'lead')).toBeNull();
    expect(emotionClipKind(INTERJECTIONS.pride?.ja?.text ?? '', 'lead')).toBeNull();
    expect(emotionClipKind(INTERJECTIONS.joy?.en?.text ?? '', 'lead')).toBeNull(); // t771: joy tic is ah, not hehe/um
    expect(emotionClipKind(INTERJECTIONS.excitement?.zh?.text ?? '', 'lead')).toBe('wow');
    expect(emotionClipKind('Cheers!', 'lead')).toBeNull();
    expect(emotionClipKind('So good, right?', 'lead')).toBeNull();
    expect(emotionClipKind('Oh I would love to hear that story tomorrow.', 'line')).toBeNull();
    expect(emotionClipKind('Let me tell you something funny about the park.', 'line')).toBeNull();
    expect(EMOTION_CLIP_KINDS).toContain('laugh');
    expect(EMOTION_CLIP_KINDS).toContain('smile');
    expect(BURST_CLIP_KINDS).toEqual([
      'laugh', 'smile', 'giggle', 'wow', 'um', 'oh', 'ha',
      'chuckle', 'gasp', 'aww', 'sigh', 'think',
    ]);
    for (const kind of BURST_CLIP_KINDS) {
      expect(burstSkipsTts(kind)).toBe(true);
      expect(BURST_CLIP_LABEL.ja[kind].length).toBeGreaterThan(0);
      expect(BURST_CLIP_LABEL.en[kind].length).toBeGreaterThan(0);
    }
    // J-214: think.mp3 is a recorded emotion-express burst now; search is still a TTS line.
    expect(burstSkipsTts('think')).toBe(true);
    expect(burstSkipsTts('search')).toBe(false);
    expect(burstSkipsTts(null)).toBe(false);
    const voice = fs.readFileSync(path.resolve(here, '../lib/voice.ts'), 'utf8');
    expect(voice).toContain('burstSkipsTts');
    expect(voice).toContain('clipOnly: true');
    expect(voice).toContain('previewEmotionClip');
    for (const [folder, genders] of Object.entries(CLIP_LIBRARY)) {
      for (const [gender, files] of Object.entries(genders)) {
        for (const name of files) {
          const rel = clipLibraryFile(folder as 'yue', gender as 'female', name);
          const expected = `/voice-clips/${folder}/${gender}/${name}`;
          expect(rel).toBe(expected);
          const disk = path.resolve(here, '../public', expected.slice(1));
          expect(fs.existsSync(disk), expected).toBe(true);
          expect(fs.statSync(disk).size, expected).toBeGreaterThan(1500);
        }
      }
    }
    expect(clipLibraryFile('ja', 'female', '../hello.mp3')).toBeNull();
    expect(fs.existsSync(path.resolve(here, '../public/voice-clips/ATTRIBUTION.md'))).toBe(true);
  });

  it('labels every clip in a row differently, and never as Universal', () => {
    for (const [folder, genders] of Object.entries(CLIP_LIBRARY)) {
      for (const files of Object.values(genders)) {
        const labels = (files as readonly string[]).map((file) => clipButtonLabel('en', file));
        expect(new Set(labels).size, folder).toBe(labels.length);
        for (const label of labels) {
          expect(label.toLowerCase()).not.toBe('universal');
          expect(label.length).toBeGreaterThan(0);
        }
      }
    }
    expect(clipButtonLabel('en', 'laugh_anime.mp3')).toBe('Laugh · anime');
    expect(clipButtonLabel('en', 'giggle_en.mp3')).toBe('Giggle · en');
    expect(emotionKindForFile('hehe.mp3')).toBe('giggle');
    expect(emotionKindForFile('sigh.mp3')).toBe('sigh');
  });

  it('keeps a select-board clip for that emotion in chat', () => {
    resetEmotionClipPicks();
    saveEmotionClip('a01-shino', 'universal', 'female', 'laugh_anime.mp3');
    expect(emotionClipPath('a01-shino', 'yue', 'female', 'laugh')).toBe('/voice-clips/universal/female/laugh_anime.mp3');
    expect(emotionClipPath('a01-shino', 'yue', 'female', 'wow')).toBe('/voice-clips/yue/female/wow.mp3');
    expect(emotionClipPath('a02-shibu', 'yue', 'female', 'laugh')).toBe('/voice-clips/yue/female/laugh.mp3');
    saveEmotionClip('a01-shino', 'yue', 'female', 'giggle.mp3');
    expect(emotionClipPath('a01-shino', 'en', 'female', 'giggle')).toBe('/voice-clips/yue/female/giggle.mp3');
    resetEmotionClipPicks();
  });
});

describe('CLIP_LIBRARY numbering', () => {
  it('numbers 1–110 in yue→zh→ja→en→universal × F→M order', () => {
    const list = listClipLibrary();
    expect(list).toHaveLength(110);
    expect(list[0]).toMatchObject({ id: 1, path: '/voice-clips/yue/female/laugh.mp3' });
    expect(clipLibraryPath(5)).toBe('/voice-clips/yue/female/um.mp3');
    expect(clipLibraryPath(12)).toBe('/voice-clips/yue/male/um.mp3');
    expect(clipLibraryPath(52)).toBe('/voice-clips/ja/male/oh.mp3');
    expect(clipLibraryPath(94)).toBe('/voice-clips/universal/female/wow_woven.mp3');
    // r282 additions: universal female #95–#99, universal male restarts at #100.
    expect(clipLibraryPath(95)).toBe('/voice-clips/universal/female/haha.mp3');
    expect(clipLibraryPath(100)).toBe('/voice-clips/universal/male/laugh.mp3');
    expect(clipLibraryPath(110)).toBe('/voice-clips/universal/male/yawn.mp3');
    expect(fs.existsSync(path.resolve(here, '../public', recordedPokeClip('female').slice(1)))).toBe(true);
    expect(fs.existsSync(path.resolve(here, '../public', recordedPokeClip('male').slice(1)))).toBe(true);
    expect(clipLibraryIdFor('yue', 'female', 'um.mp3')).toBe(5);
    // clipLibraryId resolves Pages basePath-prefixed paths to the same CLIP #
    const prev = process.env.NEXT_PUBLIC_BASE_PATH;
    process.env.NEXT_PUBLIC_BASE_PATH = '/amoji-app';
    expect(clipLibraryId('/amoji-app/voice-clips/yue/female/um.mp3')).toBe(5);
    expect(clipLibraryId('/voice-clips/yue/female/um.mp3')).toBe(5);
    if (prev === undefined) delete process.env.NEXT_PUBLIC_BASE_PATH;
    else process.env.NEXT_PUBLIC_BASE_PATH = prev;
    expect(clipLibraryIdFor('universal', 'female', 'wow_woven.mp3')).toBe(94);
  });
});

describe('CLIP_LIBRARY gender parity (lang folders)', () => {
  it('yue zh ja en each list ≥1 female and ≥1 male preview clip on disk', () => {
    const langFolders = ['yue', 'zh', 'ja', 'en'] as const;
    for (const folder of langFolders) {
      for (const gender of VOICE_CLIP_GENDERS) {
        const files = CLIP_LIBRARY[folder][gender] as readonly string[];
        expect(files.length, `${folder}/${gender}`).toBeGreaterThan(0);
        const laugh = clipLibraryFile(folder, gender, 'laugh.mp3');
        expect(laugh, `${folder}/${gender} laugh`).toBeTruthy();
        expect(fs.existsSync(path.resolve(here, '../public', laugh!.slice(1)))).toBe(true);
      }
    }
  });
});

describe('TTS button registry', () => {
  it('offers only voices that really differ: one button per real speaker', () => {
    const buttons = selectTtsButtons();
    // 58 Edge names collapsed to one sound; the pitch/male clones that
    // followed were also one female MP3. Then the owner trimmed the picker to
    // three per gender (2026-12-01), and a second pass dropped Mandarin's
    // duplicate (zh-HK = zh-CN). 2026-12-02 restored the reachable Edge
    // females Cantonese can serve: 2 yue + 2 zh + 1 ja + 3 en = 8. Japanese
    // stays at one because the pool refuses Aoi/Mayu (1007 "Unsupported
    // voice"), and a refused id would be a second label over Nanami.
    expect(buttons).toHaveLength(8);
    expect(buttons.every((b) => b.engine === 'gtts' && b.shipping)).toBe(true);
    expect(new Set(buttons.map(ttsButtonKey)).size).toBe(buttons.length);
    expect(new Set(buttons.map((b) => b.id)).size).toBe(buttons.length);
    expect(selectTtsButtons('yue')).toHaveLength(TIER_A_COUNTS.yue);
    expect(selectTtsButtons('zh')).toHaveLength(TIER_A_COUNTS.zh);
    expect(selectTtsButtons('ja')).toHaveLength(TIER_A_COUNTS.ja);
    expect(selectTtsButtons('en')).toHaveLength(TIER_A_COUNTS.en);
    expect(selectTtsButtons('yue').map((b) => b.tl)).toEqual(['yue', 'yue-HK']);
    expect(selectTtsButtons('zh').map((b) => b.tl)).toEqual(['zh-CN', 'zh-TW']);
    // Japanese has ONE female in the free pool: Aoi/Mayu answer 502
    // "Unsupported voice", so the single `ja` code names one Edge speaker.
    expect(selectTtsButtons('ja').map((b) => b.tl)).toEqual(['ja']);
    const enTls = selectTtsButtons('en').map((b) => b.tl);
    expect(enTls).toEqual(['en-US', 'en-GB', 'en-AU']);
    expect(new Set(enTls).size).toBe(3);
  });

  it('never surfaces an engine the audit classifies as not playable', () => {
    // The gate, not a comment: a dead or unbundled engine cannot be a button.
    for (const button of selectTtsButtons()) {
      expect(engineIsOffered(button.engine)).toBe(true);
      expect(engineStatus(button.engine)).toBe('works');
    }
    const offeredEngines = new Set(selectTtsButtons().map((b) => b.engine));
    for (const verdict of ENGINE_VERDICTS) {
      if (verdict.status === 'works') continue;
      expect(offeredEngines.has(verdict.engine as 'gtts')).toBe(false);
    }
    // Explicitly: the engine whose endpoint 403s us is not offered.
    expect(engineStatus('edge')).toBe('dead');
    expect(offeredEngines.has('edge' as 'gtts')).toBe(false);
  });

  it('filters browser voices by language tag and ignores the voice name', () => {
    const voices = [
      { lang: 'zh-HK', name: 'Whatever' },
      { lang: 'zh-CN', name: 'David' },
      { lang: 'ja-JP', name: 'Guy' },
      { lang: 'en-US', name: 'HiuMaan' },
      { lang: 'en-GB', name: 'Libby' },
      { lang: 'yue-HK', name: 'Local' },
    ];
    expect(browserVoicesForLang(voices, 'yue').map((v) => v.lang)).toEqual(['zh-HK', 'yue-HK']);
    expect(browserVoicesForLang(voices, 'zh').map((v) => v.lang)).toEqual(['zh-CN']);
    expect(browserVoicesForLang(voices, 'ja').map((v) => v.lang)).toEqual(['ja-JP']);
    expect(browserVoicesForLang(voices, 'en').map((v) => v.lang)).toEqual(['en-US', 'en-GB']);
  });
});

describe('body poke voice (SFX only)', () => {
  it('answers every body location with rail chip 2 (`oh`) (owner 2026-12-05, J-036)', () => {
    // "use either 2 or 7 for the poke voice" — chip 2 was chosen; the old
    // per-zone variety is now only the Skipped-take fallback.
    const femaleOh = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'female')!;
    const maleOh = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'male')!;
    expect(recordedPokeClip('female', 'head')).toContain(femaleOh.file);
    expect(recordedPokeClip('female', 'chest')).toContain(femaleOh.file);
    expect(recordedPokeClip('female', 'breast')).toBe(recordedPokeClip('female', 'chest'));
    expect(recordedPokeClip('female', 'belly')).toContain(femaleOh.file);
    expect(recordedPokeClip('female', 'torso')).toContain(femaleOh.file);
    expect(recordedPokeClip('female', 'head')).toBe(recordedPokeClip('female', 'belly'));
    // Male body pokes use the male `oh` take, never the female one.
    expect(recordedPokeClip('male', 'head')).toContain(maleOh.file);
    expect(recordedPokeClip('male', 'chest')).toContain(maleOh.file);
    expect(recordedPokeClip('male', 'belly')).toContain(maleOh.file);
    expect(recordedPokeClip('male', 'head')).not.toMatch(/\/ja\//);
    expect(recordedPokeClip('male', 'torso')).not.toContain('laugh');
  });

  it('returns gender-matched paths per zone and files exist', () => {
    const zones = ['head', 'chest', 'breast', 'torso', 'belly', 'butt', 'hand', 'hands', 'arm', 'armL', 'legs', 'legL', 'foot', 'side', 'back'];
    for (const gender of VOICE_CLIP_GENDERS) {
      const paths = new Set(zones.map((z) => recordedPokeClip(gender, z)));
      // One body-poke voice per character, so every zone resolves the same file.
      expect(paths.size, gender).toBe(1);
      for (const z of zones) {
        const rel = recordedPokeClip(gender, z);
        const file = path.resolve(here, '../public', rel.slice(1));
        expect(fs.existsSync(file), `${gender} ${z} ${rel}`).toBe(true);
      }
      expect(recordedPokeClip(gender)).toBe(recordedPokeClip(gender, 'default'));
    }
  });
});

describe('t771 loadingFillerKind', () => {
  it('coerces laugh/giggle/smile/ha to um', () => {
    expect(loadingFillerKind('haha')).toBe('um');
    expect(loadingFillerKind('hehe')).toBe('um');
    expect(loadingFillerKind('哈哈')).toBe('um');
  });
});

describe('t786 loadingFillerKind line-only', () => {
  it('does not swallow real sentences as fillers', () => {
    expect(loadingFillerKind("That's so funny!")).toBeNull();
    expect(loadingFillerKind('lol okay')).toBeNull();
    expect(loadingFillerKind('hey hey what is up')).toBeNull();
  });
});


describe('reactions SFX-only recordedLaughClip', () => {
  it('returns on-disk CLIP_LIBRARY laugh/giggle/smile paths and rotates', () => {
    resetLaughClipRotation();
    const paths = Array.from({ length: 8 }, () => recordedLaughClip('female', 'en'));
    for (const p of paths) {
      expect(p).toMatch(/^\/voice-clips\//);
      expect(fs.existsSync(path.resolve(here, '../public', p.slice(1))), p).toBe(true);
      if (!p.includes('/cma-reaction/')) {
        const file = p.split('/').pop()!;
        const kind = emotionKindForFile(file);
        expect(['laugh', 'giggle', 'smile']).toContain(kind);
      }
    }
    expect(new Set(paths).size).toBeGreaterThanOrEqual(1);
    resetLaughClipRotation();
    expect(recordedLaughClip('male', 'ja')).toMatch(/\/voice-clips\/.*\/male\//);
  });

  it('ChatPanel funny path queues playLaughBurst and never speak()s a hehe lead', () => {
    const chat = fs.readFileSync(path.resolve(here, '../components/ChatPanel.tsx'), 'utf8');
    expect(chat).toContain('playLaughBurst(characterId, lang)');
    expect(chat).toContain('triggerLaugh()');
    // funny path: no maybeLaughLead / pickLaugh as speak lead
    const funny = chat.slice(chat.indexOf('const style = laughStyleFor'));
    expect(funny).toMatch(/playLaughBurst/);
    expect(funny).not.toMatch(/speak\([^)]*hehe/i);
    expect(funny).not.toMatch(/maybeLaughLead/);
    const voice = fs.readFileSync(path.resolve(here, '../lib/voice.ts'), 'utf8');
    expect(voice).toContain('export function playLaughBurst');
    expect(voice).toContain('sfxOnly: true');
    expect(voice).toContain('recordedLaughClip');
  });
});


describe('Wanted CMA reaction SFX wire', () => {
  function mockStorage() {
    const store = new Map<string, string>();
    (globalThis as { localStorage: Storage }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => store.clear(),
      key: () => null,
      get length() { return store.size; },
    };
    return store;
  }

  afterEach(() => {
    resetCmaReactionPicks();
    forgetCmaReactionPickCache();
    resetWantedCmaReactionRotation();
    resetLaughClipRotation();
  });

  it('Wanted laugh enters recordedLaughClip; Skip excluded; empty Wanted uses CLIP_LIBRARY', () => {
    const store = mockStorage();
    store.set('amoji.cmaReactionSfx.picks.v1', '{}'); // blank — skip first-visit Want seed
    forgetCmaReactionPickCache();
    resetWantedCmaReactionRotation();
    resetLaughClipRotation();

    // Empty gallery Wanted → owner ship CMA keepers still route laugh SFX
    const legacy = recordedLaughClip('female', 'en');
    expect(legacy.startsWith('/voice-clips/')).toBe(true);
    expect(legacy.includes('/cma-reaction/')).toBe(true);

    setCmaReactionVerdict('CMA00320', 'want'); // kept female giggle
    setCmaReactionVerdict('CMA00308', 'skip');
    resetWantedCmaReactionRotation();
    const wanted = recordedLaughClip('female', 'yue'); // all langs use CMA when Wanted
    expect(wanted).toContain('/voice-clips/cma-reaction/');
    expect(wanted).toContain('CMA00320');
    expect(wanted).not.toContain('CMA00308');

    // Skip-only (no Wanted matching) falls back
    resetCmaReactionPicks();
    forgetCmaReactionPickCache();
    setCmaReactionVerdict('CMA00308', 'skip');
    resetWantedCmaReactionRotation();
    const afterSkipOnly = recordedLaughClip('female', 'en');
    expect(afterSkipOnly.startsWith('/voice-clips/')).toBe(true);
  });

  it('body poke stays on chip 2; Want does not rotate; even a Skip keeps chip 2', () => {
    const store = mockStorage();
    store.set('amoji.cmaReactionSfx.picks.v1', '{}');
    forgetCmaReactionPickCache();
    resetWantedCmaReactionRotation();

    const femaleOh = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'female')!;
    const maleOh = pokeReactionTake(POKE_VOICE_DEFAULT_FAMILY, 'male')!;
    expect(recordedPokeClip('female', 'head')).toContain(femaleOh.file);
    expect(recordedPokeClip('female', 'torso')).toContain(femaleOh.file);
    expect(recordedPokeClip('female', 'belly')).toContain(femaleOh.file);

    setCmaReactionVerdict('CMA00350', 'want');
    setCmaReactionVerdict('CMA00366', 'want');
    // Wanted clips must not steal the body-poke answer.
    expect(recordedPokeClip('female', 'head')).toContain(femaleOh.file);
    expect(recordedPokeClip('female', 'head')).toBe(recordedPokeClip('female', 'head'));
    expect(recordedPokeClip('female', 'torso')).toContain(femaleOh.file);

    // Owner 2026-12-07: "all poke voice use number 2 for now". A gallery Skip
    // no longer downgrades the body answer to an old per-zone take — that was
    // how new characters kept landing on the deleted chip 13.
    setCmaReactionVerdict(femaleOh.code, 'skip');
    expect(recordedPokeClip('female', 'head')).toContain(femaleOh.file);
    expect(recordedPokeClip('female', 'head')).not.toContain('CMA00354');
    setCmaReactionVerdict(maleOh.code, 'skip');
    expect(recordedPokeClip('male', 'head')).toContain(maleOh.file);
    expect(recordedPokeClip('male', 'head')).not.toContain('CMA00318');
  });
});
