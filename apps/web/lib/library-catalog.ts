// Snapshot of every companion library item the product can serve.
// library.html is generated from this catalog so Pixel can see, read, and
// open the same banks the chips use. Companion text only — no secrets.

import { fitAssistantReply } from './spoken-lang';
import {
  CLASSIC_FAIRY_TALES,
  formatTaleForSpeech,
  type TaleLengthTier,
} from './classic-fairy-tales';
import { listCompanionLibraryItems } from './companion-libraries';
import { BOOK_RECOMMENDATIONS, bookBlurbFor } from './book-recommendations';
import { JOKE_BANK, JOKE_LONG, JOKE_MEDIUM, type JokeLang } from './joke-bank';
import type { LibraryLength } from './library-length';
import { musicClipLength } from './music-library';
import { PERFORMANCE_CLIPS } from './performance-clips';
import { STREAM_TRACKS } from './music-catalog';
import { JAMENDO_CURATED_TRACKS, jamendoStreamUrl } from './music-stream-catalog';
import {
  INCOMPETECH_TRACKS,
  incompetechAttribution,
  incompetechStreamUrl,
} from './music-stream-providers';
import { CHARACTER_SONGS, DUETS, SONGS, SONGS_LONG, SONGS_MEDIUM, type SongLang } from './songs';
import { LOADING_LONG_STUBS, LOADING_MEDIUM_STUBS, LOADING_MOOD_STUBS, LOADING_STUBS } from './thinking-lines';
import { WAITING_BANKS } from './waiting-phase';

export type LibraryLang = 'yue' | 'zh' | 'ja' | 'en' | 'any';
export type LibraryType =
  | 'story'
  | 'joke'
  | 'song'
  | 'music'
  | 'tip'
  | 'funFact'
  | 'funScience'
  | 'poem'
  | 'personalTalk'
  | 'secretTalk'
  | 'eat'
  | 'jog'
  | 'piano'
  | 'violin'
  | 'chat'
  | 'learn'
  | 'recipe'
  | 'trip'
  | 'book'
  | 'waiting'
  | 'loading';

export type LibraryCatalogItem = {
  id: string;
  type: LibraryType;
  lang: LibraryLang;
  length: LibraryLength;
  /** Spoken / declared length when it differs from the short|medium|long filter. */
  lengthLabel: string;
  title: string;
  body: string;
  license: string;
  origin: string;
  credit: string;
  sourceUrl?: string;
  audioUrl?: string;
};

const LANGS = ['yue', 'zh', 'ja', 'en'] as const;

function spokenZh(lang: string, text: string): string {
  // Both Traditional Chinese and Hong Kong Cantonese must display in
  // Traditional script with Hong Kong word forms in the catalog.
  if (lang === 'zh' || lang === 'yue') return fitAssistantReply(text, 'zh');
  return text;
}

export { spokenZh };

function taleFilterLength(tier: TaleLengthTier): LibraryLength {
  if (tier === 'short' || tier === 'medium') return tier;
  return 'long';
}

function streamLength(durationMs: number | null | undefined): LibraryLength {
  if (durationMs == null || durationMs <= 0) return 'long';
  return musicClipLength(durationMs);
}

function joinSong(lines: readonly string[]): string {
  return lines.join('\n');
}

function clipAudioUrl(file: string): string {
  if (/^https?:\/\//i.test(file)) return file;
  return file.replace(/^\//, '');
}

export function collectLibraryCatalog(): LibraryCatalogItem[] {
  const items: LibraryCatalogItem[] = [];

  for (const tale of CLASSIC_FAIRY_TALES) {
    for (const lang of LANGS) {
      const title = spokenZh(lang, tale.title[lang] ?? tale.title.en);
      const body = spokenZh(lang, formatTaleForSpeech(tale, lang));
      items.push({
        id: `story:${tale.ownerCode ?? tale.id}:${lang}`,
        type: 'story',
        lang,
        length: taleFilterLength(tale.length),
        lengthLabel: tale.length,
        title,
        body,
        license: 'public-domain',
        origin: `${tale.author} · ${tale.credit}`,
        credit: tale.credit,
        sourceUrl: tale.sourceUrl,
      });
    }
  }

  const jokeBanks: Array<{ length: LibraryLength; bank: Record<JokeLang, readonly string[]> }> = [
    { length: 'short', bank: JOKE_BANK },
    { length: 'medium', bank: JOKE_MEDIUM },
    { length: 'long', bank: JOKE_LONG },
  ];
  for (const { length, bank } of jokeBanks) {
    for (const lang of LANGS) {
      bank[lang].forEach((joke, index) => {
        const body = spokenZh(lang, joke);
        items.push({
          id: `joke:${lang}:${length}:${index + 1}`,
          type: 'joke',
          lang,
          length,
          lengthLabel: length,
          title: `${lang} ${length} joke ${index + 1}`,
          body,
          license: 'original',
          origin: 'original companion joke bank',
          credit: 'amoji original',
        });
      });
    }
  }

  const songBanks: Array<{
    kind: string;
    length: LibraryLength;
    bank: Record<SongLang, string[][]>;
  }> = [
    { kind: 'short', length: 'short', bank: SONGS },
    { kind: 'medium', length: 'medium', bank: SONGS_MEDIUM },
    { kind: 'long', length: 'long', bank: SONGS_LONG },
  ];
  for (const { kind, length, bank } of songBanks) {
    for (const lang of LANGS) {
      bank[lang].forEach((lines, index) => {
        const body = spokenZh(lang, joinSong(lines));
        items.push({
          id: `song:${kind}:${lang}:${index + 1}`,
          type: 'song',
          lang,
          length,
          lengthLabel: length,
          title: `${lang} ${kind} song ${index + 1}`,
          body,
          license: 'original',
          origin: 'original companion song bank',
          credit: 'amoji original',
        });
      });
    }
  }

  for (const [characterId, byLang] of Object.entries(CHARACTER_SONGS)) {
    for (const lang of LANGS) {
      const lines = byLang[lang];
      if (!lines?.length) continue;
      items.push({
        id: `song:character:${characterId}:${lang}`,
        type: 'song',
        lang,
        length: 'short',
        lengthLabel: 'short',
        title: `${characterId} signature · ${lang}`,
        body: spokenZh(lang, joinSong(lines)),
        license: 'original',
        origin: 'original character signature song',
        credit: 'amoji original',
      });
    }
  }

  for (const lang of LANGS) {
    DUETS[lang].forEach((lines, index) => {
      items.push({
        id: `song:duet:${lang}:${index + 1}`,
        type: 'song',
        lang,
        length: 'medium',
        lengthLabel: 'medium',
        title: `${lang} duet ${index + 1}`,
        body: spokenZh(lang, joinSong(lines)),
        license: 'original',
        origin: 'original companion duet bank',
        credit: 'amoji original',
      });
    });
  }

  for (const book of BOOK_RECOMMENDATIONS) {
    for (const lang of LANGS) {
      for (const length of ['short', 'medium', 'long'] as const) {
        items.push({
          id: `book:${book.id}:${lang}:${length}`,
          type: 'book',
          lang,
          length,
          lengthLabel: length === 'short' ? 'short · original blurb' : `${length} · original reading note`,
          title: `${book.title} — ${book.author}`,
          body: spokenZh(lang, bookBlurbFor(book, lang, length)),
          license: 'original',
          origin: 'original companion book blurb; title only, no book text',
          credit: 'amoji original',
        });
      }
    }
  }

  for (const row of listCompanionLibraryItems()) {
    items.push({
      id: `${row.id}:${row.lang}:${row.length}:${row.index + 1}`,
      type: row.id,
      lang: row.lang,
      length: row.length,
      lengthLabel: row.length,
      title: `${row.id} · ${row.lang} · ${row.length} ${row.index + 1}`,
      body: row.text,
      license: row.license,
      origin: 'original companion canned library',
      credit: 'amoji original',
    });
  }

  for (const clip of PERFORMANCE_CLIPS) {
    const length = musicClipLength(clip.durationMs);
    items.push({
      id: `music:clip:${clip.id}`,
      type: 'music',
      lang: 'any',
      length,
      lengthLabel: `${length} · ${Math.round(clip.durationMs / 1000)}s · ${clip.kind}`,
      title: clip.labels.en,
      body: [
        clip.labels.yue,
        clip.labels.zh,
        clip.labels.ja,
        clip.labels.en,
        `kind: ${clip.kind}`,
        `style: ${clip.style}`,
        `file: ${clip.file}`,
        clip.voice ? `voice: ${clip.voice}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      license: clip.license,
      origin: clip.license === 'CC0-1.0' ? 'public-domain / CC0 local clip' : clip.license,
      credit: clip.credit,
      sourceUrl: clip.source,
      audioUrl: clipAudioUrl(clip.file),
    });
  }

  for (const track of STREAM_TRACKS) {
    const length = streamLength(track.durationMs);
    items.push({
      id: `music:stream:${track.id}`,
      type: 'music',
      lang: 'any',
      length,
      lengthLabel: `${length} · ${Math.round(track.durationMs / 1000)}s · ${track.style}`,
      title: track.title,
      body: [
        track.title,
        `style: ${track.style}`,
        track.ownerCode ? `owner: ${track.ownerCode}` : '',
        `url: ${track.url}`,
      ]
        .filter(Boolean)
        .join('\n'),
      license: track.license,
      origin:
        track.license === 'Mixkit-Free'
          ? 'Mixkit Free Stock Music License'
          : track.license === 'PD'
            ? 'public-domain'
            : 'CC0-1.0 / public-domain',
      credit: track.credit,
      sourceUrl: track.source,
      audioUrl: track.url,
    });
  }

  for (const track of JAMENDO_CURATED_TRACKS) {
    const durationMs = track.durationSec != null ? track.durationSec * 1000 : null;
    const length = streamLength(durationMs);
    const url = jamendoStreamUrl(track.id);
    items.push({
      id: `music:jamendo:${track.id}`,
      type: 'music',
      lang: 'any',
      length,
      lengthLabel:
        durationMs != null ? `${length} · ${track.durationSec}s` : `${length} · duration unknown`,
      title: `${track.artist} — ${track.title}`,
      body: [
        `${track.artist} — ${track.title}`,
        track.genre ? `genre: ${track.genre}` : '',
        `jamendo id: ${track.id}`,
        `url: ${url}`,
      ]
        .filter(Boolean)
        .join('\n'),
      license: track.licence,
      origin: track.licence,
      credit: track.artist,
      sourceUrl: track.licenceUrl,
      audioUrl: url,
    });
  }

  for (const track of INCOMPETECH_TRACKS) {
    const url = incompetechStreamUrl(track.slug);
    items.push({
      id: `music:incompetech:${track.slug}`,
      type: 'music',
      lang: 'any',
      length: 'long',
      lengthLabel: 'long · full track',
      title: track.title,
      body: [track.title, `tags: ${track.tags.join(', ')}`, `url: ${url}`].join('\n'),
      license: 'CC BY 4.0',
      origin: 'Creative Commons Attribution 4.0',
      credit: incompetechAttribution(track.title),
      sourceUrl: 'https://creativecommons.org/licenses/by/4.0/',
      audioUrl: url,
    });
  }

  for (const action of ['search', 'think'] as const) {
    for (const lang of LANGS) {
      WAITING_BANKS[action][lang].forEach((stage, stageIndex) => {
        const length: LibraryLength = stageIndex === 0 ? 'short' : stageIndex === 1 ? 'medium' : 'long';
        stage.forEach((line, index) => {
          items.push({
            id: `waiting:${action}:${lang}:${stageIndex}:${index + 1}`,
            type: 'waiting',
            lang,
            length,
            lengthLabel: `${length} · stage ${stageIndex + 1}`,
            title: `waiting ${action} · ${lang} · stage ${stageIndex + 1} · ${index + 1}`,
            body: spokenZh(lang, line),
            license: 'original',
            origin: 'original companion waiting lines',
            credit: 'amoji original',
          });
        });
      });
    }
  }

  for (const lang of LANGS) {
    LOADING_STUBS[lang].forEach((line, index) => {
      items.push({
        id: `loading:stub:${lang}:${index + 1}`,
        type: 'loading',
        lang,
        length: 'short',
        lengthLabel: 'short',
        title: `loading stub · ${lang} · ${index + 1}`,
        body: spokenZh(lang, line),
        license: 'original',
        origin: 'original companion loading lines',
        credit: 'amoji original',
      });
    });
  }

  for (const [mood, byLang] of Object.entries(LOADING_MOOD_STUBS)) {
    for (const lang of LANGS) {
      byLang[lang].forEach((line, index) => {
        items.push({
          id: `loading:mood:${mood}:${lang}:${index + 1}`,
          type: 'loading',
          lang,
          length: 'short',
          lengthLabel: 'short',
          title: `loading ${mood} · ${lang} · ${index + 1}`,
          body: spokenZh(lang, line),
          license: 'original',
          origin: 'original companion loading lines',
          credit: 'amoji original',
        });
      });
    }
  }

  for (const { length, bank } of [
    { length: 'medium' as const, bank: LOADING_MEDIUM_STUBS },
    { length: 'long' as const, bank: LOADING_LONG_STUBS },
  ]) {
    for (const lang of LANGS) {
      bank[lang].forEach((line, index) => {
        items.push({
          id: `loading:${length}:${lang}:${index + 1}`,
          type: 'loading',
          lang,
          length,
          lengthLabel: length,
          title: `loading ${length} · ${lang} · ${index + 1}`,
          body: spokenZh(lang, line),
          license: 'original',
          origin: 'original companion loading lines',
          credit: 'amoji original',
        });
      });
    }
  }

  return items;
}

export function libraryCatalogCounts(items: readonly LibraryCatalogItem[] = collectLibraryCatalog()) {
  const byType: Record<string, number> = {};
  const byLang: Record<string, number> = {};
  const byLength: Record<string, number> = {};
  for (const item of items) {
    byType[item.type] = (byType[item.type] ?? 0) + 1;
    byLang[item.lang] = (byLang[item.lang] ?? 0) + 1;
    byLength[item.length] = (byLength[item.length] ?? 0) + 1;
  }
  return { total: items.length, byType, byLang, byLength };
}
