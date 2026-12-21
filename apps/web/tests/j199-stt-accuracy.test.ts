import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { recoverHeardTranscript } from '../lib/stt-heard-recovery';
import { STT_UPLOAD_SAMPLE_RATE, downsamplePcmForWhisper } from '../lib/speech-to-text';
import { userAsksForStory, userContinuesStory, userWantsStory, wantsStoryTurn } from '../lib/story-reply';
import { planTools, resolveDevicePlace } from '../lib/live-tools';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => fs.readFileSync(path.resolve(here, rel), 'utf8');

describe('J-199 heard-caption acoustic recovery', () => {
  it('restores 身高 when Whisper hears 新歌 in a height question', () => {
    expect(recoverHeardTranscript('你新歌是多少?')).toBe('你身高是多少?');
    expect(recoverHeardTranscript('你嘅新歌幾多高?')).toBe('你嘅身高幾多高?');
  });

  it('leaves a genuine new-song question alone', () => {
    const lyric = '你新歌幾時出?';
    expect(recoverHeardTranscript(lyric)).toBe(lyric);
  });

  it('collapses a duplicated clause and restores 量子力學', () => {
    const heard = '可不可以解释一下,解释一下,梁主力學給我聽?';
    const fixed = recoverHeardTranscript(heard);
    expect(fixed).toContain('量子力學');
    expect(fixed).not.toContain('梁主');
    expect(fixed).toBe('可不可以解释一下,量子力學給我聽?');
    expect(fixed).not.toContain('解释一下,解释一下');
  });

  it('keeps a clean quantum ask and a short continuation unchanged', () => {
    expect(recoverHeardTranscript('可唔可以講解一下量子力學')).toBe('可唔可以講解一下量子力學');
    expect(recoverHeardTranscript('再讲多点')).toBe('再讲多点');
    expect(recoverHeardTranscript('  ')).toBe('');
  });
});

describe('J-199 16 kHz Whisper upload downsampling', () => {
  it('box-averages 48 kHz mono to 16 kHz (3x smaller upload)', () => {
    const src = new Float32Array(4800).fill(0.5);
    const out = downsamplePcmForWhisper(src, 48_000);
    expect(out.sampleRate).toBe(STT_UPLOAD_SAMPLE_RATE);
    expect(out.sampleRate).toBe(16_000);
    expect(out.samples.length).toBe(1600);
    expect(out.samples[0]).toBeCloseTo(0.5, 5);
    expect(out.samples[1599]).toBeCloseTo(0.5, 5);
  });

  it('downsamples 44.1 kHz and keeps amplitude', () => {
    const src = new Float32Array(4410).fill(0.25);
    const out = downsamplePcmForWhisper(src, 44_100);
    expect(out.sampleRate).toBe(16_000);
    expect(out.samples.length).toBe(1600);
    expect(out.samples[800]).toBeCloseTo(0.25, 5);
  });

  it('leaves 16 kHz or lower input untouched', () => {
    const src = new Float32Array([0.1, -0.2, 0.3]);
    const out = downsamplePcmForWhisper(src, 16_000);
    expect(out.samples).toBe(src);
    expect(out.sampleRate).toBe(16_000);
    const low = downsamplePcmForWhisper(src, 8_000);
    expect(low.samples).toBe(src);
    expect(low.sampleRate).toBe(8_000);
  });

  it('handles empty input without throwing', () => {
    const out = downsamplePcmForWhisper(new Float32Array(0), 48_000);
    expect(out.samples.length).toBe(0);
    expect(out.sampleRate).toBe(16_000);
  });
});

describe('J-199 weather place extraction', () => {
  it('never turns a question word into a city name', () => {
    expect(planTools('今日係咩天氣？').placeQuery).toBeUndefined();
    expect(planTools('今天是什么天气?').placeQuery).toBeUndefined();
    expect(planTools('而家天氣點呀？').placeQuery).toBeUndefined();
  });

  it('still extracts real city names for weather', () => {
    expect(planTools('東京天氣').placeQuery).toBe('東京');
    expect(planTools('香港今日天氣').placeQuery).toBe('香港');
  });
});

function memKv(init: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(init));
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => { map.set(k, String(v)); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

const jsonRes = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('J-199 iPhone location persistence after grant', () => {
  const now = Date.now();
  const unlabeled = JSON.stringify({
    latitude: 22.31, longitude: 114.17, city: '', region: '', country: '', source: 'browser', at: now,
  });

  it('does not let an unlabeled browser fix lock out IP / GPS lookup', async () => {
    const storage = memKv({ 'amoji.place.v1': unlabeled });
    const seen: string[] = [];
    const fakeFetch = async (input: RequestInfo | URL) => {
      const url = String(input);
      seen.push(url);
      if (url.includes('geojs')) {
        return jsonRes({ city: 'Tokyo', region: 'Tokyo', country: 'Japan', country_code: 'JP', latitude: '35.68', longitude: '139.69' });
      }
      return jsonRes({}, 404);
    };
    const place = await resolveDevicePlace({
      fetch: fakeFetch as typeof fetch,
      geolocation: null,
      storage,
      session: memKv(),
      cache: new Map(),
      now,
    });
    expect(place?.source).toBe('ip');
    expect(place?.city).toBe('Tokyo');
    expect(seen.some((u) => u.includes('geojs'))).toBe(true);
  });

  it('reuses the saved GPS fix when Safari denies a later non-gesture prompt', async () => {
    const storage = memKv({
      'amoji.place.fix.v1': JSON.stringify({ latitude: 22.302, longitude: 114.174, at: now }),
    });
    const session = memKv({ 'amoji.geo.denied': '1' });
    const fakeFetch = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('bigdatacloud')) {
        return jsonRes({ city: 'Hong Kong', principalSubdivision: 'Hong Kong', countryName: 'Hong Kong', countryCode: 'HK' });
      }
      if (url.includes('geojs')) {
        return jsonRes({ city: 'Hong Kong', region: 'Hong Kong', country: 'Hong Kong', country_code: 'HK', latitude: '22.3', longitude: '114.17' });
      }
      return jsonRes({}, 404);
    };
    const started = Date.now();
    const place = await resolveDevicePlace({
      fetch: fakeFetch as typeof fetch,
      geolocation: null,
      storage,
      session,
      cache: new Map(),
      now,
    });
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(place?.source).toBe('browser');
    expect(place?.latitude).toBeCloseTo(22.302, 3);
    expect(place?.longitude).toBeCloseTo(114.174, 3);
    expect(place?.city).toBe('Hong Kong');
  });
});

describe('J-199 continuation must not trigger a fairy tale', () => {
  it('treats 再讲多点 as a continuation, not an explicit story ask', () => {
    expect(userContinuesStory('再讲多点')).toBe(true);
    expect(userAsksForStory('再讲多点')).toBe(false);
    expect(userWantsStory('再讲多点')).toBe(false);
    expect(userWantsStory('再讲多点', { continuing: true })).toBe(true);
  });

  it('only routes continuations into the story lane when a story is active', () => {
    expect(wantsStoryTurn('再講多啲')).toBe(false);
    expect(wantsStoryTurn('再讲多点')).toBe(false);
    expect(wantsStoryTurn('再讲多点', { priorStory: true })).toBe(true);
    expect(wantsStoryTurn('講個故事俾我聽')).toBe(true);
  });
});

describe('J-199 client seams pin', () => {
  it('STT post-processes heard captions and encodes 16 kHz WAV', () => {
    const stt = read('../lib/speech-to-text.ts');
    expect(stt).toContain('recoverHeardTranscript');
    const gain = read('../lib/mic-capture-gain.ts');
    expect(gain).toContain('downsamplePcmForWhisper');
  });

  it('weather chip tap uses fromGesture (single GPS call, stale deny cleared)', () => {
    const panel = read('../components/ChatPanel.tsx');
    expect(panel).toContain('clientLiveContext(prompt, lang, undefined, { fromGesture: true })');
    expect(panel).toContain('supersedeStaleTurn');
    expect(panel).toContain('turnGen !== sendGenRef.current');
  });

  it('live-tools persists raw GPS fix and tolerates stale browser place', () => {
    const tools = read('../lib/live-tools.ts');
    expect(tools).toContain("amoji.place.fix.v1");
    expect(tools).toContain('readStaleBrowserPlace');
  });
});
