/**
 * J-022 — owner decision (Pixel, Designer, 2026-12-31, verbatim):
 *   "use both A and B, give me a phase button in the chat room and let me
 *    select which one is better"
 *
 * Contract under test:
 *   1. Phase B (CORS files) is the safe default; Phase A (streaming) is opt-in.
 *   2. The phase button lives in the chat room, is honestly labelled, and the
 *      choice persists through the normal `amoji.prefs.v1` record.
 *   3. Phase A routes music/song/dance to the streaming handoff (YouTube /
 *      YouTube Music / Spotify search — no fake in-app YouTube audio) and
 *      NEVER starts local CORS audio, dance, lip-sync or sing (cross-origin
 *      audio cannot be routed through createMediaElementSource/AnalyserNode).
 *   4. Phase B keeps the J-229/J-230 CORS route with dance / lip-sync / sing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ChatMusicPhaseBar from '../components/ChatMusicPhaseBar';
import ChatMusicRail from '../components/ChatMusicRail';
import {
  DEFAULT_MUSIC_PHASE,
  MUSIC_PHASE_SPECS,
  musicPhaseSpec,
  normalizeMusicPhase,
  otherMusicPhase,
  planMusicPhase,
  primaryStreamingTarget,
  streamQueryFromAsk,
  streamingTargetsFor,
  normalizeStreamQuery,
  youtubeSearchUrl,
  STREAMING_QUERY_MAX,
  type MusicPhase,
} from '../lib/music-phase';
import {
  loadMusicPhasePref,
  saveMusicPhasePref,
  toggleMusicPhasePref,
} from '../lib/music-phase-prefs';
import {
  railPhaseAria,
  railPhaseLabel,
  railPhaseStatus,
  railStreamBlockedDanceNote,
  railStreamNote,
  railStreamPanelNote,
} from '../lib/music-phase-text';
import { DEFAULT_PREFS, PREFS_SCHEMA_VERSION, loadPrefs } from '../lib/prefs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const PANEL = read('components/ChatPanel.tsx');
const PHASE_BAR = read('components/ChatMusicPhaseBar.tsx');

const PREFS_KEY = 'amoji.prefs.v1';

const BASE_PREFS = {
  schemaVersion: PREFS_SCHEMA_VERSION,
  character: 'a01-shino',
  background: 'void',
  lang: 'yue',
  kidMode: false,
  sfxVol: 80,
  bgmVol: 80,
  voiceVol: 80,
  lastFemale: 'a01-shino',
};

function withStorage(initial: Record<string, unknown> | null = null) {
  const g = globalThis as { localStorage?: Storage };
  const prev = g.localStorage;
  const map = new Map<string, string>();
  if (initial) map.set(PREFS_KEY, JSON.stringify(initial));
  g.localStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => map.clear(),
    key: () => null,
    get length() { return map.size; },
  };
  return {
    raw: () => map.get(PREFS_KEY) ?? '',
    json: () => JSON.parse(map.get(PREFS_KEY) ?? 'null') as Record<string, unknown>,
    restore: () => { g.localStorage = prev; },
  };
}

describe('J-022 music phase — explicit model + default', () => {
  it('defaults to Phase B (CORS files) so existing music/dance/sing behaviour is safe', () => {
    expect(DEFAULT_MUSIC_PHASE).toBe('cors');
    expect(DEFAULT_PREFS.musicPhase).toBe('cors');
    expect(normalizeMusicPhase(undefined)).toBe('cors');
    expect(normalizeMusicPhase(null)).toBe('cors');
    expect(normalizeMusicPhase('karaoke')).toBe('cors');
    expect(normalizeMusicPhase('stream')).toBe('stream');
    expect(normalizeMusicPhase('cors')).toBe('cors');
    const h = withStorage(null);
    try {
      expect(loadPrefs().musicPhase).toBe('cors');
      expect(loadMusicPhasePref()).toBe('cors');
    } finally {
      h.restore();
    }
  });

  it('describes both routes honestly', () => {
    const stream = musicPhaseSpec('stream');
    expect(stream).toMatchObject({
      letter: 'A',
      route: 'stream',
      allowMotion: false,
      allowLocalAudio: false,
      analyserReadable: false,
      streaming: true,
    });
    const cors = musicPhaseSpec('cors');
    expect(cors).toMatchObject({
      letter: 'B',
      route: 'cors',
      allowMotion: true,
      allowLocalAudio: true,
      analyserReadable: true,
      streaming: false,
    });
    expect(otherMusicPhase('cors')).toBe('stream');
    expect(otherMusicPhase('stream')).toBe('cors');
    expect(otherMusicPhase('garbage')).toBe('stream');
    expect(Object.keys(MUSIC_PHASE_SPECS).sort()).toEqual(['cors', 'stream']);
  });

  it('makes the route deterministic per selected phase', () => {
    const streamMusic = planMusicPhase('stream', 'music');
    expect(streamMusic).toMatchObject({
      phase: 'stream',
      route: 'stream',
      allowMotion: false,
      allowLocalAudio: false,
      openExternal: true,
      openOnTap: true,
    });
    const streamSong = planMusicPhase('stream', 'song');
    expect(streamSong).toMatchObject({ route: 'stream', allowMotion: false, openExternal: true });
    const streamDance = planMusicPhase('stream', 'dance');
    expect(streamDance).toMatchObject({
      route: 'stream',
      allowMotion: false,
      allowLocalAudio: false,
      openExternal: false,
      openOnTap: false,
    });
    for (const kind of ['music', 'song', 'dance'] as const) {
      expect(planMusicPhase('stream', kind)).toEqual(planMusicPhase('stream', kind));
      const cors = planMusicPhase('cors', kind);
      expect(cors).toMatchObject({
        phase: 'cors',
        route: 'cors',
        allowMotion: true,
        allowLocalAudio: true,
        openExternal: false,
        openOnTap: false,
      });
      expect(planMusicPhase('garbage', kind).route).toBe('cors');
    }
  });
});

describe('J-022 phase preference persistence', () => {
  let h: ReturnType<typeof withStorage>;
  afterEach(() => h?.restore());
  beforeEach(() => { h = withStorage({ ...BASE_PREFS }); });

  it('loads an absent field as Phase B without rewriting a fresh prefs record', () => {
    const before = h.raw();
    const loaded = loadPrefs();
    expect(loaded.musicPhase).toBe('cors');
    expect(loadMusicPhasePref()).toBe('cors');
    // An absent field is the safe default, not a migration: the existing
    // fresh-schema payload stays byte-for-byte untouched until a phase is saved.
    expect(h.raw()).toBe(before);
  });

  it('saves Phase A, survives reload, and toggles back to Phase B', () => {
    expect(saveMusicPhasePref('stream')).toBe('stream');
    expect(h.json().musicPhase).toBe('stream');
    expect(loadPrefs().musicPhase).toBe('stream');
    expect(loadMusicPhasePref()).toBe('stream');

    expect(toggleMusicPhasePref('stream')).toBe('cors');
    expect(h.json().musicPhase).toBe('cors');
    expect(loadMusicPhasePref()).toBe('cors');

    expect(toggleMusicPhasePref('cors')).toBe('stream');
    expect(h.json().musicPhase).toBe('stream');
  });

  it('preserves other chat settings when the phase is changed', () => {
    h.restore();
    h = withStorage({ ...BASE_PREFS, character: 'a01-shino', lang: 'en', background: 'void', registerRegion: 'HK' });
    saveMusicPhasePref('stream');
    const stored = h.json();
    expect(stored.lang).toBe('en');
    expect(stored.character).toBe('a01-shino');
    expect(stored.registerRegion).toBe('HK');
    expect(stored.musicPhase).toBe('stream');
  });

  it('coerces an invalid stored phase back to the safe CORS default', () => {
    h.restore();
    h = withStorage({ ...BASE_PREFS, musicPhase: 'youtube-offline' });
    expect(loadPrefs().musicPhase).toBe('cors');
    expect(h.json().musicPhase).toBe('cors');
  });
});

describe('J-022 Phase A streaming handoff — honest public search only', () => {
  it('builds YouTube / YouTube Music / Spotify search URLs, encoded safely', () => {
    const query = 'Michael Jackson & Co';
    const targets = streamingTargetsFor(query);
    expect(targets.map((t) => t.id)).toEqual(['youtube', 'youtube-music', 'spotify']);
    expect(targets[0]!.url).toBe('https://www.youtube.com/results?search_query=Michael%20Jackson%20%26%20Co');
    expect(targets[1]!.url).toBe('https://music.youtube.com/search?q=Michael%20Jackson%20%26%20Co');
    expect(targets[2]!.url).toBe('https://open.spotify.com/search/Michael%20Jackson%20%26%20Co');
    expect(primaryStreamingTarget(query)?.id).toBe('youtube');
    expect(youtubeSearchUrl('  lo-fi  ')).toBe('https://www.youtube.com/results?search_query=lo-fi');
  });

  it('handles empty / oversized queries deterministically', () => {
    expect(streamingTargetsFor('')).toEqual([]);
    expect(streamingTargetsFor('   ')).toEqual([]);
    expect(primaryStreamingTarget('')).toBeNull();
    expect(normalizeStreamQuery('  a   b  ')).toBe('a b');
    expect(normalizeStreamQuery('x'.repeat(500))).toHaveLength(STREAMING_QUERY_MAX);
  });

  it('turns asks and rail titles into stable search queries, with style fallback', () => {
    expect(streamQueryFromAsk('play Michael Jackson')).toBe('Michael Jackson');
    expect(streamQueryFromAsk('請播 Lo-Fi 音樂')).toBe('Lo-Fi 音樂');
    expect(streamQueryFromAsk('play some jazz', 'jazz')).toBe('jazz');
    expect(streamQueryFromAsk('聽首歌', 'soft ballad')).toBe('soft ballad');
    expect(streamQueryFromAsk('唱首慢歌俾我聽', 'soft ballad')).toBe('soft ballad');
    expect(streamQueryFromAsk('playing', null)).toBe('music');
    expect(streamQueryFromAsk('Pop Track 01')).toBe('Pop Track 01');
    expect(streamQueryFromAsk('')).toBe('music');
  });

  it('never claims in-app audio playback or movement for cross-origin streams', () => {
    expect(railPhaseStatus('en', 'stream')).toMatch(/stays still/i);
    expect(railPhaseStatus('en', 'stream')).toMatch(/no dance \/ lip-sync/i);
    expect(railPhaseStatus('yue', 'stream')).toContain('唔會跳');
    // fitUiScript renders zh in Traditional script.
    expect(railPhaseStatus('zh', 'stream')).toContain('不會跳舞');
    expect(railPhaseStatus('ja', 'stream')).toContain('動きません');
    expect(railStreamPanelNote('en')).toMatch(/not in this page/i);
    expect(railStreamBlockedDanceNote('en')).toMatch(/cannot dance or lip-sync/i);
    expect(railStreamBlockedDanceNote('yue')).toContain('切換去 Phase B');
    expect(railStreamNote('en', 'jazz', true)).toContain('opened YouTube search for “jazz”');
    expect(railStreamNote('en', 'jazz', true)).toMatch(/stays still/i);
    expect(railStreamNote('en', 'jazz', false)).toContain('ready below');
    expect(railStreamNote('en', 'jazz', false)).toMatch(/no dance or lip-sync/i);
  });
});

describe('J-022 phase button UI', () => {
  it('renders a clearly labelled Phase B (CORS) button + honest status, no stream panel', () => {
    const html = renderToStaticMarkup(
      <ChatMusicPhaseBar lang="yue" phase="cors" streamQuery="" onToggle={() => {}} onStreamQueryChange={() => {}} />,
    );
    expect(html).toContain('data-testid="music-phase-bar"');
    expect(html).toContain('data-music-phase="cors"');
    expect(html).toContain('data-testid="music-phase-toggle"');
    expect(html).toContain('data-next-music-phase="stream"');
    expect(html).toContain(railPhaseLabel('yue', 'cors'));
    expect(html).toContain('Phase B · CORS 檔案');
    expect(html).toContain('角色可以跳舞、對嘴同唱歌');
    expect(html).toContain(railPhaseAria('yue', 'cors'));
    expect(html).not.toContain('data-testid="music-stream-panel"');
    expect(PHASE_BAR).toContain('onClick={onToggle}');
    // No fake audio / analyser plumbing in the phase bar itself.
    expect(PHASE_BAR).not.toMatch(/createMediaElementSource|<audio|<iframe|AnalyserNode/);
  });

  it('renders Phase A (stream) with search box, provider links and honesty note', () => {
    const html = renderToStaticMarkup(
      <ChatMusicPhaseBar
        lang="yue"
        phase="stream"
        streamQuery="Michael Jackson & Co"
        onToggle={() => {}}
        onStreamQueryChange={() => {}}
      />,
    );
    expect(html).toContain('data-music-phase="stream"');
    expect(html).toContain('data-next-music-phase="cors"');
    expect(html).toContain('Phase A · 串流');
    expect(html).toContain('角色唔會跳／唔對嘴');
    expect(html).toContain('data-testid="music-stream-panel"');
    expect(html).toContain('data-testid="music-stream-open-youtube"');
    expect(html).toContain('data-testid="music-stream-open-youtube-music"');
    expect(html).toContain('data-testid="music-stream-open-spotify"');
    expect(html).toContain('href="https://www.youtube.com/results?search_query=Michael%20Jackson%20%26%20Co"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('data-testid="music-stream-honesty"');
    expect(html).toContain('角色唔會動');
    expect(html).not.toContain('data-testid="music-stream-no-query"');
    expect(html).not.toMatch(/<audio|<iframe/i);
  });

  it('shows the empty-query hint instead of dead links when no song/artist is entered', () => {
    const html = renderToStaticMarkup(
      <ChatMusicPhaseBar lang="en" phase="stream" streamQuery="" onToggle={() => {}} />,
    );
    expect(html).toContain('data-testid="music-stream-no-query"');
    expect(html).not.toContain('data-testid="music-stream-open-youtube"');
    expect(html).not.toContain('href="https://www.youtube.com/results');
    expect(html).toContain('Phase A · Stream');
  });

  it('rail rows honestly say streaming has no dance/lip-sync only in Phase A', () => {
    const cors = renderToStaticMarkup(<ChatMusicRail lang="yue" onPick={() => {}} />);
    expect(cors).toContain('data-music-phase="cors"');
    expect(cors).not.toContain('開串流搜尋');
    const stream = renderToStaticMarkup(<ChatMusicRail lang="yue" phase="stream" onPick={() => {}} />);
    expect(stream).toContain('data-music-phase="stream"');
    expect(stream).toContain('開串流搜尋');
    expect(stream).toContain('唔會跳'); // dance rows keep the dance-only note in every phase
    expect(stream).toContain('唔會跳／唔對嘴');
  });
});

describe('J-022 ChatPanel wiring — deterministic Phase A vs Phase B', () => {
  it('mounts the phase button in the chat room and persists toggles through Prefs', () => {
    expect(PANEL).toContain("import ChatMusicPhaseBar from './ChatMusicPhaseBar';");
    expect(PANEL).toContain('<ChatMusicPhaseBar');
    expect(PANEL).toContain('phase={musicPhase}');
    expect(PANEL).toContain('onToggle={toggleMusicPhase}');
    expect(PANEL).toContain('onStreamQueryChange={setStreamQuery}');
    expect(PANEL).toContain('loadMusicPhasePref()');
    expect(PANEL).toContain('saveMusicPhasePref(next)');
    // The rail also knows the selected phase (honest a11y suffix).
    const railMount = PANEL.slice(PANEL.indexOf('<ChatMusicRail'), PANEL.indexOf('<ChatMusicRail') + 400);
    expect(railMount).toContain('phase={musicPhase}');
  });

  it('Phase A toggle stops any local CORS bed/motion and updates state honestly', () => {
    const toggle = PANEL.slice(
      PANEL.indexOf('const toggleMusicPhase = () => {'),
      PANEL.indexOf('const routeStreamingMusic = ('),
    );
    expect(toggle).toContain("normalizeMusicPhase(musicPhaseRef.current) === 'cors' ? 'stream' : 'cors'");
    expect(toggle).toContain('setMusicPhase(next)');
    expect(toggle).toContain('saveMusicPhasePref(next)');
    expect(toggle).toContain("if (next === 'stream')");
    expect(toggle).toContain('endPerformanceMusic()');
    expect(toggle).toContain('clearMove()');
    expect(toggle).toContain('clearPerfMotionProfile()');
    expect(toggle).toContain('showTrack(null)');
    expect(toggle).toContain('setActiveMusicRailId(null)');
    expect(toggle).toContain('setMusicPicks(null)');
  });

  it('streaming route opens a streaming search and never starts CORS audio or dance/lip-sync', () => {
    const route = PANEL.slice(
      PANEL.indexOf('const routeStreamingMusic = ('),
      PANEL.indexOf('const beginActionGame = ('),
    );
    expect(route).toContain('planMusicPhase(musicPhaseRef.current, kind)');
    expect(route).toContain('if (plan.route !== \'stream\') return;');
    expect(route).toContain('endPerformanceMusic()');
    expect(route).toContain('clearMove()');
    expect(route).toContain('clearPerfMotionProfile()');
    expect(route).toContain('showTrack(null)');
    expect(route).toContain('setActiveMusicRailId(null)');
    expect(route).toContain('setMusicPicks(null)');
    expect(route).toContain('railStreamBlockedDanceNote(lang)');
    expect(route).toContain('streamQueryFromAsk(rawQuery, opts?.fallback ?? null)');
    expect(route).toContain('setStreamQuery(query)');
    expect(route).toContain('primaryStreamingTarget(query)');
    expect(route).toContain('window.open(target.url, \'_blank\')');
    expect(route).toContain('railStreamNote(lang, query, opened)');
    expect(route).toContain('railStreamPopupBlockedNote(lang)');
    // Deterministic Phase A: no in-app CORS bed, no beginShow, no motion.
    expect(route).not.toContain('beginShow(');
    expect(route).not.toContain('startLibraryPerformance(');
    expect(route).not.toContain('startPerformanceMusic(');
    expect(route).not.toContain('triggerMove(');
    expect(route).not.toContain('performDanceMove(');
    expect(route).not.toContain('commitPendingPerfDance(');
    expect(route).not.toMatch(/\bsing\(/);
  });

  it('all chat-room music entry points branch on the selected phase before local playback', () => {
    // Rail tap: streaming check sits before the J-229/J-230 playback path.
    const rail = PANEL.slice(
      PANEL.indexOf('const playMusicRailEntry = ('),
      PANEL.indexOf('const speakReply = ('),
    );
    expect(rail).toContain('planMusicPhase(musicPhaseRef.current, reqKind)');
    expect(rail).toContain('routeStreamingMusic(entry.title');
    expect(rail.indexOf('planMusicPhase(musicPhaseRef.current, reqKind)'))
      .toBeLessThan(rail.indexOf('const playback = musicRailPlaybackFor(entry)'));
    // Phase B still keeps the original CORS + dance/sing show.
    expect(rail).toContain('beginShow(');
    expect(rail).toContain('entry.kind === \'sing\' ? \'sing\' : \'listen\'');

    // Pick chips.
    const pick = PANEL.slice(
      PANEL.indexOf('const playMusicPick = ('),
      PANEL.indexOf('const performDanceMove = ('),
    );
    expect(pick).toContain("planMusicPhase(musicPhaseRef.current, option.kind === 'song' ? 'song' : 'music').route === 'stream'");
    expect(pick).toContain('routeStreamingMusic(option.title');
    expect(pick).toContain('beginShow(');

    // Typed / spoken ask fast path.
    const fastAsk = PANEL.slice(
      PANEL.indexOf('const ask = resolveMusicAsk(text);'),
      PANEL.indexOf('if (ask.mode === \'select\')'),
    );
    expect(fastAsk).toContain('J-022 Phase A: a music / song / dance ask routes to streaming search');
    expect(fastAsk).toContain('planMusicPhase(musicPhaseRef.current, ask.kind).route === \'stream\'');
    expect(fastAsk).toContain('routeStreamingMusic(text');

    // Showcase music offer, sing/dance fallback path and demo rail chips.
    expect(PANEL).toContain('J-022 Phase A: an accepted music offer routes to streaming search');
    expect(PANEL).toContain('J-022 Phase A: sing/dance requests that slip past the fast path still');
    expect(PANEL).toContain('J-022 Phase A: a demo chip tap routes to the streaming');
    expect(PANEL.match(/planMusicPhase\(musicPhaseRef\.current/g)?.length ?? 0).toBeGreaterThanOrEqual(6);
  });
});
