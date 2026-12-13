/**
 * OWNER 2026-12-13 (J-133) — the song-request refusal.
 *
 * He asked a character for a second song:
 *
 *   him:  「首歌可唔可以唱第二首歌」
 *   her:  「唔好意思，我只能夠用文字同你傾偈，冇能力唱歌。」
 *
 * He then confirmed the product already has the feature — 「actually we already
 * have the play song or music functions, for long time lready」 — and chose the
 * flow meaning the request must go to the EXISTING player.
 *
 * Three defects, three guards:
 *   1. the phrasing never reached the router (「唱第二首歌」 matches none of
 *      唱歌 / 唱首歌 / 唱一首), so the turn went to the model;
 *   2. a repeat ask could reseed onto the same track, so "the second song"
 *      played the first one again;
 *   3. the prompt never told her she sings and plays music, and the capability
 *      guard did not recognise 「只能夠用文字…冇能力唱歌」, so the refusal shipped.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  musicAskCannotPlayLine,
  nextMusicAskSeed,
  nextSingDitty,
  nextSongPick,
  resetMusicAskRotation,
  resetSingDittyRotation,
  resolveMusicAsk,
  songRotationExhausted,
} from '../lib/music-ask';
import { railFailedNote, railFallbackNote } from '../lib/music-rail-text';
import { pickOwnerStreamTrack, resetOwnerPerfPicks } from '../lib/owner-perf-picks';
import { CHARACTER_SONGS } from '../lib/songs';
import { COMPANION_MODALITY_RULES, deniesOwnVoice, MODALITY_STRICT_APPENDIX } from '../lib/self-modality';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LANGS = ['en', 'yue', 'zh', 'ja'] as const;

afterEach(() => {
  resetMusicAskRotation();
  resetSingDittyRotation();
  resetOwnerPerfPicks();
});

describe('asking for a song routes to the player, not a refusal', () => {
  it('recognises the owner\'s Cantonese line 「首歌可唔可以唱第二首歌」', () => {
    const ask = resolveMusicAsk('首歌可唔可以唱第二首歌');
    expect(ask.matched).toBe(true);
    expect(ask.mode).toBe('random');
    expect(ask.kind).toBe('song');
  });

  it('recognises "another song" in Cantonese, Mandarin, English and Japanese', () => {
    const cases: Array<[string, string]> = [
      ['唱多首歌', 'yue/zh "one more song"'],
      ['唱第二首歌', 'yue/zh "the second song"'],
      ['再唱一首啦', 'yue/zh "sing one again"'],
      ['唱另一首歌', 'yue/zh "a different song"'],
      ['換首歌啦', 'yue "change the song"'],
      ['sing a second song', 'en "a second song"'],
      ['can you sing another song?', 'en "another song"'],
      ['sing one more song', 'en "one more song"'],
      ['もう一曲歌って', 'ja "another song"'],
      ['別の歌を歌って', 'ja "a different song"'],
    ];
    for (const [line, label] of cases) {
      const ask = resolveMusicAsk(line);
      expect(ask.matched, `${label}: ${line}`).toBe(true);
      expect(ask.mode, `${label}: ${line}`).toBe('random');
      expect(ask.kind, `${label}: ${line}`).toBe('song');
    }
  });

  it('keeps plain chat and listen asks unchanged', () => {
    // A listen ask stays listening (owner 2026-12-07), not singing.
    expect(resolveMusicAsk('聽首歌')).toMatchObject({ kind: 'music', matched: true });
    expect(resolveMusicAsk('listen to a song')).toMatchObject({ kind: 'music' });
    // Not every sentence with 唱 is a request.
    expect(resolveMusicAsk('你好嗎')).toMatchObject({ matched: false });
    expect(resolveMusicAsk("what's the weather")).toMatchObject({ matched: false });
  });
});

describe('a repeated song ask plays a different track', () => {
  it('never returns the song that just played (male companion, two recordings)', () => {
    resetOwnerPerfPicks();
    const first = nextSongPick({ gender: 'male', previousId: null, seed: 0 });
    expect(first?.clipId, 'an owner pick still opens the session').toBeTruthy();
    const second = nextSongPick({ gender: 'male', previousId: first!.clipId, seed: 0 });
    expect(second?.clipId).toBeTruthy();
    expect(second!.clipId).not.toBe(first!.clipId);
  });

  it('keeps the companion\'s own voice — the next song is never the other gender', () => {
    // The owner's ship-set holds ONE female song and TWO male ones, so a female
    // companion cannot rotate to a second RECORDING. The rule must hold anyway:
    // never borrow the other gender's clip (Bible rule 3, owner report R10).
    resetOwnerPerfPicks();
    const female = nextSongPick({ gender: 'female', previousId: null, seed: 0 })!;
    const femaleAgain = nextSongPick({ gender: 'female', previousId: female.clipId, seed: 0 })!;
    expect(female.clipId).toBe('sing-f-soave-long');
    // Exhausted: no second female recording exists, and we do not pretend one does.
    expect(femaleAgain.clipId).toBe(female.clipId);
    expect(songRotationExhausted({ gender: 'female', previousId: female.clipId })).toBe(true);
    const male = nextSongPick({ gender: 'male', previousId: null, seed: 0 })!;
    expect(songRotationExhausted({ gender: 'male', previousId: male.clipId })).toBe(false);
  });

  it('sings a different ditty when the voice has no second recording', () => {
    // J-133: the second 「唱第二首歌」 for a female companion is a fresh original
    // ditty sung live in her own voice — never the same couplet twice, never a
    // man's vocal clip, never a refusal.
    resetSingDittyRotation();
    const a = nextSingDitty('juno', 'yue');
    const b = nextSingDitty('juno', 'yue');
    const c = nextSingDitty('juno', 'yue');
    expect(a.index).toBe(0);
    expect(a.lyrics.length).toBeGreaterThan(0);
    expect(b.lyrics.join(' ')).not.toBe(a.lyrics.join(' '));
    expect(c.lyrics.join(' ')).not.toBe(b.lyrics.join(' '));
    // Her own signature song opens the fallback — it is really hers.
    expect(a.lyrics).toEqual(CHARACTER_SONGS.juno!.yue);
    // Every language is stocked, so a Cantonese/Japanese ask is never empty.
    for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
      resetSingDittyRotation();
      for (let i = 0; i < 4; i += 1) {
        const d = nextSingDitty('mochi', lang);
        expect(d.lyrics.length, `${lang} ditty ${i}`).toBeGreaterThan(0);
        expect(d.line.trim().length).toBeGreaterThan(0);
      }
    }
    // Two companions do not open the shared bank on the same couplet.
    resetSingDittyRotation();
    const junoSecond = [nextSingDitty('juno', 'en'), nextSingDitty('juno', 'en')][1]!;
    resetSingDittyRotation();
    const alanSecond = [nextSingDitty('alan', 'en'), nextSingDitty('alan', 'en')][1]!;
    expect(junoSecond.lyrics.join(' ')).not.toBe(alanSecond.lyrics.join(' '));
  });

  it('the honest second-song intro never denies the ability', () => {
    resetSingDittyRotation();
    for (const lang of LANGS) {
      const ditty = nextSingDitty('mochi', lang);
      expect(ditty.line.trim().length, lang).toBeGreaterThan(0);
      expect(deniesOwnVoice(ditty.line), `${lang}: ${ditty.line}`).toBe(false);
      expect(ditty.line).not.toMatch(/冇能力|唔識唱|不能唱|can'?t sing|cannot sing|歌えません/i);
      expect(ditty.line).not.toMatch(/only (?:text|chat)/i);
    }
  });

  it('advances the stream bed seed for consecutive music asks', () => {
    resetOwnerPerfPicks();
    const a = nextMusicAskSeed('music', 3);
    const b = nextMusicAskSeed('music', 3);
    const c = nextMusicAskSeed('music', 3);
    expect(b).toBe(a + 1);
    expect(c).toBe(b + 1);
    // Adjacent indexes resolve to different owner beds, not the same one again.
    const trackA = pickOwnerStreamTrack(undefined, a);
    const trackB = pickOwnerStreamTrack(undefined, b);
    expect(trackA?.id).toBeTruthy();
    expect(trackB?.id).not.toBe(trackA?.id);
    // Song asks keep their own counter, so a dance ask cannot consume it.
    const before = nextMusicAskSeed('song', 9);
    nextMusicAskSeed('music', 9);
    nextMusicAskSeed('music', 9);
    expect(nextMusicAskSeed('song', 9)).toBe(before + 1);
  });
});

describe('a genuine playback failure is honest and never an ability denial', () => {
  it('names the player in all four languages', () => {
    const en = musicAskCannotPlayLine('en');
    expect(en).toMatch(/player/i);
    expect(en).toMatch(/nothing is playing/i);
    expect(musicAskCannotPlayLine('yue')).toContain('播放器');
    expect(musicAskCannotPlayLine('zh')).toContain('播放器');
    expect(musicAskCannotPlayLine('ja')).toContain('プレーヤー');
    expect(musicAskCannotPlayLine('fr')).toBe(en); // unknown → English, never empty
  });

  it('never claims she cannot sing or play music', () => {
    const lines = [
      ...LANGS.map((lang) => musicAskCannotPlayLine(lang)),
      ...LANGS.map((lang) => railFailedNote(lang)),
      ...LANGS.map((lang) => railFallbackNote(lang, 'bed')),
    ];
    for (const line of lines) {
      expect(deniesOwnVoice(line), line).toBe(false);
      expect(line, line).not.toMatch(/冇能力|唔識唱|不能唱|can'?t sing|cannot sing|歌えません/i);
    }
  });

  it('is wired into the chat ask path, with the repeat guard', () => {
    const panel = fs.readFileSync(path.join(ROOT, 'components/ChatPanel.tsx'), 'utf8');
    expect(panel).toContain('musicAskCannotPlayLine');
    expect(panel).toContain('nextSongPick');
    expect(panel).toContain('nextMusicAskSeed');
    expect(panel).toContain('lastSongClipIdRef');
    // Exhausted voice pool: she sings a different ditty, live, in her own voice.
    expect(panel).toContain('songRotationExhausted');
    expect(panel).toContain('nextSingDitty');
    expect(panel).toContain('sing(sung, characterId, lang)');
    // The chat ask must surface a dead bed like a rail tap does.
    expect(panel).toMatch(/musicRailTapAtRef\.current = Date\.now\(\)/);
  });
});

describe('she is told the truth about singing, and the refusal is caught', () => {
  it('the prompt states that she sings and plays music', () => {
    expect(COMPANION_MODALITY_RULES).toMatch(/YOU SING AND PLAY MUSIC/);
    expect(COMPANION_MODALITY_RULES).toContain('我冇能力唱歌');
    expect(MODALITY_STRICT_APPENDIX).toContain('cannot sing');
  });

  it('catches the exact refusal he heard', () => {
    expect(deniesOwnVoice('唔好意思，我只能夠用文字同你傾偈，冇能力唱歌。')).toBe(true);
    expect(deniesOwnVoice('對唔住，我冇能力唱歌呀。')).toBe(true);
    expect(deniesOwnVoice('I cannot sing, I can only chat with you.')).toBe(true);
    expect(deniesOwnVoice('ごめんね、歌えません。')).toBe(true);
  });

  it('leaves ordinary lines and honest limits alone', () => {
    for (const line of [
      '我而家唱畀你聽呀。',
      '呢個而家播唔到，我換第二首畀你。',
      '我唔識煮飯呀。',
      '我冇鏡頭，睇唔到你個樣。',
      'I will sing the next one for you.',
    ]) {
      expect(deniesOwnVoice(line), line).toBe(false);
    }
  });
});
