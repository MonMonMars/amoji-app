import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  browserGeolocationPermission,
  clearLiveCache,
  clearManualPlace,
  clientLiveContext,
  detectWeatherFocus,
  detectWeatherSpan,
  gatherLiveContext,
  manualPlace,
  planTools,
  resolveDevicePlace,
  setManualPlace,
  type GeoLike,
  type Place,
} from '../lib/live-tools';

/**
 * J-224 — owner report 2026-12-26 (verbatim):
 *
 *   「未來幾日天氣預報點呀？」
 *   岡本 麻由：
 *   「我仲未知你喺邊，請喺瀏覽器批准定位，或者去設定（齒輪）寫城市，再問天氣。」
 *   "Same old problem. It cannot detect the location even I have open the location."
 *
 * Root cause (rule 16 seam rewrite):
 *   1. extractPlace matched 「未來幾日天氣」 and accepted "未來幾日" as a city.
 *   2. planUtterance then set placeQuery="未來幾日" → needsDevice=false, so
 *      geocodeName("未來幾日") returned null and opts.locate() was never called.
 *   3. gatherLiveContext saw weather && !place → sayAskLocation() refusal.
 *   4. resolveDevicePlace latched session DENY_KEY without consulting the
 *      Permissions API; a granted browser permission could stay locked out.
 *   5. A failed placeQuery & a saved coordinate fix (gate Allow) did not
 *      fall back to / resolve fast enough for weather.
 *
 * This suite pins the explicit model: day horizons are never cities, granted
 * permission / saved fix / cached place / manual city are all resolved, and
 * the refusal line only appears when no place genuinely exists.
 */

const HK_COORDS = { latitude: 22.32, longitude: 114.17 };

const weatherBody = {
  current: {
    temperature_2m: 21.4,
    apparent_temperature: 22.0,
    weather_code: 1,
    wind_speed_10m: 12.0,
    relative_humidity_2m: 68,
  },
  daily: {
    time: [
      '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29',
      '2026-12-30', '2026-12-31', '2027-01-01',
    ],
    temperature_2m_max: [23, 21, 19, 24, 25, 22, 20],
    temperature_2m_min: [17, 16, 15, 18, 19, 17, 16],
    precipitation_probability_max: [20, 70, 35, 10, 10, 45, 25],
    weather_code: [1, 61, 3, 0, 0, 80, 2],
  },
};

const reverseGeoBody = {
  city: 'Hong Kong',
  principalSubdivision: '',
  countryName: 'Hong Kong',
  countryCode: 'HK',
};

const ipBody = {
  city: 'Hong Kong',
  region: 'Hong Kong',
  country: 'Hong Kong',
  country_code: 'HK',
  latitude: '22.32',
  longitude: '114.17',
};

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function kv(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => { map.set(k, String(v)); },
    removeItem: (k: string) => { map.delete(k); },
    raw: map,
  };
}

/** Fetch double that records every URL requested. */
function recorder(handlers: Array<{ match: string; body: unknown; status?: number }> = []) {
  const urls: string[] = [];
  const all: Array<{ match: string; body: unknown; status?: number }> = [
    { match: 'api.open-meteo.com/v1/forecast', body: weatherBody },
    { match: 'api.bigdatacloud.net/data/reverse-geocode-client', body: reverseGeoBody },
    { match: 'get.geojs.io/v1/ip/geo', body: ipBody },
    ...handlers,
  ];
  const fetchImpl = (async (input: RequestInfo | URL) => {
    const url = String(input);
    urls.push(url);
    const hit = all.find((h) => url.includes(h.match));
    return hit ? jsonRes(hit.body, hit.status ?? 200) : jsonRes({}, 404);
  }) as typeof fetch;
  return { urls, fetchImpl };
}

const geoReturning = (coords = HK_COORDS, calls?: { n: number }): GeoLike => ({
  getCurrentPosition(success) {
    if (calls) calls.n += 1;
    setTimeout(() => success({ coords }), 5);
  },
});

const geoHanging = (calls?: { n: number }): GeoLike => ({
  getCurrentPosition() {
    if (calls) calls.n += 1;
    /* never calls back — iPhone Safari non-gesture hang */
  },
});

const geoDenying = (calls?: { n: number }): GeoLike => ({
  getCurrentPosition(_ok, err) {
    if (calls) calls.n += 1;
    setTimeout(() => err?.({ code: 1 }), 5);
  },
});

const REFUSAL_YUE = '我仲未知你喺邊';

afterEach(() => {
  clearLiveCache();
  vi.unstubAllGlobals();
  delete process.env.NEXT_PUBLIC_AMOJI_TOOLS;
  delete process.env.AMOJI_TOOLS;
});

describe('J-224 forecast horizon words are never extracted as a city', () => {
  it('plans the owner question as a local weather forecast, not a city lookup', () => {
    const plan = planTools('未來幾日天氣預報點呀？');
    expect(plan.weather).toBe(true);
    expect(plan.placeQuery).toBeUndefined();
    expect(plan.needsDevice).toBe(true);
    expect(detectWeatherFocus('未來幾日天氣預報點呀？')).toBe('forecast');
    expect(detectWeatherSpan('未來幾日天氣預報點呀？')).toBe('days');
  });

  it('filters every upcoming-days phrase in Cantonese, Mandarin, English and Japanese', () => {
    const asks = [
      '未來幾日天氣點呀？',
      '未来几天的天气预报',
      '呢幾日天氣預報',
      '之後幾日天氣點呀？',
      '往後幾日會唔會落雨？',
      '今後數日天氣預報',
      '這幾日天氣點樣？',
      '未来几天天气怎么样',
      'what is the forecast for the next few days?',
      'next few days weather',
      '7-day forecast',
      'multi-day forecast',
      'この先の天気予報',
      '今後数日の天気',
    ];
    for (const ask of asks) {
      const plan = planTools(ask);
      expect(plan.weather, ask).toBe(true);
      expect(plan.placeQuery, ask).toBeUndefined();
      expect(plan.needsDevice, ask).toBe(true);
    }
  });

  it('still extracts real cities alongside a forecast horizon', () => {
    expect(planTools('東京天氣').placeQuery).toBe('東京');
    expect(planTools('香港今日天氣').placeQuery).toBe('香港');
    expect(planTools('香港未來幾日天氣預報').placeQuery).toBe('香港');
    expect(planTools('東京未來幾天天氣').placeQuery).toBe('東京');
    expect(planTools('weather in Paris').placeQuery).toBe('Paris');
    expect(planTools('Tokyo forecast').placeQuery).toBe('Tokyo');
  });
});

describe('J-224 granted permission + coordinates drives the weather forecast', () => {
  it('uses already-granted geolocation without another gesture and answers with multi-day data', async () => {
    const { urls, fetchImpl } = recorder();
    const storage = kv();
    const session = kv();
    const calls = { n: 0 };
    const place = await resolveDevicePlace({
      fetch: fetchImpl,
      geolocation: geoReturning(HK_COORDS, calls),
      storage,
      session,
      permission: 'granted',
      cache: new Map(),
    });
    expect(calls.n).toBe(1);
    expect(place).not.toBeNull();
    expect(place!.latitude).toBeCloseTo(HK_COORDS.latitude);
    expect(place!.longitude).toBeCloseTo(HK_COORDS.longitude);
    expect(place!.city).toBe('Hong Kong');
    expect(place!.source).toBe('browser');
    // Cached so the next turn never needs GPS again.
    expect(storage.getItem('amoji.place.v1')).toBeTruthy();
    expect(storage.getItem('amoji.place.fix.v1')).toBeTruthy();

    const live = await gatherLiveContext('未來幾日天氣預報點呀？', {
      lang: 'yue',
      fetch: fetchImpl,
      cache: new Map(),
      storage: kv(),
      locate: async () => resolveDevicePlace({
        fetch: fetchImpl,
        geolocation: null,
        storage,
        session,
        permission: 'granted',
        cache: new Map(),
      }),
    });
    const weatherUrl = urls.find((u) => u.includes('api.open-meteo.com/v1/forecast')) ?? '';
    expect(weatherUrl).toContain('forecast_days=7');
    expect(weatherUrl).toContain(`latitude=${HK_COORDS.latitude}`);
    expect(weatherUrl).toContain(`longitude=${HK_COORDS.longitude}`);
    expect(live.spoken).toContain('Hong Kong');
    expect(live.spoken).toContain('之後幾日');
    expect(live.spoken).not.toContain(REFUSAL_YUE);
    expect(live.spoken).not.toContain('批准定位');
    expect(live.spoken).not.toContain('寫城市');
    expect(live.prompt).toContain('Weather:');
  });

  it('a granted permission overrides a stale tab deny flag', async () => {
    const { fetchImpl } = recorder();
    const storage = kv();
    const session = kv({ 'amoji.geo.denied': '1' });
    const calls = { n: 0 };
    const place = await resolveDevicePlace({
      fetch: fetchImpl,
      geolocation: geoReturning(HK_COORDS, calls),
      storage,
      session,
      permission: 'granted',
      cache: new Map(),
    });
    expect(calls.n).toBe(1);
    expect(place?.source).toBe('browser');
    expect(session.getItem('amoji.geo.denied')).toBeNull();
  });

  it('a denied permission skips GPS and never resurrects the refusal while IP/cache exists', async () => {
    const { fetchImpl } = recorder();
    const storage = kv();
    const session = kv();
    const calls = { n: 0 };
    const place = await resolveDevicePlace({
      fetch: fetchImpl,
      geolocation: geoReturning(HK_COORDS, calls),
      storage,
      session,
      permission: 'denied',
      cache: new Map(),
    });
    expect(calls.n).toBe(0);
    expect(place?.source).toBe('ip');
    expect(session.getItem('amoji.geo.denied')).toBe('1');
  });
});

describe('J-224 cached place and gate pre-warm fix are reused in chat', () => {
  it('reuses the cached browser place without touching geolocation', async () => {
    const { fetchImpl } = recorder();
    const stored = JSON.stringify({
      latitude: 22.32, longitude: 114.17, city: 'Hong Kong', region: '', country: 'Hong Kong',
      countryCode: 'HK', source: 'browser', at: Date.now(),
    });
    const storage = kv({ 'amoji.place.v1': stored });
    const calls = { n: 0 };
    const place = await resolveDevicePlace({
      fetch: fetchImpl,
      geolocation: geoReturning(HK_COORDS, calls),
      storage,
      session: kv(),
      permission: 'granted',
      cache: new Map(),
    });
    expect(calls.n).toBe(0);
    expect(place?.city).toBe('Hong Kong');
  });

  it('reuses the pre-warmed fix from the /select gate「允許用位置」even when chat GPS hangs', async () => {
    const { urls, fetchImpl } = recorder();
    const storage = kv({
      'amoji.place.fix.v1': JSON.stringify({ latitude: 22.32, longitude: 114.17, at: Date.now() }),
    });
    const calls = { n: 0 };
    const started = Date.now();
    const place = await resolveDevicePlace({
      fetch: fetchImpl,
      geolocation: geoHanging(calls),
      storage,
      session: kv(),
      permission: 'granted',
      cache: new Map(),
    });
    // Saved fix is authoritative — it answers promptly without waiting the 7s GPS ceiling.
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(place).not.toBeNull();
    expect(place!.latitude).toBeCloseTo(22.32);
    expect(place!.longitude).toBeCloseTo(114.17);
    expect(place!.source).toBe('browser');
    expect(urls.some((u) => u.includes('bigdatacloud'))).toBe(true);
  });

  it('answers the Cantonese forecast from the pre-warmed fix with no refusal', async () => {
    const { fetchImpl } = recorder();
    const storage = kv({
      'amoji.place.fix.v1': JSON.stringify({ latitude: 22.32, longitude: 114.17, at: Date.now() }),
    });
    const live = await gatherLiveContext('未來幾日天氣預報點呀？', {
      lang: 'yue',
      fetch: fetchImpl,
      cache: new Map(),
      storage: kv(),
      locate: async () => resolveDevicePlace({
        fetch: fetchImpl,
        geolocation: geoHanging(),
        storage,
        session: kv(),
        permission: 'granted',
        cache: new Map(),
      }),
    });
    expect(live.spoken).not.toContain(REFUSAL_YUE);
    expect(live.spoken).toContain('Hong Kong');
    expect(live.spoken).toContain('之後幾日');
  });
});

describe('J-224 failed city geocode falls back to device location instead of the refusal', () => {
  it('uses locate() when an extracted placeQuery cannot be geocoded', async () => {
    const { fetchImpl } = recorder();
    const locate = vi.fn(async (): Promise<Place> => ({
      latitude: 22.32, longitude: 114.17, city: 'Hong Kong', region: '', country: 'Hong Kong',
      countryCode: 'HK', source: 'browser',
    }));
    const live = await gatherLiveContext('東京天氣', {
      lang: 'yue',
      fetch: fetchImpl,
      cache: new Map(),
      storage: kv(),
      locate,
    });
    expect(locate).toHaveBeenCalledTimes(1);
    expect(live.spoken).not.toContain(REFUSAL_YUE);
    expect(live.spoken).toContain('Hong Kong');
  });
});

describe('J-224 truly unknown location stays honest and actionable', () => {
  it('returns null only when every source fails', async () => {
    const fetchImpl = (async () => jsonRes({}, 404)) as typeof fetch;
    const place = await resolveDevicePlace({
      fetch: fetchImpl,
      geolocation: geoDenying(),
      storage: kv(),
      session: kv(),
      permission: 'denied',
      cache: new Map(),
    });
    expect(place).toBeNull();
  });

  it('says the actionable Cantonese refusal only when no place exists at all', async () => {
    const { fetchImpl } = recorder();
    const live = await gatherLiveContext('未來幾日天氣預報點呀？', {
      lang: 'yue',
      fetch: fetchImpl,
      cache: new Map(),
      storage: kv(),
      locate: async () => null,
    });
    expect(live.spoken).toContain('我仲未知你喺邊');
    expect(live.spoken).toContain('批准定位');
    expect(live.spoken).toContain('寫城市');
    expect(live.prompt).toContain('need a city');
  });
});

describe('J-224 Settings city persists and is used for weather', () => {
  it('pins a manual city over geolocation and survives clearManualPlace for re-asking', async () => {
    const reverse = {
      query: 'Osaka',
      results: [{
        name: 'Osaka', latitude: 34.69, longitude: 135.5,
        admin1: 'Osaka', country: 'Japan', country_code: 'JP',
      }],
    };
    const { fetchImpl, urls } = recorder([{ match: 'geocoding-api.open-meteo.com', body: reverse }]);
    const storage = kv();
    const session = kv({ 'amoji.geo.denied': '1' });
    const saved = await setManualPlace({ query: 'Osaka', lang: 'yue', fetch: fetchImpl, storage, cache: new Map() });
    expect(saved).not.toBeNull();
    expect(saved!.source).toBe('manual');
    expect(manualPlace(storage)?.city).toBe('Osaka');

    const calls = { n: 0 };
    const resolved = await resolveDevicePlace({
      fetch: fetchImpl,
      geolocation: geoReturning(HK_COORDS, calls),
      storage,
      session,
      permission: 'granted',
      cache: new Map(),
    });
    expect(calls.n).toBe(0);
    expect(resolved?.source).toBe('manual');
    expect(resolved?.city).toBe('Osaka');

    const live = await gatherLiveContext('未來幾日天氣預報點呀？', {
      lang: 'yue',
      fetch: fetchImpl,
      cache: new Map(),
      storage: kv(),
      locate: async () => resolved,
    });
    const weatherUrl = urls.find((u) => u.includes('api.open-meteo.com/v1/forecast')) ?? '';
    expect(weatherUrl).toContain('latitude=34.69');
    expect(weatherUrl).toContain('longitude=135.5');
    expect(live.spoken).toContain('Osaka');
    expect(live.spoken).not.toContain(REFUSAL_YUE);

    // Switching back to device location re-consults the browser permission.
    clearManualPlace(storage, session);
    expect(manualPlace(storage)).toBeNull();
    expect(session.getItem('amoji.geo.denied')).toBeNull();
  });
});

describe('J-224 browser permission and client entry wiring', () => {
  it('reads the Permissions API state without prompting', async () => {
    vi.stubGlobal('navigator', {
      permissions: { query: async () => ({ state: 'granted' }) },
    });
    expect(await browserGeolocationPermission()).toBe('granted');
    vi.stubGlobal('navigator', {
      permissions: { query: async () => { throw new Error('unsupported'); } },
    });
    expect(await browserGeolocationPermission()).toBe('unknown');
  });

  it('clientLiveContext picks up granted browser permission and answers without a gesture', async () => {
    const { fetchImpl } = recorder();
    const local = kv();
    const session = kv({ 'amoji.geo.denied': '1' });
    Object.defineProperty(globalThis, 'localStorage', { value: local, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: session, configurable: true });
    vi.stubGlobal('navigator', {
      permissions: { query: async () => ({ state: 'granted' }) },
      geolocation: geoReturning(HK_COORDS),
    });
    const prevFetch = globalThis.fetch;
    globalThis.fetch = fetchImpl;
    try {
      const live = await clientLiveContext('未來幾日天氣預報點呀？', 'yue');
      expect(live.spoken).toContain('Hong Kong');
      expect(live.spoken).toContain('之後幾日');
      expect(live.spoken).not.toContain(REFUSAL_YUE);
      expect(session.getItem('amoji.geo.denied')).toBeNull();
    } finally {
      globalThis.fetch = prevFetch;
    }
  });

  it('ChatPanel normal chat turn passes typed text into clientLiveContext (source wiring)', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const panel = readFileSync(join(__dirname, '..', 'components', 'ChatPanel.tsx'), 'utf8');
    expect(panel).toContain('const live = await clientLiveContext(text, lang, priorUser);');
  });
});
