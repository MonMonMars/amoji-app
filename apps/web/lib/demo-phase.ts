'use client';

import { ownerVisibleDemoPhaseButtons } from './owner-picker-decisions';
// Demo-phase chips above the chat composer — one-tap tutorials for what
// the character can do when the user would rather not talk or type (esp.
// iPhone). Labels stay short; each chip carries several prompt facets so
// repeat taps rotate content (weather: temp → forecast → wind, …).

import type { Lang } from './prefs';
import { fitUiScript } from './cjk-script';
import { PHASE_EXTRA_PROMPTS } from './phase-extra-prompts';
export type DemoPhaseId =
  | 'weather'
  | 'news'
  | 'aiNews'
  | 'personalTalk'
  | 'secretTalk'
  | 'joke'
  | 'chat'
  | 'learn'
  | 'recipe'
  | 'trip'
  | 'poem'
  | 'tip'
  | 'story'
  | 'music'
  | 'listenMusic'
  | 'listenSong'
  | 'singSong'
  | 'dance'
  | 'sing'
  | 'funFact'
  | 'yoga'
  | 'kungfu'
  | 'taichi'
  | 'stretch'
  | 'jog'
  | 'eat'
  | 'piano'
  | 'violin'
  | 'duet'
  | 'funScience'
  | 'tag'
  | 'watchingStars'
  | 'time';

export type DemoPhaseButton = {
  id: DemoPhaseId;
  /** Tiny chip label — keep ≤ ~6 CJK / ~10 Latin chars. */
  label: Record<Lang, string>;
  /**
   * Spoken/typed user lines fired on tap. Index 0 is the classic ask;
   * later indices rotate on repeat taps of the same chip.
   */
  prompts: Record<Lang, readonly string[]>;
};

/** First prompt for a lang — used by tests that only need the default ask. */
export function demoPhasePrimaryPrompt(btn: DemoPhaseButton, lang: Lang): string {
  return fitUiScript(btn.prompts[lang][0] ?? '', lang);
}

const DEMO_PHASE_BUTTONS_BASE: readonly DemoPhaseButton[] = [
  {
    id: 'weather',
    label: { en: 'Weather', yue: '天氣', zh: '天氣', ja: '天気' },
    prompts: {
      en: [
        "what's the weather here?",
        "what's the temperature right now?",
        "what's the forecast for the next few days?",
        "how's the wind today?",
        'how humid is it, and will it rain?',
      ],
      yue: [
        '今日天氣點呀？',
        '而家幾多度？',
        '未來幾日天氣預報點呀？',
        '今日風大唔大？',
        '濕度點，會唔會落雨？',
      ],
      zh: [
        '今天天氣怎麼樣？',
        '現在多少度？',
        '未來幾天天氣預報怎麼樣？',
        '今天風大不大？',
        '濕度怎麼樣，會不會下雨？',
      ],
      ja: [
        '今日の天気は？',
        '今の気温は？',
        '今後数日の天気予報は？',
        '今日の風はどう？',
        '湿度と雨の予報は？',
      ],
    },
  },
  {
    id: 'news',
    label: { en: 'News', yue: '新聞', zh: '新聞', ja: 'ニュース' },
    prompts: {
      en: [
        "what's the latest news?",
        'any cheerful news today?',
        "what's happening in the world?",
        'any light fun news?',
      ],
      yue: [
        '今日有咩新聞？',
        '有冇啲開心啲嘅新聞？',
        '世界而家有咩事？',
        '有冇啲輕鬆好玩新聞？',
      ],
      zh: [
        '今天有什麼新聞？',
        '有沒有開心一點的新聞？',
        '世界上最近有什麼事？',
        '有沒有輕鬆好玩的新聞？',
      ],
      ja: [
        '最新ニュースは？',
        '明るいニュースある？',
        '世界で今なにが起きてる？',
        '軽い楽しいニュースある？',
      ],
    },
  },
  {
    id: 'time',
    label: { en: 'Time', yue: '時間', zh: '時間', ja: '時刻' },
    prompts: {
      // Owner 2026-11-26: a time ask speaks ONLY the local time — never a
      // city tour — so the prompt itself must not ask for other cities.
      en: [
        'what time is it right now?',
        'tell me the local time',
        'what time is it where I am?',
        'just the time here, please',
      ],
      yue: [
        '而家幾點？',
        '講我知而家幾點',
        '我呢度而家幾點？',
        '淨係講本地時間就得',
      ],
      zh: [
        '現在幾點？',
        '告訴我現在幾點',
        '我這裡現在幾點？',
        '只說本地時間就好',
      ],
      ja: [
        '今何時？',
        '今の時刻を教えて',
        'こっちは今何時？',
        '地元の時刻だけ教えて',
      ],
    },
  },
  {
    id: 'aiNews',
    label: { en: 'AI news', yue: 'AI新聞', zh: 'AI新聞', ja: 'AIニュース' },
    prompts: {
      en: [
        "what's the latest AI news?",
        'news about artificial intelligence',
        'any cheerful AI news today?',
        'one AI headline please',
      ],
      yue: [
        '最新有咩 AI 新聞？',
        '講吓人工智能相關新聞',
        '有冇開心啲嘅 AI 新聞？',
        '讀一條 AI 頭條俾我聽',
      ],
      zh: [
        '最新有什麼 AI 新聞？',
        '講講人工智能相關新聞',
        '有沒有開心一點的 AI 新聞？',
        '讀一條 AI 頭條給我聽',
      ],
      ja: [
        '最新のAIニュースは？',
        '人工知能のニュースを教えて',
        '明るいAIニュースある？',
        'AIの見出しを一つ読んで',
      ],
    },
  },
  {
    id: 'personalTalk',
    label: { en: 'Personal', yue: '傾心', zh: '心裡話', ja: '本音' },
    prompts: {
      en: [
        'share something personal with me',
        'tell me a warm personal thought from your day',
        'talk to me personally — something heartfelt',
        'share a personal feeling in a few sentences',
      ],
      yue: [
        '同我講啲心裡話',
        '分享吓你今日溫暖嘅心事',
        '傾吓真心話俾我聽',
        '用幾句講吓你嘅感受',
      ],
      zh: [
        '跟我說說心裡話',
        '分享一下你今天溫暖的心事',
        '講點真心話給我聽',
        '用幾句話分享你的感受',
      ],
      ja: [
        '本音を少し話して',
        '今日のあたたかい気持ちを聞かせて',
        '心のこもった話をして',
        'いまの気持ちを短く教えて',
      ],
    },
  },
  {
    id: 'secretTalk',
    label: { en: 'Secret', yue: '悄悄話', zh: '悄悄話', ja: '秘密' },
    prompts: {
      en: [
        'tell me a little secret',
        'whisper a fun secret to me',
        'share a cozy secret with me',
        'tell me a soft secret — just between us',
      ],
      yue: [
        '同我講個小秘密',
        '咬耳仔講個好玩秘密',
        '分享個溫馨小秘密',
        '講個悄悄話——得我哋知',
      ],
      zh: [
        '跟我講個小秘密',
        '悄悄說個好玩的秘密',
        '分享一個溫馨小秘密',
        '講句悄悄話——只有我們知道',
      ],
      ja: [
        '小さな秘密をひとつ教えて',
        '楽しい秘密をささやいて',
        'あたたかい秘密をシェアして',
        '二人だけの秘密を話して',
      ],
    },
  },
  {
    id: 'joke',
    label: { en: 'Joke', yue: '笑話', zh: '笑話', ja: 'ジョーク' },
    prompts: {
      en: [
        'tell me a joke',
        'tell me a short silly joke',
        'tell me a medium joke',
        'tell me a long joke',
      ],
      yue: [
        '講個笑話俾我聽',
        '講個短笑話',
        '講個中等長度笑話',
        '講個長笑話',
      ],
      zh: [
        '講個笑話給我聽',
        '講個短笑話',
        '講個中等長度笑話',
        '講個長笑話',
      ],
      ja: [
        'ジョークをひとつ聞かせて',
        '短い冗談を',
        '中くらいのジョークを',
        '長い冗談を',
      ],
    },
  },
  {
    id: 'chat',
    label: { en: 'Chat', yue: '傾偈', zh: '聊天', ja: 'おしゃべり' },
    prompts: {
      en: [
        "let's chat",
        'want a quick little chat?',
        'let’s have a relaxed, medium-length chat',
        'let’s have a longer casual chat',
      ],
      yue: [
        '同我傾吓偈',
        '短短哋傾幾句啦',
        '用中等長度陪我傾陣偈',
        '同我傾段長篇啲嘅偈',
      ],
      zh: [
        '陪我聊聊天',
        '短短聊幾句吧',
        '用中等長度陪我聊一會兒',
        '陪我聊段長篇一點的聊天',
      ],
      ja: [
        'おしゃべりしよう',
        '短いおしゃべりにしよう',
        '中くらいの長さでおしゃべりしよう',
        '長いおしゃべりをしよう',
      ],
    },
  },
  {
    id: 'learn',
    label: { en: 'Learn', yue: '學習', zh: '學習', ja: '学ぶ' },
    prompts: {
      en: [
        'teach me something simple',
        'teach me one simple thing — keep it short',
        'teach me one simple thing, medium length is fine',
        'teach me one simple thing — give me the longer version',
      ],
      yue: [
        '教我一樣簡單嘢',
        '用短短幾句教我一件事',
        '用中等長度講解一件簡單事',
        '講長篇少少，教我一件事',
      ],
      zh: [
        '教我一件簡單的事',
        '用短短幾句教我一件事',
        '用中等長度講解一件簡單的事',
        '講長篇一點，教我一件事',
      ],
      ja: [
        '簡単なことを教えて',
        '短い説明で教えて',
        '中くらいの説明で教えて',
        '長い説明で教えて',
      ],
    },
  },
  {
    id: 'recipe',
    label: { en: 'Recipe', yue: '食譜', zh: '食譜', ja: 'レシピ' },
    prompts: {
      en: [
        'give me a simple recipe idea',
        'what can I cook? keep it short',
        'give me a medium recipe idea',
        'give me a longer recipe idea',
      ],
      yue: [
        '畀個簡單食譜我',
        '來個短短食譜',
        '講個中等長度食譜',
        '講個長篇少少嘅食譜',
      ],
      zh: [
        '給我一個簡單食譜',
        '來個短短食譜',
        '講個中等長度食譜',
        '講個長篇一點的食譜',
      ],
      ja: [
        '簡単なレシピを教えて',
        '短いレシピを',
        '中くらいのレシピを',
        '長いレシピを',
      ],
    },
  },
  {
    id: 'trip',
    label: { en: 'Trip', yue: '出遊', zh: '出遊', ja: 'おでかけ' },
    prompts: {
      en: [
        'give me a light trip idea',
        'give me a short outing idea',
        'give me a medium outing idea',
        'give me a long outing idea',
      ],
      yue: [
        '畀個輕鬆出遊主意我',
        '講個短出遊主意',
        '講個中等長度出遊主意',
        '講個長出遊主意',
      ],
      zh: [
        '給我一個輕鬆出遊主意',
        '講個短出遊主意',
        '講個中等長度出遊主意',
        '講個長出遊主意',
      ],
      ja: [
        '軽いおでかけ案を教えて',
        '短いおでかけ案を',
        '中くらいのおでかけ案を',
        '長いおでかけ案を',
      ],
    },
  },
  {
    id: 'poem',
    label: { en: 'Poem', yue: '小詩', zh: '小詩', ja: '詩' },
    prompts: {
      en: [
        'write me a short poem',
        'say a cozy four-line poem',
        'recite a tiny poem about today',
        'give me a gentle poem about friendship',
      ],
      yue: [
        '寫首短詩俾我',
        '講四句溫馨小詩',
        '為今日念一首小小詩',
        '講首關於友情嘅溫柔詩',
      ],
      zh: [
        '寫首短詩給我',
        '念四句溫馨小詩',
        '爲今天念一首小小詩',
        '念首關於友情的溫柔詩',
      ],
      ja: [
        '短い詩をひとつ書いて',
        'あたたかい四行詩を',
        '今日の小さな詩を読んで',
        '友情のやさしい詩を',
      ],
    },
  },
  {
    id: 'tip',
    label: { en: 'Tip', yue: '小貼士', zh: '小貼士', ja: 'ヒント' },
    prompts: {
      en: [
        'give me a useful life tip',
        'share a small self-care tip',
        'give me a tiny productivity tip',
        'share a kind everyday tip',
      ],
      yue: [
        '俾我一個實用生活小貼士',
        '分享個自我照顧小貼士',
        '俾我一個小小效率貼士',
        '分享個溫柔日常貼士',
      ],
      zh: [
        '給我一個實用生活小貼士',
        '分享一個自我照顧小貼士',
        '給我一個小小效率貼士',
        '分享一個溫柔日常貼士',
      ],
      ja: [
        '役立つ生活ヒントをひとつ',
        'セルフケアの小さなヒントを',
        '小さな生産性ヒントを',
        'やさしい日常ヒントを',
      ],
    },
  },
  {
    id: 'story',
    label: { en: 'Story', yue: '故事', zh: '故事', ja: 'お話' },
    prompts: {
      en: [
        'tell me a story',
        'tell me a short fairy tale',
        'tell me a long fairy tale',
        'tell me a cozy bedtime story',
      ],
      yue: [
        '講個故事俾我聽',
        '講個短童話俾我聽',
        '講個長童話俾我聽',
        '講個溫馨睡前故事俾我聽',
      ],
      zh: [
        '講個故事給我聽',
        '講個短童話給我聽',
        '講個長童話給我聽',
        '講個溫馨睡前故事給我聽',
      ],
      ja: [
        'お話をして',
        '短い童話をひとつ話して',
        '長い童話をひとつ話して',
        'やさしい寝る前のお話をして',
      ],
    },
  },
  {
    id: 'music',
    label: { en: 'Music', yue: '音樂', zh: '音樂', ja: '音楽' },
    prompts: {
      en: [
        'play some music',
        'play some jazz',
        'play some lofi music',
        'play some pop music',
      ],
      yue: [
        '播音樂',
        '播啲爵士樂',
        '播啲 lo-fi 音樂',
        '播啲流行音樂',
      ],
      zh: [
        '播音樂',
        '放點爵士樂',
        '放點 lo-fi 音樂',
        '放點流行音樂',
      ],
      ja: [
        '音楽をかけて',
        'ジャズをかけて',
        'ローファイ音楽をかけて',
        'ポップスをかけて',
      ],
    },
  },
  {
    id: 'listenMusic',
    label: { en: 'Listen', yue: '聽音樂', zh: '聽音樂', ja: '聴く' },
    prompts: {
      en: [
        'listen to some music',
        'play some music',
        'put on some lofi music',
        'play some jazz',
      ],
      yue: [
        '播音樂俾我聽',
        '放啲純音樂',
        '播啲 lo-fi 俾我聽',
        '播啲爵士樂聽吓',
      ],
      zh: [
        '放音樂給我聽',
        '放點純音樂',
        '放點 lo-fi 聽聽',
        '放點爵士樂聽聽',
      ],
      ja: [
        '音楽を聴かせて',
        'インスト音楽をかけて',
        'ローファイを聴かせて',
        'ジャズを聴かせて',
      ],
    },
  },
  {
    id: 'listenSong',
    label: { en: 'Hear song', yue: '聽歌', zh: '聽歌', ja: '曲聴' },
    prompts: {
      en: [
        'listen to a song',
        'play a song for me to listen',
        'put on a pop song to hear',
        'hear a ballad',
      ],
      yue: [
        '聽首歌',
        '播首歌俾我聽',
        '放首流行曲聽吓',
        '聽首慢歌',
      ],
      zh: [
        '聽首歌',
        '放首歌給我聽',
        '放點流行歌聽聽',
        '聽首慢歌',
      ],
      ja: [
        '曲を聴かせて',
        '歌を聴かせて',
        'ポップスを聴かせて',
        'バラードを聴かせて',
      ],
    },
  },
  {
    id: 'singSong',
    label: { en: 'A song', yue: '唱首歌', zh: '唱首歌', ja: '一曲' },
    prompts: {
      en: [
        'sing a song for me',
        'sing a ballad',
        'sing something upbeat',
        'sing a pop song',
      ],
      yue: [
        '唱首歌俾我聽',
        '唱首慢歌俾我聽',
        '唱首輕快啲嘅歌',
        '唱首流行曲俾我聽',
      ],
      zh: [
        '唱首歌給我聽',
        '唱首慢歌給我聽',
        '唱首輕快點的歌',
        '唱首流行歌給我聽',
      ],
      ja: [
        '歌を歌って',
        'バラードを歌って',
        '明るい曲を歌って',
        'ポップスを歌って',
      ],
    },
  },
  {
    id: 'dance',
    label: { en: 'Dance', yue: '跳舞', zh: '跳舞', ja: 'ダンス' },
    prompts: {
      en: [
        'dance for me',
        'dance to some jazz',
        'dance to upbeat pop',
        'dance to some electronic music',
      ],
      yue: [
        '跳支舞俾我睇',
        '跟住爵士樂跳支舞',
        '跟住輕快流行曲跳舞',
        '跟住電子音樂跳舞',
      ],
      zh: [
        '跳支舞給我看',
        '跟着爵士樂跳支舞',
        '跟着輕快流行曲跳舞',
        '跟着電子音樂跳舞',
      ],
      ja: [
        '踊って',
        'ジャズで踊って',
        'アップテンポのポップで踊って',
        'エレクトロニックで踊って',
      ],
    },
  },
  {
    id: 'sing',
    label: { en: 'A cappella', yue: '清唱', zh: '清唱', ja: 'アカペラ' },
    prompts: {
      en: [
        'sing a song',
        'sing a ballad',
        'sing something upbeat',
        'sing a pop song',
      ],
      yue: [
        '唱首歌俾我聽',
        '唱首慢歌俾我聽',
        '唱首輕快啲嘅歌',
        '唱首流行曲俾我聽',
      ],
      zh: [
        '唱首歌給我聽',
        '唱首慢歌給我聽',
        '唱首輕快點的歌',
        '唱首流行歌給我聽',
      ],
      ja: [
        '歌を歌って',
        'バラードを歌って',
        '明るい曲を歌って',
        'ポップスを歌って',
      ],
    },
  },
  {
    id: 'funFact',
    label: { en: 'Fun fact', yue: '冷知識', zh: '冷知識', ja: '豆知識' },
    prompts: {
      en: [
        'tell me a fun fact',
        'tell me a weird animal fact',
        'tell me a space fun fact',
        'tell me a food fun fact',
      ],
      yue: [
        '講啲有趣冷知識俾我聽',
        '講啲奇怪動物冷知識',
        '講啲太空冷知識',
        '講啲食物冷知識',
      ],
      zh: [
        '講個有趣冷知識給我聽',
        '講個奇怪的動物冷知識',
        '講個太空冷知識',
        '講個食物冷知識',
      ],
      ja: [
        '豆知識をひとつ教えて',
        '変な動物の豆知識を教えて',
        '宇宙の豆知識を教えて',
        '食べ物の豆知識を教えて',
      ],
    },
  },
  {
    id: 'yoga',
    label: { en: 'Yoga', yue: '瑜伽', zh: '瑜伽', ja: 'ヨガ' },
    prompts: {
      en: [
        "let's do yoga",
        'show me a yoga pose',
        'gentle yoga stretch please',
      ],
      yue: [
        '一齊做瑜伽',
        '教我一個瑜伽動作',
        '做吓輕柔瑜伽伸展',
      ],
      zh: [
        '一起做瑜伽',
        '教我一個瑜伽動作',
        '做點輕柔瑜伽伸展',
      ],
      ja: [
        'ヨガしよう',
        'ヨガのポーズをひとつ見せて',
        'やさしいヨガストレッチしよう',
      ],
    },
  },
  {
    id: 'kungfu',
    label: { en: 'Kung fu', yue: '功夫', zh: '功夫', ja: 'カンフー' },
    prompts: {
      en: [
        'show me kung fu',
        'teach me a kung fu move',
        'practice kung fu with me',
      ],
      yue: [
        '教我功夫啦',
        '教我一個功夫招式',
        '一齊練功夫',
      ],
      zh: [
        '教我功夫吧',
        '教我一個功夫招式',
        '一起練功夫',
      ],
      ja: [
        'カンフー見せて',
        'カンフーの技をひとつ教えて',
        '一緒にカンフーしよう',
      ],
    },
  },
  {
    id: 'taichi',
    label: { en: 'Tai chi', yue: '太極', zh: '太極', ja: '太極' },
    prompts: {
      en: [
        "let's do tai chi",
        'show me a tai chi move',
        'slow tai chi practice please',
      ],
      yue: [
        '一齊打太極',
        '教我一個太極動作',
        '慢慢打套太極',
      ],
      zh: [
        '一起打太極',
        '教我一個太極動作',
        '慢慢打套太極',
      ],
      ja: [
        '太極しよう',
        '太極の動きをひとつ見せて',
        'ゆっくり太極しよう',
      ],
    },
  },
  {
    id: 'stretch',
    label: { en: 'Stretch', yue: '伸展', zh: '伸展', ja: 'ストレッチ' },
    prompts: {
      en: [
        "let's warm up",
        "let's stretch our arms",
        'a quick warm-up stretch please',
      ],
      yue: [
        '一齊熱身',
        '一齊伸展吓手臂',
        '做吓快速熱身伸展',
      ],
      zh: [
        '一起熱身',
        '一起伸展一下手臂',
        '做個快速熱身伸展',
      ],
      ja: [
        'ストレッチしよう',
        '腕をストレッチしよう',
        'さっとストレッチしよう',
      ],
    },
  },
  {
    id: 'jog',
    label: { en: 'Jog', yue: '慢跑', zh: '慢跑', ja: 'ジョギング' },
    prompts: {
      en: [
        "let's go jogging",
        "let's jog in place",
        'a short easy jog, please',
      ],
      yue: [
        '一齊慢跑',
        '原地慢跑吓',
        '短短慢跑一陣啦',
      ],
      zh: [
        '一起慢跑',
        '原地慢跑一下',
        '短短慢跑一会儿吧',
      ],
      ja: [
        'ジョギングしよう',
        'その場ジョギングしよう',
        '少しジョギングしよう',
      ],
    },
  },
  {
    id: 'eat',
    label: { en: 'Eat', yue: '一齊食', zh: '一起吃', ja: '一緒に食' },
    prompts: {
      en: [
        'eat with me',
        'have dinner with me',
        'eat with me — something sweet',
      ],
      yue: [
        '一齊食飯喇',
        '陪我食晚餐喇',
        '一齊食啲甜品喇',
      ],
      zh: [
        '陪我吃飯吧',
        '陪我吃晚餐吧',
        '一起吃點甜的吧',
      ],
      ja: [
        'ごはん一緒に食べよう',
        '晩ごはん一緒に食べよう',
        '甘いもの一緒に食べよう',
      ],
    },
  },
  {
    id: 'piano',
    label: { en: 'Piano', yue: '鋼琴', zh: '鋼琴', ja: 'ピアノ' },
    prompts: {
      en: [
        'play the piano',
        'play a soft piano piece',
        'play something bright on piano',
      ],
      yue: [
        '彈鋼琴俾我聽',
        '彈首柔和鋼琴曲',
        '彈首輕快活潑嘅鋼琴曲',
      ],
      zh: [
        '彈鋼琴給我聽',
        '彈首柔和鋼琴曲',
        '彈首輕快活潑的鋼琴曲',
      ],
      ja: [
        'ピアノを弾いて',
        'やさしいピアノ曲を弾いて',
        '明るいピアノ曲を弾いて',
      ],
    },
  },
  {
    id: 'violin',
    label: { en: 'Violin', yue: '小提琴', zh: '小提琴', ja: 'バイオリン' },
    prompts: {
      en: [
        'play the violin',
        'play a gentle violin piece',
        'play something lively on violin',
      ],
      yue: [
        '拉小提琴俾我聽',
        '拉首溫柔小提琴曲',
        '拉首活潑小提琴曲',
      ],
      zh: [
        '拉小提琴給我聽',
        '拉首溫柔小提琴曲',
        '拉首活潑小提琴曲',
      ],
      ja: [
        'バイオリンを弾いて',
        'やさしいバイオリン曲を弾いて',
        '元気なバイオリン曲を弾いて',
      ],
    },
  },
  {
    id: 'duet',
    label: { en: 'Duet', yue: '合唱', zh: '合唱', ja: 'デュエット' },
    prompts: {
      en: [
        'sing with me',
        'sing along with me',
        'duet with me',
      ],
      yue: [
        '一齊唱歌',
        '同我一齊唱',
        '陪我合唱一首',
      ],
      zh: [
        '陪我唱歌',
        '和我一起唱',
        '陪我合唱一首',
      ],
      ja: [
        '一緒に歌おう',
        'ハモって一緒に歌おう',
        'デュエットしよう',
      ],
    },
  },
  {
    id: 'funScience',
    label: { en: 'Science', yue: '科學', zh: '科學', ja: '科学' },
    prompts: {
      en: [
        'tell me some fun science',
        'explain a fun science fact about water',
        'tell me fun science about the sky',
        'explain fun science about animals',
      ],
      yue: [
        '講啲科學趣聞俾我聽',
        '用科學趣味講吓水',
        '講吓天空嘅科學趣聞',
        '講吓動物嘅科學趣聞',
      ],
      zh: [
        '講點科學趣味給我聽',
        '用科學趣味講講水',
        '講講天空的科學趣味',
        '講講動物的科學趣味',
      ],
      ja: [
        '面白い科学を教えて',
        '水の面白い科学を教えて',
        '空の面白い科学を教えて',
        '動物の面白い科学を教えて',
      ],
    },
  },
  {
    id: 'watchingStars',
    label: { en: 'Stars', yue: '睇星星', zh: '看星星', ja: '星見' },
    prompts: {
      en: [
        'watch the stars with me',
        "let's look up at the stars together",
        'stay with me under the night sky',
      ],
      yue: [
        '一齊睇星星',
        '陪我一齊仰望星空',
        '同我留低數吓星星',
      ],
      zh: [
        '一起看星星',
        '陪我一起仰望星空',
        '陪我留下來數星星',
      ],
      ja: [
        '一緒に星を見よう',
        '夜空を一緒に見上げよう',
        '星を数えながら一緒にいよう',
      ],
    },
  },
  {
    id: 'tag',
    label: { en: 'Tag', yue: '捉人', zh: '捉人', ja: '鬼ごっこ' },
    prompts: {
      en: [
        'play tag',
        'play tag with me',
        'tag game — catch me',
      ],
      yue: [
        '玩捉人',
        '同我玩捉人',
        '玩捉人遊戲啦',
      ],
      zh: [
        '玩捉人遊戲',
        '和我玩捉人',
        '來玩捉人遊戲',
      ],
      ja: [
        '捕まえて',
        '鬼ごっこしよう',
        '捕まえて遊ぼう',
      ],
    },
  },
];

/** J-223: every chip rotates through 10–20 prompt facets (base + extras). */
function withPhaseExtras(btn: DemoPhaseButton): DemoPhaseButton {
  const extra = PHASE_EXTRA_PROMPTS[btn.id];
  if (!extra) return btn;
  const merge = (lang: Lang) => {
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const p of [...btn.prompts[lang], ...extra[lang]]) {
      const key = fitUiScript(p, lang);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(p);
    }
    return merged;
  };
  return {
    ...btn,
    prompts: {
      en: merge('en'),
      yue: merge('yue'),
      zh: merge('zh'),
      ja: merge('ja'),
    },
  };
}

export const DEMO_PHASE_BUTTONS: readonly DemoPhaseButton[] =
  DEMO_PHASE_BUTTONS_BASE.map(withPhaseExtras);

export function asDemoLang(lang?: string): Lang {
  if (lang === 'en' || lang === 'zh' || lang === 'ja' || lang === 'yue') return lang;
  return 'yue';
}

/** Rotate through prompt facets: tap 0 → first ask, tap 1 → next facet, … */
export function demoPhasePrompt(id: DemoPhaseId, lang?: string, n = 0): string {
  const L = asDemoLang(lang);
  const btn = DEMO_PHASE_BUTTONS.find((b) => b.id === id);
  const bank = btn?.prompts[L] ?? [];
  if (!bank.length) return '';
  return fitUiScript(bank[Math.abs(n) % bank.length] ?? bank[0] ?? '', L);
}

export function demoPhasePromptCount(id: DemoPhaseId, lang?: string): number {
  const L = asDemoLang(lang);
  const btn = DEMO_PHASE_BUTTONS.find((b) => b.id === id);
  return btn?.prompts[L]?.length ?? 0;
}

/** Map the tapped prompt line back to its facet index (repeat-tap rotation). */
export function demoPhaseFacetIndex(id: DemoPhaseId, lang: string | undefined, prompt: string): number {
  const L = asDemoLang(lang);
  const btn = DEMO_PHASE_BUTTONS.find((b) => b.id === id);
  const bank = btn?.prompts[L] ?? [];
  const target = fitUiScript(prompt, L);
  const idx = bank.findIndex((p) => fitUiScript(p, L) === target);
  return idx >= 0 ? idx : 0;
}

export function demoPhaseLabel(id: DemoPhaseId, lang?: string): string {
  const L = asDemoLang(lang);
  const btn = DEMO_PHASE_BUTTONS.find((b) => b.id === id);
  return fitUiScript(btn?.label[L] ?? id, L);
}

/** 32-bit LCG — deterministic shuffle from a session / mount seed. */
function demoPhaseShuffleRand(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x1_0000_0000;
  };
}

/** Left rail anchors — Pixel: weather, news, time stay discoverable (never lost in shuffle). */
export const DEMO_PHASE_LEFT_PRIORITY_IDS: readonly DemoPhaseId[] = ['weather', 'news', 'time'] as const;

export const DEMO_PHASE_TAIL_SHUFFLE_ENABLED = true;

function pinnedDemoPhaseButtons(): DemoPhaseButton[] {
  return DEMO_PHASE_LEFT_PRIORITY_IDS.map(
    (id) => ownerVisibleDemoPhaseButtons().find((b) => b.id === id)!,
  );
}

function demoPhaseTailButtons(): DemoPhaseButton[] {
  const pinned = new Set<string>(DEMO_PHASE_LEFT_PRIORITY_IDS);
  return ownerVisibleDemoPhaseButtons().filter((b) => !pinned.has(b.id));
}

/** Fisher–Yates tail shuffle — weather, news, and time stay left; same seed → same tail order. */
export function shuffledDemoPhaseButtons(seed: number): DemoPhaseButton[] {
  const head = pinnedDemoPhaseButtons();
  if (!DEMO_PHASE_TAIL_SHUFFLE_ENABLED) {
    return [...head, ...demoPhaseTailButtons()];
  }
  const tail = [...demoPhaseTailButtons()];
  const rand = demoPhaseShuffleRand(seed);
  for (let i = tail.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = tail[i]!;
    tail[i] = tail[j]!;
    tail[j] = tmp;
  }
  return [...head, ...tail];
}

/** Fresh seed when a chat room opens — crypto when available. */
export function newDemoPhaseOrderSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(2);
    crypto.getRandomValues(buf);
    return (buf[0]! ^ buf[1]!) >>> 0 || 1;
  }
  return (Date.now() ^ ((Math.random() * 0x1_0000_0000) | 0)) >>> 0 || 1;
}
