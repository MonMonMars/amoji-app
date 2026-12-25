import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isJunkNewsHeadline, newsSpokenHonestTell, sayWeather } from '../lib/live-tools';
import { isExerciseContinueCue } from '../lib/exercises';
import {
  fitAssistantReply,
  isTypedGreeting,
  keepSelectedCharacterName,
  toSpokenYue,
  typedGreetingReply,
} from '../lib/spoken-lang';
import { formatTaleForSpeech } from '../lib/classic-fairy-tales';
import { serveLocalLibraryTurn } from '../lib/companion-reply';
import { APP_REVISION } from '../lib/revision';

describe('J-184 phase-button answers', () => {
  it('does not treat a different exercise chip as the next yoga step', () => {
    expect(isExerciseContinueCue('教我功夫啦', 'yoga')).toBe(false);
    expect(isExerciseContinueCue('一齊打太極', 'yoga')).toBe(false);
    expect(isExerciseContinueCue('一齊熱身', 'yoga')).toBe(false);
    expect(isExerciseContinueCue('跟住', 'yoga')).toBe(true);
  });

  it('keeps weather facts free of the news headline disclaimer', () => {
    const src = readFileSync(resolve(__dirname, '../components/ChatPanel.tsx'), 'utf8');
    expect(src).toContain("id === 'weather' ? spokenRaw : newsSpokenHonestTell(lang, spokenRaw)");
    expect(src).toContain('fitAssistantReply(');
    const weather = sayWeather('yue', 'Kowloon, Hong Kong', {
      line: '8C clear',
      temp: 8,
      feels: 7,
      low: 6,
      high: 12,
      code: 0,
      hasRange: true,
      wind: 10,
      humidity: 50,
      rain: 0,
      outlook: '',
    }, false);
    expect(weather).toMatch(/而家大約8度/);
    expect(weather).not.toMatch(/搵到嘅標題/);
    expect(newsSpokenHonestTell('yue', weather)).toMatch(/搵到嘅標題/);
  });

  it('does not bolt the headline disclaimer onto a news miss', () => {
    expect(newsSpokenHonestTell('zh', '我这会儿找不到新闻。')).toBe('我这会儿找不到新闻。');
    expect(newsSpokenHonestTell('yue', '我而家搵唔到新聞。')).toBe('我而家搵唔到新聞。');
  });

  it('rejects AI fund / index / TradingView junk headlines', () => {
    expect(isJunkNewsHeadline('Virtus Artificial Intelligence & Technology Opportunities Fund的Enterprise value to EBIT')).toBe(true);
    expect(isJunkNewsHeadline('ROBO Global Artificial Intelligence US Listed Index圖表，ICE:THNQUS指數')).toBe(true);
    expect(isJunkNewsHeadline('Virtus Artificial Intelligence amp; Technology Opportunities Fund')).toBe(true);
    expect(isJunkNewsHeadline('人工智能模型幫醫生更快整理病歷')).toBe(false);
    expect(isJunkNewsHeadline('TCW Artificial Intelligence Equity N TGJNX 季節性回報圖表')).toBe(true);
    expect(isJunkNewsHeadline('自助餐優惠 西環萬怡酒店MoMo Café自助餐優惠！ 聖誕及除夕午餐HK 238')).toBe(true);
    expect(isJunkNewsHeadline('自助餐優惠 香港文華東方酒店快船廊節日優惠！ 半自助午餐HK 625')).toBe(true);
  });

  it('fits assistant replies to Traditional Chinese and spoken Cantonese phrases', () => {
    expect(fitAssistantReply('这会儿大约8度，晴。出门前加件外套。', 'zh')).toMatch(/這會兒大約8度/);
    expect(fitAssistantReply('这会儿大约8度，晴。', 'zh')).not.toMatch(/[这会儿门]/);
    expect(toSpokenYue('今天有什麼新聞？我們現在去這裡。')).toBe('今日有咩新聞？我哋而家去呢度。');
    expect(fitAssistantReply('今天天气怎么样？', 'yue')).toMatch(/今日/);
    expect(fitAssistantReply('美國雜誌公布其評選的十大科學突破，人工智能對數學研究的影響獲評年度頭號突破。', 'yue')).toMatch(/嘅/);
    expect(fitAssistantReply('美國雜誌公布其評選的十大科學突破，人工智能對數學研究的影響獲評年度頭號突破。', 'yue')).not.toMatch(/的/);
    expect(fitAssistantReply('這款眼鏡的電池續航較上代提升，官方同時表示支持廣東話。', 'yue')).toMatch(/呢款眼鏡嘅電池續航/);
    expect(fitAssistantReply('這款眼鏡的電池續航較上代提升，官方同時表示支持廣東話。', 'yue')).not.toMatch(/的|這款/);
    expect(toSpokenYue('其他目的的確存在。')).toBe('其他目的的確存在。');
    expect(toSpokenYue('原有的月費用戶亦可以升級，所有的舊手錶都要重設。')).toBe('原有嘅月費用戶亦可以升級，所有嘅舊手錶都要重設。');
    expect(toSpokenYue('有的時候我也會想，有的人喜歡晴天。')).toBe('有的時候我也會想，有的人喜歡晴天。');
    expect(fitAssistantReply('一起吃饭，秘密在这里。', 'zh')).toBe('一起吃飯，秘密在這裡。');
    expect(fitAssistantReply('一起吃饭，秘密在这里。', 'zh')).not.toMatch(/喫|祕|這裏/);
    expect(fitAssistantReply('農場裏有只晚出生的小鴨。', 'zh')).toBe('農場裡有隻晚出生的小鴨。');
    expect(fitAssistantReply('农场里有只晚出生的小鸭。', 'zh')).toBe('農場裡有隻晚出生的小鴨。');
    expect(fitAssistantReply('他只有一只小鸭。', 'zh')).toBe('他只有一隻小鴨。');
    expect(fitAssistantReply('站好，放松肩膀。跟着我。', 'zh')).toBe('站好，放鬆肩膀。跟著我。');
  });

  it('speaks zh fairy tales in Traditional characters', () => {
    const line = formatTaleForSpeech({
      id: 't',
      slug: 'ugly',
      length: 'short',
      author: 'Andersen',
      credit: 'public-domain Andersen',
      sourceUrl: 'https://www.gutenberg.org/',
      title: { en: 'Ugly', yue: '醜小鴨', zh: '丑小鸭', ja: 'みにくい' },
      text: { en: 'Once a duck.', yue: '從前有隻鴨。', zh: '从前有只小鸭。', ja: 'むかし。' },
    }, 'zh');
    expect(line).toMatch(/醜小鴨|從前/);
    expect(line).not.toMatch(/丑小鸭|从前/);
  });

  it('keeps a personal-talk follow-up question and does not treat little secret as short', async () => {
    const { scrubCompanionSpoken } = await import('../lib/spoken-line-sanity');
    const { detectLibraryLength } = await import('../lib/library-length');
    const line = serveLocalLibraryTurn({
      text: '跟我說說心裡話',
      lang: 'zh',
      demoPhaseId: 'personalTalk',
      fromChip: true,
      rotationIndex: 0,
    })?.line ?? '';
    expect(line).toMatch(/日常小事/);
    expect(scrubCompanionSpoken(line)).toMatch(/舒服一點/);
    expect(detectLibraryLength('tell me a little secret')).toBeNull();
  });

  it('answers chat / learn / recipe / trip chips from the local library', () => {
    expect(serveLocalLibraryTurn({ text: '同我傾吓偈', lang: 'yue', demoPhaseId: 'chat', fromChip: true })?.line).toMatch(/傾|聽/);
    expect(serveLocalLibraryTurn({ text: '教我一樣簡單嘢', lang: 'yue', demoPhaseId: 'learn', fromChip: true })?.line.length).toBeGreaterThan(8);
    expect(serveLocalLibraryTurn({ text: '畀個簡單食譜我', lang: 'yue', demoPhaseId: 'recipe', fromChip: true })?.line).toMatch(/蛋|湯|燕麥|炒|煮|意粉|青瓜/);
    expect(serveLocalLibraryTurn({ text: '畀個輕鬆出遊主意我', lang: 'yue', demoPhaseId: 'trip', fromChip: true })?.line).toMatch(/公園|碼頭|街|週末|半日/);
  });

  it('names the tapped library chip in the spoken reply', () => {
    expect(serveLocalLibraryTurn({ text: '講個笑話俾我聽', lang: 'yue', demoPhaseId: 'joke', fromChip: true })?.line).toMatch(/笑話/);
    expect(serveLocalLibraryTurn({ text: '俾我一個實用生活小貼士', lang: 'yue', demoPhaseId: 'tip', fromChip: true })?.line).toMatch(/小貼士/);
    expect(serveLocalLibraryTurn({ text: 'tell me a fun fact', lang: 'en', demoPhaseId: 'funFact', fromChip: true })?.line).toMatch(/^Fun fact:/);
  });

  it('starts tag with a spoken line that names the game', async () => {
    const { actionGameStartLine } = await import('../lib/minigames/start-line');
    expect(actionGameStartLine('tag', 'yue')).toMatch(/捉人/);
    expect(actionGameStartLine('tag', 'zh')).toMatch(/捉人/);
    expect(actionGameStartLine('tag', 'ja')).toMatch(/鬼ごっこ/);
    expect(actionGameStartLine('tag', 'en')).toMatch(/tag/i);
  });

  it('shows Traditional labels on 繁體中文 chips', async () => {
    const { demoPhaseLabel } = await import('../lib/demo-phase');
    expect(demoPhaseLabel('weather', 'zh')).toBe('天氣');
    expect(demoPhaseLabel('joke', 'zh')).toBe('笑話');
    expect(demoPhaseLabel('learn', 'zh')).toBe('學習');
  }, 15000);

  it('does not hand Chinese headlines to English or Japanese news', async () => {
    const { preferHeadlinesForLang, portalNewsFeedUrls, newsPackForRegion } = await import('../lib/live-tools');
    expect(preferHeadlinesForLang('en', [{ title: '香港新聞標題' }])).toEqual([]);
    expect(preferHeadlinesForLang('ja', [{ title: '香港新聞標題' }])).toEqual([]);
    expect(portalNewsFeedUrls('HK', 'en').join(' ')).not.toMatch(/hk01|zh-hk|zh-HK/);
    expect(portalNewsFeedUrls('HK', 'ja').join(' ')).toMatch(/www\.nhk\.or\.jp/);
    expect(portalNewsFeedUrls('HK', 'ja').join(' ')).not.toMatch(/www3\.nhk\.or\.jp/);
    expect(portalNewsFeedUrls('HK', 'ja').join(' ')).not.toMatch(/hk01|zh-hk|zh-HK|msn\.com|yahoo/);
    expect(preferHeadlinesForLang('ja', [{ title: 'A local English headline' }])).toEqual([]);
    expect(newsPackForRegion('HK', 'zh').hl).toBe('zh-TW');
    const { newsTopicQuery, newsTopicMatches } = await import('../lib/live-tools');
    expect(newsTopicQuery('ai', 'ja')).toMatch(/人工知能/);
    expect(newsTopicMatches('ai', '生成AIの新サービス')).toBe(true);
    expect(newsTopicMatches('ai', '人工知能が医療画像を読む')).toBe(true);
  });

  it('answers a typed hello with the selected character name', () => {
    expect(isTypedGreeting('你好')).toBe(true);
    expect(typedGreetingReply('yue', '佐藤 美咲')).toMatch(/佐藤 美咲/);
    expect(typedGreetingReply('yue', '佐藤 美咲')).not.toMatch(/Mochi/);
    expect(keepSelectedCharacterName('我係 Mochi，好高興識你。', '佐藤 美咲')).toBe('我係佐藤 美咲，好高興識你。');
    expect(keepSelectedCharacterName('你好！ 我係Mayu，很高興認識你。', '佐藤 美咲')).toBe('你好！ 我係佐藤 美咲，很高興認識你。');
    expect(keepSelectedCharacterName("Hi, I'm Akira, nice to talk to you again.", 'Misaki Sato')).toBe("Hi, I'm Misaki Sato, nice to talk to you again.");
    const src = readFileSync(resolve(__dirname, '../components/ChatPanel.tsx'), 'utf8');
    expect(src).toContain('isTypedGreeting(text)');
    expect(src).toContain('typedGreetingReply(lang, characterSpeechName ?? characterName)');
    expect(src).toContain('chipGen !== sendGenRef.current');
  });

  it('searches AI news with news verbs and ignores finance-only results', async () => {
    const { newsTopicQuery, topicalHeadlineMatches } = await import('../lib/live-tools');
    for (const lang of ['yue', 'zh'] as const) {
      const q = newsTopicQuery('ai', lang);
      expect(q).toMatch(/人工智能/);
      expect(q).toMatch(/-ETF/);
      expect(topicalHeadlineMatches(q, 'Google 推出全新高效率 AI 模型 Gemini Helium')).toBe(true);
      expect(topicalHeadlineMatches(q, '某基金 季節性回報圖表 - 股票')).toBe(false);
    }
    const en = newsTopicQuery('ai', 'en');
    expect(en).toMatch(/artificial intelligence/);
    expect(topicalHeadlineMatches(en, 'Expanding our safeguards on AI research')).toBe(true);
    expect(topicalHeadlineMatches(en, 'A stock fund price chart')).toBe(false);
    const ja = newsTopicQuery('ai', 'ja');
    expect(ja).toMatch(/人工知能/);
    expect(topicalHeadlineMatches(ja, 'Meta、ローカルで動作するAIモデルを公開')).toBe(true);
    expect(topicalHeadlineMatches(ja, 'ETF 株価 チャート')).toBe(false);
  });

  it('retries a failed weather fetch once instead of missing the forecast', async () => {
    const { gatherLiveContext } = await import('../lib/live-tools');
    const weatherBody = {
      current: {
        temperature_2m: 21.4,
        apparent_temperature: 20.6,
        weather_code: 0,
        wind_speed_10m: 12,
        relative_humidity_2m: 60,
      },
      daily: {
        temperature_2m_max: [23.1],
        temperature_2m_min: [17.2],
        precipitation_probability_max: [10],
      },
    };
    let calls = 0;
    const fetchImpl = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('api.open-meteo.com')) {
        calls += 1;
        if (calls === 1) return new Response('busy', { status: 503 });
        return new Response(JSON.stringify(weatherBody), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    };
    const live = await gatherLiveContext('天氣點呀？', {
      lang: 'yue',
      fetch: fetchImpl as typeof fetch,
      cache: new Map(),
      locate: async () => ({
        latitude: 22.32,
        longitude: 114.17,
        city: 'Hong Kong',
        region: '',
        country: 'Hong Kong',
        source: 'browser',
      }),
    });
    expect(calls).toBe(2);
    expect(live.spoken).toMatch(/21|22|晴/);
  });

  it('bumps the revision triad together', () => {
    expect(APP_REVISION).toBe('r2026-12-25.535');
    expect(readFileSync(resolve(__dirname, '../public/revision.txt'), 'utf8').trim()).toBe('r2026-12-25.535');
    expect(readFileSync(resolve(__dirname, '../public/sw.js'), 'utf8')).toContain("amoji-r2026-12-25.535");
  });
});



