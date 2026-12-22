/**
 * J-189 — iPhone caption stays the owner's words; eye colour, favourite,
 * and commercial-song asks answer locally; waiting lines are baked MP3s.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { restoreYueHeardCaption } from '../lib/yue-heard-caption';
import { characterLookFor, characterLookPrompt, MAYU_ID } from '../lib/character-look';
import {
  isCommercialSongAsk,
  isEyeColorAsk,
  isFavoriteStarAsk,
  serveCompanionLocalTurn,
} from '../lib/companion-local-asks';
import { listWaitingClipPaths, waitingClipForSpokenLine, waitingClipPath } from '../lib/waiting-clips';
import { WAITING_BANKS } from '../lib/waiting-phase';
import { isLoadingCaptionLine } from '../lib/chat-turn-log';
import { planTools } from '../lib/live-tools';
import { commitHeardCaption } from '../lib/caption-commit';
import { transcriptFromJson } from '../lib/speech-to-text';
import { COMPANION_MODALITY_RULES } from '../lib/self-modality';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('J-189 heard caption restore', () => {
  it('restores the owner Cantonese asks Whisper turned into Mandarin', () => {
    expect(transcriptFromJson({ text: '你的眼睛是什么颜色?' })).toBe('你的眼睛是什么颜色?');
    expect(restoreYueHeardCaption('你的眼睛是什么颜色?', 'yue')).toBe('你隻眼係咩顏色？');
    expect(restoreYueHeardCaption('你的眼睛是什麼顏色?', 'yue')).toBe('你隻眼係咩顏色？');
    expect(restoreYueHeardCaption('你喜欢哪个明星或者歌手?', 'yue')).toBe('你有冇喜歡邊個明星或者歌手？');
    expect(restoreYueHeardCaption('你有没有喜欢哪个明星或者歌手?', 'yue')).toBe('你有冇喜歡邊個明星或者歌手？');
  });

  it('does not rewrite typed Mandarin, English, or already-Cantonese captions', () => {
    expect(restoreYueHeardCaption('你喜欢哪个明星或者歌手?', 'zh')).toBe('你喜欢哪个明星或者歌手?');
    expect(restoreYueHeardCaption('你的眼睛是什么颜色?', 'zh')).toBe('你的眼睛是什么颜色?');
    expect(restoreYueHeardCaption('What colour are your eyes?', 'yue')).toBe('What colour are your eyes?');
    expect(restoreYueHeardCaption('你隻眼係咩顏色？', 'yue')).toBe('你隻眼係咩顏色？');
    // J-198: Whisper's Mandarin weather rewrite is restored to spoken Cantonese.
    expect(restoreYueHeardCaption('今天天气怎么样?', 'yue')).toBe('今日天氣點樣？');
    expect(commitHeardCaption('你喜欢哪个明星或者歌手?')).toBe('你喜欢哪个明星或者歌手?');
    expect(commitHeardCaption('你的眼睛是什么颜色?')).toBe('你的眼睛是什么颜色?');
  });

  it('wires restore on the heard STT paths only', () => {
    expect(read('lib/speech-to-text.ts')).toContain('restoreYueHeardCaption(text, opts.lang)');
    expect(read('lib/listen.ts')).toContain('restoreYueHeardCaption(finalText, lang)');
    expect(read('lib/caption-commit.ts')).not.toContain('restoreYueHeardCaption');
    expect(read('components/ChatPanel.tsx')).toContain('serveCompanionLocalTurn');
  });
});

describe('J-189 local companion answers', () => {
  it('answers Mayu eye colour as blue in the selected language', () => {
    expect(isEyeColorAsk('你隻眼係咩顏色？')).toBe(true);
    expect(isEyeColorAsk('你的眼睛是什么颜色?')).toBe(true);
    expect(characterLookFor(MAYU_ID)?.eyes?.yue).toBe('藍色');
    expect(characterLookPrompt(MAYU_ID, 'yue')).toMatch(/blue eyes/);
    expect(
      serveCompanionLocalTurn({ text: '你隻眼係咩顏色？', lang: 'yue', characterId: MAYU_ID })?.line,
    ).toBe('我對眼係藍色。');
    expect(
      serveCompanionLocalTurn({ text: '你的眼睛是什么颜色?', lang: 'yue', characterId: MAYU_ID })?.line,
    ).toBe('我對眼係藍色。');
    expect(
      serveCompanionLocalTurn({ text: 'What colour are your eyes?', lang: 'en', characterId: MAYU_ID })?.line,
    ).toBe('My eyes are blue.');
    expect(
      serveCompanionLocalTurn({ text: '你的眼睛是什麼顏色？', lang: 'zh', characterId: MAYU_ID })?.line,
    ).toBe('我的眼睛是藍色。');
    expect(characterLookFor('a01-shino')?.eyes).toBeUndefined();
    expect(read('lib/character-look.ts')).not.toMatch(/bust|cup size|胸圍|三圍/i);
    expect(COMPANION_MODALITY_RULES).toContain('Never say you have no eyes');
  });

  it('answers a favourite-star ask without stalling', () => {
    expect(isFavoriteStarAsk('你有冇喜歡邊個明星或者歌手呀？')).toBe(true);
    const turn = serveCompanionLocalTurn({
      text: '你有冇喜歡邊個明星或者歌手呀？',
      lang: 'yue',
      characterId: MAYU_ID,
    });
    expect(turn?.kind).toBe('favorite');
    expect(turn?.line.length).toBeGreaterThan(4);
    expect(planTools('你有冇喜歡邊個明星或者歌手呀？').searchQuery).toBeUndefined();
    expect(planTools('你喜欢哪个明星或者歌手?').searchQuery).toBeUndefined();
    expect(planTools('你隻眼係咩顏色？').searchQuery).toBeUndefined();
  });

  it('refuses a commercial Michael Jackson play and offers a library ditty', () => {
    const ask = '可不可以帮我播Michael Jackson 的歌呀?';
    expect(isCommercialSongAsk(ask)).toBe(true);
    const turn = serveCompanionLocalTurn({ text: ask, lang: 'yue', characterId: MAYU_ID });
    expect(turn?.kind).toBe('commercial-song');
    expect(turn?.line).toMatch(/播唔到|不能播|cannot play|再生できません/);
    expect(turn?.line.toLowerCase()).not.toContain('michael jackson');
    // Chinese transliterations of the artist must be refused locally too.
    const zhAsk = '可唔可以播米高積遜嘅歌呀？';
    expect(isCommercialSongAsk(zhAsk)).toBe(true);
    const zhTurn = serveCompanionLocalTurn({ text: zhAsk, lang: 'yue', characterId: MAYU_ID });
    expect(zhTurn?.kind).toBe('commercial-song');
    expect(zhTurn?.line).toMatch(/播唔到/);
    expect(zhTurn?.line).toMatch(/原創歌/);
    expect(isCommercialSongAsk('可以播迈克尔杰克逊的歌吗？')).toBe(true);
  });
});

describe('J-189 waiting clips and load hold', () => {
  it('maps every waiting bank line to a short/medium/long clip path', () => {
    for (const action of ['search', 'think'] as const) {
      for (const locale of ['en', 'yue', 'zh', 'ja'] as const) {
        WAITING_BANKS[action][locale].forEach((variants, stage) => {
          variants.forEach((line, variant) => {
            const clip = waitingClipForSpokenLine(locale, 'a274-maidswimsuitcosplay', line);
            expect(clip?.file).toBe(waitingClipPath(locale, 'female', action, stage, variant));
            expect(isLoadingCaptionLine(line)).toBe(true);
          });
        });
      }
    }
    expect(waitingClipPath('yue', 'female', 'think', 0, 0)).toContain('think-short-0.mp3');
    expect(waitingClipPath('yue', 'female', 'think', 1, 0)).toContain('think-medium-0.mp3');
    expect(waitingClipPath('yue', 'female', 'think', 2, 0)).toContain('think-long-0.mp3');
    expect(listWaitingClipPaths('yue', 'female').length).toBeGreaterThan(20);
  });

  it('ships the baked MP3s the room preloads', () => {
    for (const gender of ['female', 'male'] as const) {
      for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
        for (const rel of listWaitingClipPaths(lang, gender)) {
          const file = path.join(ROOT, 'public', rel.replace(/^\//, ''));
          expect(fs.existsSync(file), rel).toBe(true);
          expect(fs.statSync(file).size, rel).toBeGreaterThan(800);
        }
      }
    }
  });

  it('plays baked clips, leaves background sound off during load, and never asks the LLM for wait lines', () => {
    const voice = read('lib/voice.ts');
    const panel = read('components/ChatPanel.tsx');
    const waitFnStart = voice.indexOf('function enqueueWaitingLine');
    const waitFnEnd = voice.indexOf('\nfunction waitingPhase', waitFnStart);
    const waitFn = voice.slice(waitFnStart, waitFnEnd);
    expect(waitFnStart).toBeGreaterThan(-1);
    expect(waitFn).toContain('playVoiceClip(');
    expect(waitFn).not.toContain('enqueueSpeechJob');
    expect(panel).toContain('preloadWaitingClips(lang, characterId)');
    // Owner 2026-12-21: background sound is OFF by default. Loading must not
    // hold/release the ambient bed at all — there is no bed to toggle.
    expect(panel).not.toContain('holdAmbientForLoad()');
    expect(panel).not.toContain('releaseAmbientLoadHold()');
    expect(read('lib/sfx.ts')).not.toContain('ambientHeldByLoad');
  });
});
