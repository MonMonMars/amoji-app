// J-207 — live weather forecast + deterministic local / city time.
//
// Owner verbatim phone test (Pixel/Mon, iPhone Safari, 廣東話, live .522):
//   「明日係咩天氣？」 → repeated today's current weather (BUG)
//   「下個禮拜係咩天氣」 → repeated today's current weather (BUG)
//   「而家係咩時間？」 → web-summary failure line (BUG)
//   「而家東京係咩時間？」 → same failure line (BUG)
//   「講個笑話來聽下」 → told a joke (must not regress)

import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  clearLiveCache,
  detectWeatherFocus,
  detectWeatherSpan,
  gatherLiveContext,
  planTools,
  sayWeather,
  type Place,
} from '../lib/live-tools';
import {
  answerTimeAsk,
  detectTimeAsk,
  spokenLocalClock,
  spokenWorldClock,
  WORLD_CLOCK_TOUR,
} from '../lib/world-clock';
import { serveCompanionLocalTurn } from '../lib/companion-local-asks';
import { localFallbackReply } from '../lib/client-chat';
import { expectsConcreteAnswer } from '../lib/fallback-intent';
import { allLibraryJokes } from '../lib/joke-bank';

const HK: Place = {
  latitude: 22.32,
  longitude: 114.17,
  city: 'Hong Kong',
  region: '',
  country: 'Hong Kong',
  source: 'browser',
};

/**
 * Deterministic instant: Hong Kong Thursday 2026-11-26 00:31 (UTC+8).
 * Tokyo is Thursday 01:31; London is Wednesday 16:31; New York Wednesday 11:31.
 */
const HK_MIDNIGHT_THURSDAY = new Date('2026-11-25T16:31:00.000Z');
const HK_TZ = 'Asia/Hong_Kong';

/** 7-day open-meteo daily body starting Wednesday 2026-12-23. */
const weatherBody = {
  current: {
    temperature_2m: 17.2,
    apparent_temperature: 16.4,
    weather_code: 3,
    wind_speed_10m: 14,
    relative_humidity_2m: 72,
  },
  daily: {
    time: [
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
    ],
    temperature_2m_max: [20.4, 22.1, 19.2, 17.3, 21.4, 23.0, 24.2],
    temperature_2m_min: [15.1, 16.2, 14.4, 12.1, 15.3, 17.4, 18.2],
    precipitation_probability_max: [10, 40, 70, 20, 5, 0, 10],
    weather_code: [3, 61, 63, 0, 1, 3, 2],
  },
};

function jsonRes(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

const weatherFetch: typeof fetch = async (input) => {
  if (String(input).includes('api.open-meteo.com')) return jsonRes(weatherBody);
  return jsonRes({});
};

async function gather(text: string, lang: 'yue' | 'zh' | 'ja' | 'en', body: unknown = weatherBody) {
  const fetchImpl: typeof fetch = async (input) => {
    if (String(input).includes('api.open-meteo.com')) return jsonRes(body);
    return jsonRes({});
  };
  return gatherLiveContext(text, {
    lang,
    fetch: fetchImpl,
    cache: new Map(),
    locate: async () => HK,
  });
}

afterEach(() => clearLiveCache());

describe('J-207 — weather forecast answers the named horizon', () => {
  it('detects tomorrow and next-week/weekend asks as forecast focus', () => {
    for (const text of [
      '明日係咩天氣？',
      '聽日天氣點呀？',
      '明天天气怎么样',
      "what's the weather tomorrow?",
      "tomorrow's weather",
      '下個禮拜係咩天氣',
      '下星期天氣',
      '下禮拜天氣',
      '週末天氣點呀',
      '周末天气',
      'next week weather',
      'this weekend weather',
    ]) {
      expect(detectWeatherFocus(text), text).toBe('forecast');
    }
  });

  it('keeps existing now / temp / wind / rain / humidity focus intact', () => {
    expect(detectWeatherFocus('而家係咩天氣？')).toBe('now');
    expect(detectWeatherFocus("what's the temperature right now?")).toBe('temp');
    expect(detectWeatherFocus("how's the wind today?")).toBe('wind');
    expect(detectWeatherFocus('會唔會落雨？')).toBe('rain');
    expect(detectWeatherFocus('濕度幾多？')).toBe('humidity');
  });

  it('separates tomorrow, weekend and next-week spans', () => {
    expect(detectWeatherSpan('明日係咩天氣？')).toBe('tomorrow');
    expect(detectWeatherSpan('聽日天氣點呀')).toBe('tomorrow');
    expect(detectWeatherSpan("what's the weather tomorrow?")).toBe('tomorrow');
    expect(detectWeatherSpan('下個禮拜係咩天氣')).toBe('week');
    expect(detectWeatherSpan('next week weather')).toBe('week');
    expect(detectWeatherSpan('週末天氣點呀')).toBe('weekend');
    expect(detectWeatherSpan('this weekend weather')).toBe('weekend');
  });

  it('fetches 7 forecast days with daily weather codes', async () => {
    const urls: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      urls.push(url);
      if (url.includes('api.open-meteo.com')) return jsonRes(weatherBody);
      return jsonRes({});
    };
    await gatherLiveContext('明日係咩天氣？', {
      lang: 'yue',
      fetch: fetchImpl,
      cache: new Map(),
      locate: async () => HK,
    });
    const weatherUrl = urls.find((u) => u.includes('api.open-meteo.com')) ?? '';
    expect(weatherUrl).toContain('forecast_days=7');
    expect(weatherUrl).toContain('weather_code');
  });

  it('明日係咩天氣 answers tomorrow (not today) in Cantonese, no English label', async () => {
    const live = await gather('明日係咩天氣？', 'yue');
    expect(planTools('明日係咩天氣？').weather).toBe(true);
    expect(planTools('明日係咩天氣？').placeQuery).toBeUndefined();
    expect(live.spoken).toContain('聽日');
    expect(live.spoken).toContain('16到22');
    expect(live.spoken).toContain('落雨');
    expect(live.spoken).toContain('40%');
    // Not today's current temperature/condition repeated as tomorrow.
    expect(live.spoken).not.toMatch(/而家大約17/);
    expect(live.spoken).not.toMatch(/今日大約/);
    expect(live.spoken).not.toContain('Outlook:');
  });

  it('tomorrow forecast works in Mandarin, Japanese and English', async () => {
    const zh = await gather('明天天气怎么样？', 'zh');
    expect(zh.spoken).toContain('明天');
    expect(zh.spoken).toContain('16到22');
    expect(zh.spoken).toContain('下雨');
    expect(zh.spoken).not.toContain('Outlook:');

    const ja = await gather('明日の天気は？', 'ja');
    expect(ja.spoken).toContain('明日');
    expect(ja.spoken).toContain('16〜22');
    expect(ja.spoken).toContain('雨');
    expect(ja.spoken).not.toContain('Outlook:');

    const en = await gather("what's the weather tomorrow?", 'en');
    expect(en.spoken.toLowerCase()).toContain('tomorrow');
    expect(en.spoken).toContain('16–22');
    expect(en.spoken).toContain('rainy');
    expect(en.spoken).toContain('40%');
  });

  it('下個禮拜係咩天氣 speaks the available upcoming days honestly', async () => {
    const live = await gather('下個禮拜係咩天氣', 'yue');
    expect(live.spoken).toMatch(/下個禮拜/);
    expect(live.spoken).toMatch(/未來幾日/);
    expect(live.spoken).toContain('聽日');
    expect(live.spoken).toContain('16到22');
    expect(live.spoken).not.toMatch(/而家大約17/);
    expect(live.spoken).not.toContain('Outlook:');
    expect(live.spoken).not.toContain('day+');
  });

  it('weekend answers the actual Saturday/Sunday when inside the horizon', async () => {
    const live = await gather('週末天氣點呀', 'yue');
    expect(live.spoken).toContain('週末');
    expect(live.spoken).toContain('禮拜六');
    expect(live.spoken).toContain('禮拜日');
    expect(live.spoken).toContain('12到17');
    expect(live.spoken).not.toContain('Outlook:');
  });

  it('weekend beyond the horizon says so honestly and gives the nearest days', async () => {
    const shortBody = {
      ...weatherBody,
      daily: {
        time: ['2026-12-23', '2026-12-24', '2026-12-25'],
        temperature_2m_max: [20.4, 22.1, 19.2],
        temperature_2m_min: [15.1, 16.2, 14.4],
        precipitation_probability_max: [10, 40, 70],
        weather_code: [3, 61, 63],
      },
    };
    const live = await gather('週末天氣點呀', 'yue', shortBody);
    expect(live.spoken).toMatch(/週末/);
    expect(live.spoken).toMatch(/暫時未有/);
    expect(live.spoken).toContain('聽日');
    expect(live.spoken).toContain('16到22');
    expect(live.spoken).not.toMatch(/而家大約17/);
  });

  it('tomorrow with no upcoming day admits it instead of repeating today', () => {
    const line = sayWeather('yue', 'Hong Kong', {
      line: '17°C',
      temp: 17,
      feels: 16,
      low: 15,
      high: 20,
      code: 3,
      hasRange: true,
      wind: 10,
      humidity: 70,
      rain: 10,
      outlook: 'today 15–20°C',
      days: [{ date: '2026-12-23', code: 3, high: 20, low: 15, rain: 10 }],
    }, false, 'forecast', 'tomorrow');
    expect(line).toMatch(/未攞到聽日嘅預報/);
    expect(line).not.toMatch(/今日大約|而家大約/);
  });
});

describe('J-207 — deterministic local and city time', () => {
  it('classifies natural local-time phrasings in every language', () => {
    for (const text of [
      '而家係咩時間？',
      '依家係幾點？',
      '而家幾點？',
      '現在是什麼時間？',
      '現在時間',
      "what's the time?",
      'what time is it?',
      '今何時？',
      '何時ですか？',
    ]) {
      expect(detectTimeAsk(text), text).toEqual({ kind: 'local' });
      expect(expectsConcreteAnswer(text), text).toEqual({
        kind: 'information',
        information: 'time',
      });
    }
  });

  it('answers 而家係咩時間 with the local clock (no city tour)', () => {
    const line = answerTimeAsk('而家係咩時間？', 'yue', HK_MIDNIGHT_THURSDAY, HK_TZ);
    expect(line).toBe(spokenWorldClock('yue', 0, HK_MIDNIGHT_THURSDAY, HK_TZ));
    expect(line).toBe(spokenLocalClock('yue', HK_MIDNIGHT_THURSDAY, HK_TZ));
    expect(line).toContain('午夜十二點半');
    expect(line).toContain('你而家');
    for (const city of WORLD_CLOCK_TOUR) expect(line).not.toContain(city.label.yue);
    expect(line).not.toMatch(/我搵到啲資料|零碎嘅網頁文字/);
  });

  it('answers 依家係幾點 / 現在是什麼時間 in Cantonese and Mandarin', () => {
    expect(answerTimeAsk('依家係幾點？', 'yue', HK_MIDNIGHT_THURSDAY, HK_TZ))
      .toContain('午夜十二點半');
    expect(answerTimeAsk('現在是什麼時間？', 'zh', HK_MIDNIGHT_THURSDAY, HK_TZ))
      .toContain('午夜十二點半');
  });

  it('classifies named cities and answers only that city', () => {
    expect(detectTimeAsk('而家東京係咩時間？')).toEqual({
      kind: 'city',
      timeZone: 'Asia/Tokyo',
    });
    expect(detectTimeAsk('東京而家幾點？')).toEqual({
      kind: 'city',
      timeZone: 'Asia/Tokyo',
    });
    expect(detectTimeAsk('what time is it in Tokyo?')).toEqual({
      kind: 'city',
      timeZone: 'Asia/Tokyo',
    });
    expect(detectTimeAsk('東京は今何時？')).toEqual({
      kind: 'city',
      timeZone: 'Asia/Tokyo',
    });

    const yue = answerTimeAsk('而家東京係咩時間？', 'yue', HK_MIDNIGHT_THURSDAY, HK_TZ);
    expect(yue).toContain('東京');
    expect(yue).toContain('凌晨一點半');
    expect(yue).not.toContain('倫敦');
    expect(yue).not.toContain('紐約');
    expect(yue).not.toContain('香港');
    expect(yue).not.toMatch(/我搵到啲資料|零碎嘅網頁文字/);

    const en = answerTimeAsk('what time is it in Tokyo?', 'en', HK_MIDNIGHT_THURSDAY, HK_TZ);
    expect(en).toContain('Tokyo');
    expect(en).toContain('half past one');
    expect(en).not.toContain('London');
    expect(en).not.toContain('New York');

    const ja = answerTimeAsk('東京は今何時？', 'ja', HK_MIDNIGHT_THURSDAY, HK_TZ);
    expect(ja).toContain('東京');
    expect(ja).toContain('時半');
    expect(ja).not.toContain('ロンドン');
  });

  it('answers other tour and extra cities in the selected language', () => {
    const london = answerTimeAsk('what time is it in London?', 'en', HK_MIDNIGHT_THURSDAY, HK_TZ);
    expect(london).toContain('London');
    expect(london).toContain('half past four');
    expect(london).not.toContain('Tokyo');

    const ny = answerTimeAsk('而家紐約係咩時間？', 'yue', HK_MIDNIGHT_THURSDAY, HK_TZ);
    expect(ny).toContain('紐約');
    expect(ny).toContain('上午十一點半');
    expect(ny).not.toContain('東京');

    const sg = answerTimeAsk('而家新加坡係咩時間？', 'yue', HK_MIDNIGHT_THURSDAY, HK_TZ);
    expect(sg).toContain('新加坡');
    expect(sg).toContain('午夜十二點半');

    const paris = answerTimeAsk('現在巴黎幾點？', 'zh', HK_MIDNIGHT_THURSDAY, HK_TZ);
    expect(paris).toContain('巴黎');
  });

  it('does not classify non-time asks (weather / jokes) as time', () => {
    expect(detectTimeAsk('今日係咩天氣？')).toBeNull();
    expect(detectTimeAsk('講個笑話來聽下')).toBeNull();
    expect(detectTimeAsk('明日係咩天氣？')).toBeNull();
    expect(answerTimeAsk('講個笑話來聽下', 'yue')).toBeNull();
  });

  it('serves local and city time through the deterministic local turn', () => {
    const local = serveCompanionLocalTurn({ text: '而家係咩時間？', lang: 'yue' });
    expect(local?.kind).toBe('time');
    expect(local?.line).not.toMatch(/我搵到啲資料|零碎嘅網頁文字/);
    expect(local?.line).toMatch(/點|半/);
    expect(local?.line.length).toBeGreaterThan(6);

    const city = serveCompanionLocalTurn({ text: '而家東京係咩時間？', lang: 'yue' });
    expect(city?.kind).toBe('time');
    expect(city?.line).toContain('東京');
  });

  it('never plans a web lookup or fetches facts for a time ask', async () => {
    for (const text of ['而家係咩時間？', '而家東京係咩時間？', 'what time is it in Tokyo?']) {
      const plan = planTools(text);
      expect(plan.searchQuery, text).toBeUndefined();
      expect(plan.weather || plan.news || plan.where || plan.places || Boolean(plan.recipeQuery), text).toBe(false);
    }
    let calls = 0;
    const fetchImpl: typeof fetch = async () => {
      calls += 1;
      return jsonRes({});
    };
    const live = await gatherLiveContext('而家東京係咩時間？', {
      lang: 'yue',
      fetch: fetchImpl,
      cache: new Map(),
      locate: async () => HK,
    });
    expect(live).toEqual({ prompt: '', spoken: '' });
    expect(calls).toBe(0);
  });

  it('keeps the joke path untouched', () => {
    expect(detectTimeAsk('講個笑話來聽下')).toBeNull();
    expect(expectsConcreteAnswer('講個笑話來聽下')).toEqual({
      kind: 'performance',
      performance: 'joke',
    });
    const r = localFallbackReply('講個笑話來聽下', 'yue');
    expect(allLibraryJokes('yue')).toContain(r.reply);
    expect(r.reply).not.toMatch(/我搵到啲資料|零碎嘅網頁文字/);

    // Deterministic local time also bypasses the failure line in the fallback lane.
    const t = localFallbackReply('而家係咩時間？', 'yue');
    expect(t.reply).toMatch(/你而家大約/);
    expect(t.reply).not.toMatch(/我搵到啲資料|零碎嘅網頁文字/);
  });

  it('wires the deterministic time path before live fetch / LLM', () => {
    const panel = readFileSync(resolve(__dirname, '../components/ChatPanel.tsx'), 'utf8');
    const localAsk = panel.indexOf('serveCompanionLocalTurn({ text, lang, characterId })');
    const liveFetch = panel.indexOf('await clientLiveContext(text, lang, priorUser)');
    expect(localAsk).toBeGreaterThan(-1);
    expect(liveFetch).toBeGreaterThan(localAsk);
    const ask = readFileSync(resolve(__dirname, '../lib/companion-local-asks.ts'), 'utf8');
    expect(ask).toContain('answerTimeAsk(text, lang)');
    const route = readFileSync(resolve(__dirname, '../app/api/chat/route.ts'), 'utf8');
    expect(route).toContain('answerTimeAsk(message, opts.language)');
  });
});
