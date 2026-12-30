// Spoken while a reply is still loading. Stubs only: a sound, or one tiny
// "let me think / let me search" line on a longer wait. Not a conversation.

export type LoadingLang = 'yue' | 'zh' | 'ja' | 'en';

export const LOADING_STUBS = {
  yue: [
    '嗯……',
    '嗯……',
    '嗯…',
    '嗯嗯……',
    '嗯……等我諗下。',
    '嗯……等我上網搵下。',
  ],
  zh: [
    '嗯……',
    '嗯……',
    '嗯…',
    '嗯嗯……',
    '嗯……讓我再想想。',
    '嗯……讓我上網查一下。',
  ],
  ja: [
    'うーん……',
    // J-233 (owner 2026-12-30): "はあ……" was the loading "ha" sound he called
    // weird; Japanese short stub is a real "ano..." pause, not a sigh.
    'あの……',
    'えっと…',
    'うん……',
    'うーん……考えさせて。',
    'うーん……ネットで調べるね。',
  ],
  en: [
    'um……',
    'um……',
    'um…',
    'hmm……',
    'um…… let me think.',
    'um…… let me search the web.',
  ],
} as const;

/** Cantonese loading stubs. Same list the warm-up bank speaks. */
export const YUE_THINKING_LINES: readonly string[] = LOADING_STUBS.yue;

/**
 * Mood only swaps which stub comes first. Still a sound, or the same tiny
 * think / search line. No comfort speech.
 */
export const LOADING_MOOD_STUBS = {
  happy: {
    yue: ['嗯……', '嗯嗯……', '嗯……等我諗下。'],
    zh: ['嗯……', '嗯嗯……', '嗯……讓我再想想。'],
    ja: ['うん……', 'うーん……', 'うーん……考えさせて。'],
    en: ['um……', 'ooh……', 'um…… let me think.'],
  },
  tired: {
    yue: ['嗯…', '嗯……', '嗯……等我諗下。'],
    zh: ['嗯…', '嗯……', '嗯……讓我再想想。'],
    ja: ['えっと…', 'うーん……', 'うーん……考えさせて。'],
    en: ['um…', 'um……', 'um…… let me think.'],
  },
  sad: {
    yue: ['嗯……', '唉……', '嗯……等我諗下。'],
    zh: ['嗯……', '唉……', '嗯……讓我再想想。'],
    ja: ['あの……', 'うーん……', 'うーん……考えさせて。'],
    en: ['hmm……', 'aww……', 'um…… let me think.'],
  },
  angry: {
    yue: ['嗯……', '嗯……', '嗯……等我上網搵下。'],
    zh: ['嗯……', '嗯……', '嗯……讓我上網查一下。'],
    ja: ['うーん……', 'えっと…', 'うーん……ネットで調べるね。'],
    en: ['um……', 'um……', 'um…… let me search the web.'],
  },
  anxious: {
    yue: ['嗯…', '嗯嗯……', '嗯……等我諗下。'],
    zh: ['嗯…', '嗯嗯……', '嗯……讓我再想想。'],
    ja: ['えっと…', 'うん……', 'うーん……考えさせて。'],
    en: ['um…', 'hmm……', 'um…… let me think.'],
  },
  sick: {
    yue: ['嗯……', '嗯…', '嗯……等我上網搵下。'],
    zh: ['嗯……', '嗯…', '嗯……讓我上網查一下。'],
    ja: ['うーん……', 'えっと…', 'うーん……ネットで調べるね。'],
    en: ['um……', 'um…', 'um…… let me search the web.'],
  },
} as const;

/**
 * Medium (still working) and long (needs a little longer) loading lines.
 * Original companion text in every supported language. Short uses LOADING_STUBS.
 */
export const LOADING_MEDIUM_STUBS: Record<LoadingLang, readonly string[]> = {
  yue: [
    '等我整理吓手頭嘅嘢，好快就覆你。',
    '我而家睇緊，等多一陣就得。',
    '畀少少時間我，我諗清楚再講。',
  ],
  zh: [
    '讓我整理一下手邊的資料，很快回覆你。',
    '我正在看，稍等一會兒就好。',
    '給我一點時間，我想清楚再回答。',
  ],
  ja: [
    '少しだけ整理するね。もうすぐ返事するよ。',
    'いま見ているところ、もう少し待ってね。',
    'ちょっと考える時間をちょうだい。すぐ答えるね。',
  ],
  en: [
    'Let me sort through that for a moment. I will answer soon.',
    'I am looking at it now. Give me a little moment.',
    'Let me pause and think it through before I answer.',
  ],
};

export const LOADING_LONG_STUBS: Record<LoadingLang, readonly string[]> = {
  yue: [
    '呢件事要慢慢睇清楚，我先整理好幾個重點，再同你講。你唔使急，我好快返嚟。',
    '我仲喺度諗緊，想俾你一個完整啲嘅答案。再等一陣，我會逐點講你知。',
    '資料有啲多，我分開幾步處理緊。你坐定定等我一陣，好快就得。',
  ],
  zh: [
    '這件事需要慢慢看清楚，我先整理好幾個重點，再跟你說。你不用急，我很快回來。',
    '我還在想，想給你一個完整一點的答案。再等一會兒，我會逐點告訴你。',
    '資料比較多，我分成幾步處理。你先坐好等我一會兒，很快就好了。',
  ],
  ja: [
    'この話は少し丁寧に見たいから、まず大事なところを三つにまとめてから話すね。急がなくていいよ、すぐ戻るから。',
    'もう少し考えているよ。ちゃんと伝わる答えにしたいから、あと少しだけ待っていてね。',
    '情報が少し多いから、順番に整理しているところ。もうすぐ終わるから、ゆっくり待っていてね。',
  ],
  en: [
    'Let me look at this carefully and gather a few key points before I answer. There is no need to rush; I will be right back with you.',
    'I am still thinking this through so I can give you a fuller answer. Give me one more moment and I will walk you through it.',
    'There is a fair amount to sort out, so I am taking it step by step. Stay comfortable for a little longer; I will be done soon.',
  ],
};

export function loadingLinesFor(
  lang: string,
  length: 'short' | 'medium' | 'long',
): readonly string[] {
  const L: LoadingLang = lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en' ? lang : 'en';
  if (length === 'medium') return LOADING_MEDIUM_STUBS[L];
  if (length === 'long') return LOADING_LONG_STUBS[L];
  return LOADING_STUBS[L];
}
