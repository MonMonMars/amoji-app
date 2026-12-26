// Demo-phase stargazing moment — listen-only bed-observing-star + night overlay.
// Track: owner-resources DC031 / performance-clips `bed-observing-star` (CC0).

import type { Lang } from './prefs';

export const WATCHING_STARS_DEMO_ID = 'watchingStars' as const;

/** Observing the Star — CC0 space bed from owner resources (not MV098 Night Sky Hip Hop). */
export const WATCHING_STARS_BED_CLIP_ID = 'bed-observing-star';

const WATCHING_STARS_ASK_RE =
  /睇星|看星|数星|數星|stargaz|watch(?:ing)?\s+(?:the\s+)?stars?|look\s+at\s+(?:the\s+)?stars?|星を見|一齊睇星|一齐看星/i;

export function isWatchingStarsAsk(text: string): boolean {
  return WATCHING_STARS_ASK_RE.test(text.trim());
}

// J-223: 10 companion intros per language so repeat taps rotate the answer
// together with the prompt facet (index 0 = original intro).
const WATCHING_STARS_INTROS: Record<Lang, readonly string[]> = {
  yue: [
    '好呀，一齊抬頭睇星星！唔使講課，我靜靜陪住你，見到邊粒最光就話我知。',
    '一齊仰望星空啦——你指邊粒，我就陪你睇邊粒，唔使急。',
    '好啊，我留喺你身邊，我哋靠喺夜空下面，靜靜聽風。',
    '一齊搵粒最光嘅星吖，睇吓係咪天狼星先衝出嚟，見到就同我講！',
    '北斗七星好似一個大勺子，我哋由勺柄嗰邊一粒一粒數過去，你見到未？',
    '獵戶座腰帶有三粒星排成一線，好似夜空嘅小腰帶，我指俾你睇！',
    '今晚我哋慢慢數星星，數到邊粒就望邊粒，唔使趕，數到眼攰就靠住我。',
    '如果今晚天空夠黑，銀河會好似一條淡淡嘅光河，我哋一齊搵吓佢喺邊。',
    '揀粒最光嘅星，我哋一齊許個願，唔使講出聲，心入面知就得。',
    '想像我哋躺喺軟軟嘅草地上，頭頂成片星空，風輕輕吹過，好舒服。',
  ],
  zh: [
    '好呀，一起抬頭看星星！不用講課，我靜靜陪著你，看到哪顆最亮就告訴我。',
    '一起仰望星空吧——你指哪一顆，我就陪你一起看哪一顆，不用急。',
    '好啊，我留在你身邊，我們靠著夜空下面，靜靜聽風。',
    '一起找一顆最亮的星吧，看看是不是天狼星先跑出來，看到就告訴我！',
    '北斗七星像一個大勺子，我們從勺柄那邊一顆一顆數過去，你看到了嗎？',
    '獵戶座腰帶有三顆星排成一線，像夜空的小腰帶，我指給你看！',
    '今晚我們慢慢數星星，數到哪顆就望哪顆，不用趕，數到眼睛累了就靠著我。',
    '如果今晚天空夠黑，銀河會像一條淡淡的光河，我們一起找找它在哪裡。',
    '挑一顆最亮的星，我們一起許個願，不用說出口，心裡知道就好。',
    '想像我們躺在軟軟的草地上，頭頂整片星空，風輕輕吹過，好舒服。',
  ],
  ja: [
    'うん、一緒に星を見上げよう。説教じゃなくて、そばにいるだけ。いちばん明るい星を見つけたら教えてね。',
    '一緒に夜空を見上げよう。指さしてくれた星を、急がず一緒に見るね。',
    '夜空の下で君のそばにいるよ。風の音を一緒に聞こう。',
    'いちばん明るい星を探そう。シリウスが先に見えるかな？見つけたら教えてね。',
    '北斗七星は大きなおたまみたい。柄のほうからひとつずつ数えていこう、見える？',
    'オリオン座のベルトは三つの星が一直線。夜空の小さなベルトみたいだね、指さすよ。',
    '今夜はゆっくり星を数えよう。一粒ずつ、急がなくていいよ。目が疲れたら寄りかかってね。',
    '今夜空が暗かったら、天の川が淡い光の川みたいに見えるよ。一緒に探してみよう。',
    'いちばん明るい星を選んで、一緒に願いごとをしよう。声に出さなくていいよ、心の中でね。',
    'やわらかい草の上に並んで寝そべって、空いっぱいの星を見上げる想像をして。風がそっと通るよ。',
  ],
  en: [
    "Okay — let's look up at the stars together. No lecture, just quiet company — tell me which one shines brightest.",
    "Let's look up at the stars together — point to one and I will watch it with you, no rush.",
    "I'll stay right beside you under the night sky and listen to the breeze with you.",
    "Let's find the brightest star — is Sirius peeking out first? Tell me when you spot it!",
    "The Big Dipper looks like a big ladle. Let's count from the handle one star at a time — can you see it?",
    "Orion's belt is three stars in a neat line, like a little belt across the sky. Let me point it out.",
    "Let's count the stars slowly tonight, one by one. No hurry — lean on me when your eyes get sleepy.",
    "If the sky is dark enough tonight, the Milky Way looks like a faint river of light. Let's search for it together.",
    "Pick the brightest star and we'll make a wish together. No need to say it out loud — just know it inside.",
    'Imagine us lying on soft grass under the whole sky, a light breeze passing by. So cozy.',
  ],
};

/** Short companion intro — together, not a lecture. Rotates by facet index. */
export function watchingStarsIntroLine(lang: Lang, n = 0): string {
  const bank = WATCHING_STARS_INTROS[lang] ?? WATCHING_STARS_INTROS.yue;
  return bank[Math.abs(Math.trunc(n)) % bank.length] ?? bank[0] ?? '';
}
