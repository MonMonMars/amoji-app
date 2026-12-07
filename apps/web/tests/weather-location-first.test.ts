import { afterEach, describe, expect, it } from 'vitest';
import {
  clearLiveCache,
  gatherLiveContext,
  preferLiveReply,
  weatherPlaceLead,
  weatherPlaceName,
  type Place,
} from '../lib/live-tools';

/**
 * Owner 2026-12-07, verbatim: "If you report the weather based on the user
 * location, please say, the location first at the beginning of response".
 *
 * His reply was `而家大約24度 / 體感大約28度 / 陰天 / 薄外套就夠喇` — nothing named
 * the city, so he could not tell whether the number was local or invented.
 * Every weather reply must open with the place the app actually resolved.
 */

const HK: Place = {
  latitude: 22.32,
  longitude: 114.17,
  city: 'Hong Kong',
  region: '',
  country: 'Hong Kong',
  source: 'browser',
};

const BERLIN: Place = {
  latitude: 52.52,
  longitude: 13.405,
  city: 'Berlin',
  region: 'Berlin',
  country: 'Germany',
  source: 'browser',
};

const weatherBody = {
  current: {
    temperature_2m: 28.7,
    apparent_temperature: 30.8,
    weather_code: 51,
    wind_speed_10m: 20.7,
    relative_humidity_2m: 66,
  },
  daily: {
    temperature_2m_max: [29.1],
    temperature_2m_min: [25.2],
    precipitation_probability_max: [43],
  },
};

const jsonRes = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const weatherFetch: typeof fetch = async (input) => {
  const url = String(input);
  if (url.includes('api.open-meteo.com')) return jsonRes(weatherBody);
  return jsonRes({}, 404);
};

const gather = (text: string, lang: 'en' | 'yue' | 'zh' | 'ja', place: Place | null) =>
  gatherLiveContext(text, {
    lang,
    fetch: weatherFetch,
    cache: new Map(),
    locate: async () => place,
  });

afterEach(() => clearLiveCache());

describe('weather: the resolved place is the first clause in every locale', () => {
  it('opens the Cantonese temp answer with the city, then the same numbers', async () => {
    const live = await gather('而家幾多度？', 'yue', HK);
    // Owner's example shape: 香港，而家大約24度…
    expect(live.spoken).toMatch(/^Hong Kong，而家/);
    expect(live.spoken).toContain('29度');
    expect(live.spoken).toContain('31度'); // feels-like 30.8
    expect(live.spoken).toContain('落毛毛雨');
    expect(live.spoken).toContain('保重');
  });

  it('names the city the app actually resolved, never a default one', async () => {
    const live = await gather("what's the weather here?", 'en', BERLIN);
    expect(live.spoken).toMatch(/^Berlin/);
    expect(live.spoken).not.toContain('Hong Kong');
    expect(live.spoken).toMatch(/12°|29°/);
  });

  it('keeps the place first in English, Mandarin and Japanese', async () => {
    const en = await gather("what's the weather here?", 'en', HK);
    expect(en.spoken).toMatch(/^Hong Kong — it's about 29°/);

    const zh = await gather('今天天气怎么样', 'zh', HK);
    expect(zh.spoken).toMatch(/^Hong Kong，这会儿大约29度/);

    const ja = await gather('今日の天気は？', 'ja', HK);
    expect(ja.spoken).toMatch(/^Hong Kong、今だいたい29度/);
  });

  it('never reads the raw fetch back: no coordinates, no JSON, no °C feed units', async () => {
    const live = await gather("what's the weather here?", 'yue', HK);
    expect(live.spoken).not.toMatch(/latitude|longitude|52\.52|22\.32|114\.17/);
    expect(live.spoken).not.toContain('°C');
    expect(live.spoken).not.toContain('{');
    expect(live.spoken).not.toContain('"current"');
  });

  it('keeps the model reply from dropping the city: the fact line wins', async () => {
    const live = await gather("what's the weather here?", 'en', HK);
    const modelSaid = "It's about 29° and drizzling right now. Take care!";
    // A reply that names no city must not replace the location-first line.
    expect(preferLiveReply(modelSaid, live.prompt, live.spoken, 'en')).toBe(live.spoken);
  });
});

describe('weather: an unknown location never becomes an invented city', () => {
  it('says the city is unknown instead of naming one', async () => {
    const live = await gather('天氣點呀？', 'yue', null);
    expect(live.spoken).toContain('未知');
    expect(live.spoken).not.toMatch(/Hong Kong|香港|London|Tokyo|New York/);
    // It asks the user to allow location / set a city, rather than guessing.
    expect(live.spoken).toMatch(/定位|城市/);
  });

  it('has a defensive unknown lead for an empty or deictic label', () => {
    for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
      const lead = weatherPlaceLead(lang, '');
      expect(lead.length).toBeGreaterThan(4);
      expect(lead).not.toMatch(/Hong Kong|香港/);
    }
    expect(weatherPlaceLead('yue', '')).toMatch(/未知/);
    expect(weatherPlaceLead('en', '')).toMatch(/don't know your city/i);
    // Deictics and the placeLabel fallback are not a city name.
    expect(weatherPlaceName('here')).toBeNull();
    expect(weatherPlaceName('your area')).toBeNull();
    expect(weatherPlaceName('   ')).toBeNull();
    expect(weatherPlaceName('未知')).toBeNull();
    expect(weatherPlaceName('Hong Kong')).toBe('Hong Kong');
  });
});
