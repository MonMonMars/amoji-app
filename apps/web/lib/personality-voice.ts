// Per-character voice material. Motion still comes from the gender personality
// tag; speech comes from that tag plus a cached motif and cadence so every
// cast member has a distinct tone, catchphrase, and line pool.
// SFW: cheerful, kid-safe, no romance and no mean jokes.

import type { Lang } from './prefs';
import { spokenLineLooksBroken } from './spoken-line-sanity';

export const VOICE_IDS = [
  'sunny', 'shy', 'playful', 'gentle', 'dreamy', 'spark',
  'steady', 'cool', 'warm', 'quiet', 'sporty', 'wry',
] as const;
export type VoiceId = (typeof VOICE_IDS)[number];

export const MOTIFS = [
  'tea', 'stars', 'sketch', 'snack', 'story', 'garden',
  'music', 'puzzle', 'clouds', 'letters', 'colors', 'maps',
] as const;
export type MotifId = (typeof MOTIFS)[number];

export const FRAME_COUNT = 4;

const LANGS: Lang[] = ['en', 'yue', 'zh', 'ja'];

interface Lex {
  noun: string;
  verb: string;
  thing: string;
}

const LEX: Record<MotifId, Record<Lang, Lex>> = {
  tea: {
    en: { noun: 'tea', verb: 'pour a cup', thing: 'the warmest cup' },
    yue: { noun: '茶', verb: '斟杯茶', thing: '最暖嗰杯' },
    zh: { noun: '茶', verb: '倒一杯茶', thing: '最暖的那杯' },
    ja: { noun: 'お茶', verb: 'お茶を入れる', thing: 'いちばん温かい一杯' },
  },
  stars: {
    en: { noun: 'stars', verb: 'count the stars', thing: 'the brightest star' },
    yue: { noun: '星星', verb: '數星星', thing: '最亮嗰粒星' },
    zh: { noun: '星星', verb: '数星星', thing: '最亮的那颗星' },
    ja: { noun: '星', verb: '星を数える', thing: 'いちばん明るい星' },
  },
  sketch: {
    en: { noun: 'sketches', verb: 'draw a doodle', thing: 'a tiny doodle' },
    yue: { noun: '塗鴉', verb: '畫個塗鴉', thing: '一幅細塗鴉' },
    zh: { noun: '涂鸦', verb: '画个涂鸦', thing: '一幅小涂鸦' },
    ja: { noun: 'スケッチ', verb: 'らくがきを描く', thing: '小さならくがき' },
  },
  snack: {
    en: { noun: 'snacks', verb: 'share a cookie', thing: 'the last cookie' },
    yue: { noun: '小食', verb: '分塊曲奇', thing: '最後一塊曲奇' },
    zh: { noun: '零食', verb: '分一块饼干', thing: '最后一块饼干' },
    ja: { noun: 'おやつ', verb: 'クッキーを分ける', thing: '最後のクッキー' },
  },
  story: {
    en: { noun: 'stories', verb: 'read a page', thing: 'a cozy chapter' },
    yue: { noun: '故事', verb: '讀一頁書', thing: '一個暖章節' },
    zh: { noun: '故事', verb: '读一页书', thing: '一个暖章节' },
    ja: { noun: '物語', verb: '一ページ読む', thing: 'あったかい章' },
  },
  garden: {
    en: { noun: 'gardens', verb: 'water the flowers', thing: 'a fresh blossom' },
    yue: { noun: '花園', verb: '淋吓花', thing: '一朵新鮮嘅花' },
    zh: { noun: '花园', verb: '给花浇浇水', thing: '一朵新鲜的花' },
    ja: { noun: '庭', verb: '花に水をあげる', thing: '新しい花' },
  },
  music: {
    en: { noun: 'songs', verb: 'hum a tune', thing: 'a little chorus' },
    yue: { noun: '歌', verb: '哼首小調', thing: '一小段副歌' },
    zh: { noun: '歌', verb: '哼一首小调', thing: '一小段副歌' },
    ja: { noun: '歌', verb: '鼻歌を歌う', thing: '小さなサビ' },
  },
  puzzle: {
    en: { noun: 'puzzles', verb: 'solve a riddle', thing: 'a little riddle' },
    yue: { noun: '謎題', verb: '解個謎語', thing: '一個小謎語' },
    zh: { noun: '谜题', verb: '解个谜语', thing: '一个小谜语' },
    ja: { noun: 'パズル', verb: 'なぞなぞを解く', thing: '小さななぞなぞ' },
  },
  clouds: {
    en: { noun: 'clouds', verb: 'watch the sky', thing: 'a soft cloud' },
    yue: { noun: '雲', verb: '睇吓天', thing: '一朵軟綿綿嘅雲' },
    zh: { noun: '云', verb: '看看天', thing: '一朵软绵绵的云' },
    ja: { noun: '雲', verb: '空を眺める', thing: 'ふわふわの雲' },
  },
  letters: {
    en: { noun: 'letters', verb: 'write a note', thing: 'a folded note' },
    yue: { noun: '信', verb: '寫張字條', thing: '一張摺好嘅字條' },
    zh: { noun: '信', verb: '写张字条', thing: '一张折好的字条' },
    ja: { noun: '手紙', verb: 'メモを書く', thing: '折ったメモ' },
  },
  colors: {
    en: { noun: 'colors', verb: 'mix a color', thing: 'a bright swatch' },
    yue: { noun: '顏色', verb: '調一種顏色', thing: '一塊亮色' },
    zh: { noun: '颜色', verb: '调一种颜色', thing: '一块亮色' },
    ja: { noun: '色', verb: '色を混ぜる', thing: '明るい色' },
  },
  maps: {
    en: { noun: 'maps', verb: 'trace a path', thing: 'a pocket map' },
    yue: { noun: '地圖', verb: '畫條小路', thing: '一張袖珍地圖' },
    zh: { noun: '地图', verb: '画一条小路', thing: '一张袖珍地图' },
    ja: { noun: '地図', verb: '道をたどる', thing: '小さなポケット地図' },
  },
};

/** Spoken name for a poke region. Chest is a badge so the line stays wholesome. */
const ZONE: Record<string, Record<Lang, string>> = {
  head:  { en: 'my head', yue: '我個頭', zh: '我的脑袋', ja: '頭' },
  torso: { en: 'my shoulder', yue: '我隻膊頭', zh: '我的肩膀', ja: '肩' },
  chest: { en: 'my badge', yue: '我個襟章', zh: '我的徽章', ja: 'バッジ' },
  side:  { en: 'my side', yue: '我側邊', zh: '我的旁边', ja: '横' },
  back:  { en: 'my back', yue: '我背脊', zh: '我的后背', ja: '背中' },
  hand:  { en: 'my hand', yue: '我隻手', zh: '我的手', ja: '手' },
  armL:  { en: 'my left arm', yue: '我左手', zh: '我的左手', ja: '左腕' },
  armR:  { en: 'my right arm', yue: '我右手', zh: '我的右手', ja: '右腕' },
  belly: { en: 'my tummy', yue: '我個肚', zh: '我的肚子', ja: 'お腹' },
  legL:  { en: 'my left leg', yue: '我左腳', zh: '我的左腿', ja: '左足' },
  legR:  { en: 'my right leg', yue: '我右腳', zh: '我的右腿', ja: '右足' },
};

const CATCH: Record<VoiceId, Record<Lang, readonly string[]>> = {
  sunny: {
    en: ['{noun} sunshine!', 'bright {noun} check!', 'happy {noun} ping!', '{noun} cheer!'],
    yue: ['{noun}陽光！', '亮亮{noun}檢查！', '開心{noun}呼叫！', '{noun}打氣！'],
    zh: ['{noun}阳光！', '亮亮{noun}检查！', '开心{noun}呼叫！', '{noun}加油！'],
    ja: ['{noun}サンシャイン！', '明るい{noun}チェック！', 'ハッピー{noun}！', '{noun}チア！'],
  },
  shy: {
    // Never um/嗯/えっと leads — spoken loading filler (Pixel).
    en: ['softly, {noun}…', 'soft {noun} hello…', 'little {noun} wave…', '{noun}, quietly…'],
    yue: ['輕輕，{noun}……', '輕輕{noun}打招呼……', '小小{noun}揮手……', '{noun}，細聲……'],
    zh: ['轻轻，{noun}……', '轻轻{noun}打招呼……', '小小{noun}挥手……', '{noun}，小声……'],
    ja: ['そっと、{noun}……', 'そっと{noun}……', '小さな{noun}の合図……', '{noun}、小さく……'],
  },
  playful: {
    en: ['hehe, {noun}!', '{noun} plot twist!', 'teehee, {noun}!', 'silly {noun} game!'],
    yue: ['嘻嘻，{noun}！', '{noun}大反轉！', '嘿嘿，{noun}！', '傻瓜{noun}遊戲！'],
    zh: ['嘻嘻，{noun}！', '{noun}大反转！', '嘿嘿，{noun}！', '傻瓜{noun}游戏！'],
    ja: ['ふふ、{noun}！', '{noun}どんでん返し！', 'えへ、{noun}！', 'おかしな{noun}ゲーム！'],
  },
  gentle: {
    en: ['gentle {noun}…', 'warm {noun} note…', 'kind {noun}…', '{noun}, softly…'],
    yue: ['溫柔{noun}……', '暖暖{noun}字條……', '好心{noun}……', '{noun}，慢慢……'],
    zh: ['温柔{noun}……', '暖暖{noun}字条……', '好心{noun}……', '{noun}，慢慢……'],
    ja: ['やさしい{noun}……', 'あったかい{noun}メモ……', '親切な{noun}……', '{noun}、そっと……'],
  },
  dreamy: {
    en: ['dreamy {noun}…', '{noun} and stardust…', 'soft {noun} wow…', 'floaty {noun}…'],
    yue: ['發夢{noun}……', '{noun}同星塵……', '軟軟{noun}哇……', '飄走{noun}……'],
    zh: ['做梦{noun}……', '{noun}和星尘……', '软软{noun}哇……', '飘走{noun}……'],
    ja: ['ゆめみる{noun}……', '{noun}と星くず……', 'ふわ{noun}わあ……', 'ふわふわ{noun}……'],
  },
  spark: {
    en: ['{noun} spark!', 'yahoo, {noun}!', '{noun} energy!', 'go {noun} go!'],
    yue: ['{noun}火花！', '呀哈，{noun}！', '{noun}能量！', '衝呀{noun}！'],
    zh: ['{noun}火花！', '呀哈，{noun}！', '{noun}能量！', '冲呀{noun}！'],
    ja: ['{noun}スパーク！', 'やっほー、{noun}！', '{noun}エネルギー！', '行け{noun}！'],
  },
  steady: {
    en: ['steady {noun}.', '{noun}, all good.', 'calm {noun} check.', '{noun} on schedule.'],
    yue: ['穩陣{noun}。', '{noun}，冇問題。', '冷靜{noun}檢查。', '{noun}準時。'],
    zh: ['稳稳{noun}。', '{noun}，没问题。', '冷静{noun}检查。', '{noun}准时。'],
    ja: ['しっかり{noun}。', '{noun}、問題なし。', '落ち着いた{noun}確認。', '{noun}は予定どおり。'],
  },
  cool: {
    en: ['{noun}. noted.', 'heh, {noun}.', 'cool {noun}.', '{noun}, obviously.'],
    yue: ['{noun}。收到。', '呵，{noun}。', '冷靜{noun}。', '{noun}，明顯啦。'],
    zh: ['{noun}。收到。', '呵，{noun}。', '冷静{noun}。', '{noun}，显然。'],
    ja: ['{noun}。了解。', 'ふっ、{noun}。', 'クールな{noun}。', '{noun}、当然でしょ。'],
  },
  warm: {
    en: ['hey, {noun} buddy.', 'warm {noun} hello.', '{noun} for friends.', 'buddy {noun} check.'],
    yue: ['喂，{noun}老友。', '暖{noun}打招呼。', '{noun}俾朋友。', '老友{noun}檢查。'],
    zh: ['嘿，{noun}老友。', '暖{noun}打招呼。', '{noun}给朋友。', '老友{noun}检查。'],
    ja: ['やあ、{noun}相棒。', 'あったかい{noun}の挨拶。', '友達の{noun}。', '相棒{noun}チェック。'],
  },
  quiet: {
    // No 嗯/um loading-filler leads (Pixel).
    en: ['softly, {noun}.', 'quiet {noun}.', '{noun}… a thought.', 'soft {noun} note.'],
    yue: ['靜靜，{noun}。', '靜靜{noun}。', '{noun}……一個念頭。', '輕{noun}字條。'],
    zh: ['静静，{noun}。', '静静{noun}。', '{noun}……一个念头。', '轻{noun}字条。'],
    ja: ['ふむ、{noun}。', '静かな{noun}。', '{noun}……ひとつの考え。', '小さな{noun}メモ。'],
  },
  sporty: {
    en: ['{noun}, let\'s go!', 'ready {noun}!', '{noun} game on!', 'team {noun}!'],
    yue: ['{noun}，出發！', '準備好{noun}！', '{noun}開波！', '隊伍{noun}！'],
    zh: ['{noun}，出发！', '准备好{noun}！', '{noun}开场！', '队伍{noun}！'],
    ja: ['{noun}、行こう！', '準備{noun}！', '{noun}スタート！', 'チーム{noun}！'],
  },
  wry: {
    en: ['well, {noun}.', '{noun}, funny thing.', 'wry {noun}.', '{noun}, if you say so.'],
    yue: ['咁，{noun}。', '{noun}，好笑喎。', '歪嘴{noun}。', '{noun}，你話係就係。'],
    zh: ['那么，{noun}。', '{noun}，有意思。', '歪一点的{noun}。', '{noun}，你说是就是。'],
    ja: ['さて、{noun}。', '{noun}、おかしな話。', 'ひねった{noun}。', '{noun}、そう言うなら。'],
  },
};

const WRAP: Record<VoiceId, Record<Lang, readonly string[]>> = {
  sunny: {
    en: ['{body}', 'Okay okay — {body}', 'Big smile! {body}', 'Cheer time! {body}'],
    yue: ['{body}', '得得得——{body}', '大笑容！{body}', '打氣時間！{body}'],
    zh: ['{body}', '好好好——{body}', '大笑脸！{body}', '加油时间！{body}'],
    ja: ['{body}', 'そうそう——{body}', '大きな笑顔！{body}', '応援タイム！{body}'],
  },
  shy: {
    // Never Um/嗯……/あの…… — those map to spoken loading filler (Pixel).
    en: ['{body}', 'Softly… {body}', 'If it is okay… {body}', 'Little voice. {body}'],
    yue: ['{body}', '細細聲……{body}', '如果得嘅話……{body}', '細聲。{body}'],
    zh: ['{body}', '轻轻……{body}', '如果可以的话……{body}', '小声。{body}'],
    ja: ['{body}', 'すこし……{body}', 'よかったら……{body}', '小さな声。{body}'],
  },
  playful: {
    en: ['{body}', 'Psst — {body}', 'Plot incoming! {body}', 'Hehe wait. {body}'],
    yue: ['{body}', '喂——{body}', '有計！{body}', '嘻嘻等陣。{body}'],
    zh: ['{body}', '嘿——{body}', '有计！{body}', '嘻嘻等一下。{body}'],
    ja: ['{body}', 'ねえ——{body}', '作戦！{body}', 'ふふ、待って。{body}'],
  },
  gentle: {
    en: ['{body}', 'Softly now. {body}', 'No rush. {body}', 'Here, gently. {body}'],
    yue: ['{body}', '慢慢嚟。{body}', '唔使急。{body}', '嚟，輕輕。{body}'],
    zh: ['{body}', '慢慢来。{body}', '不用急。{body}', '来，轻轻。{body}'],
    ja: ['{body}', 'ゆっくり。{body}', '急がなくていい。{body}', 'はい、そっと。{body}'],
  },
  dreamy: {
    en: ['{body}', 'Drift with me. {body}', 'Half a dream… {body}', 'The sky said. {body}'],
    yue: ['{body}', '同我飄吓。{body}', '半個夢……{body}', '個天話。{body}'],
    zh: ['{body}', '跟我飘一会儿。{body}', '半个梦……{body}', '天这么说。{body}'],
    ja: ['{body}', '一緒にふわっと。{body}', '夢の途中……{body}', '空が言った。{body}'],
  },
  spark: {
    en: ['{body}', 'Three, two, one! {body}', 'Energy check! {body}', 'Let\'s go! {body}'],
    yue: ['{body}', '三、二、一！{body}', '能量檢查！{body}', '出發！{body}'],
    zh: ['{body}', '三、二、一！{body}', '能量检查！{body}', '出发！{body}'],
    ja: ['{body}', 'さん、に、いち！{body}', '元気チェック！{body}', '行くよ！{body}'],
  },
  steady: {
    en: ['{body}', 'Here is the plan. {body}', 'All steady. {body}', 'Step one. {body}'],
    yue: ['{body}', '計劃係咁。{body}', '一切穩陣。{body}', '第一步。{body}'],
    zh: ['{body}', '计划是这样。{body}', '一切稳稳的。{body}', '第一步。{body}'],
    ja: ['{body}', '予定はこう。{body}', '落ち着いてる。{body}', '最初の一歩。{body}'],
  },
  cool: {
    en: ['{body}', 'Anyway. {body}', 'Short version. {body}', 'Heh. {body}'],
    yue: ['{body}', '算啦。{body}', '短版本。{body}', '呵。{body}'],
    zh: ['{body}', '反正。{body}', '短版本。{body}', '呵。{body}'],
    ja: ['{body}', 'まあ。{body}', '短く言うと。{body}', 'ふっ。{body}'],
  },
  warm: {
    en: ['{body}', 'Pull up a chair. {body}', 'Hey friend. {body}', 'Good to see you. {body}'],
    yue: ['{body}', '坐低啦。{body}', '喂老友。{body}', '好開心見到你。{body}'],
    zh: ['{body}', '坐下来。{body}', '嘿老友。{body}', '见到你真好。{body}'],
    ja: ['{body}', '座って。{body}', 'やあ相棒。{body}', '来てくれてよかった。{body}'],
  },
  quiet: {
    // No Hm/嗯 loading-filler leads (Pixel).
    en: ['{body}', 'Softly. {body}', 'Quietly. {body}', 'Just this. {body}'],
    yue: ['{body}', '靜靜。{body}', '靜靜哋。{body}', '就呢句。{body}'],
    zh: ['{body}', '静静。{body}', '静静地。{body}', '就这句。{body}'],
    ja: ['{body}', 'そっと。{body}', '静かに。{body}', 'これだけ。{body}'],
  },
  sporty: {
    en: ['{body}', 'On your mark. {body}', 'Team huddle! {body}', 'Water break over. {body}'],
    yue: ['{body}', '各就各位。{body}', '隊伍埋堆！{body}', '飲完水。{body}'],
    zh: ['{body}', '各就各位。{body}', '队伍集合！{body}', '喝完水了。{body}'],
    ja: ['{body}', '位置について。{body}', 'チーム集合！{body}', '水分補給おわり。{body}'],
  },
  wry: {
    en: ['{body}', 'Well then. {body}', 'Funny thing. {body}', 'If you insist. {body}'],
    yue: ['{body}', '咁喔。{body}', '有件好笑嘅事。{body}', '你堅持嘅話。{body}'],
    zh: ['{body}', '那么。{body}', '有件有意思的事。{body}', '你坚持的话。{body}'],
    ja: ['{body}', 'さて。{body}', 'おかしな話。{body}', 'そう言うなら。{body}'],
  },
};

const IDLE: Record<VoiceId, Record<Lang, readonly string[]>> = {
  sunny: {
    en: [
      'I {verb} and keep {thing} ready for a bright stretch.',
      'Today has been gentle — a soft {noun} kind of mood.',
      'I practiced how to {verb} — sunny demo standing by.',
      '{thing} just made me grin for no fancy reason.',
      'I brought {noun} energy with me into this quiet.',
      'We could {verb} together when the moment fits.',
      'I set {thing} aside for you on the side table.',
      '{noun} time is my favorite kind of soft hour.',
      'I learned a new way to {verb} and tucked it away.',
      'Holding {thing} and keeping the mood light.',
    ],
    yue: [
      '我{verb}，仲留低{thing}等一陣明亮時光。',
      '今日天氣好靚，心情同{noun}一樣輕鬆。',
      '我練習咗點樣{verb}——陽光示範就位。',
      '{thing}啱啱令我無端端笑咗。',
      '我帶住{noun}能量入呢段靜。',
      '時機啱我哋可以一齊{verb}。',
      '我將{thing}放喺隔離枱等你。',
      '{noun}時光係我最鍾意嘅柔軟鐘數。',
      '我學咗新方法{verb}，收埋先。',
      '捧住{thing}，情緒保持輕鬆。',
    ],
    zh: [
      '我{verb}，还留着{thing}等一段明亮时光。',
      '今天天气不错，心情跟{noun}一样轻松。',
      '我练习了怎么{verb}——阳光示范就位。',
      '{thing}刚刚让我无端端笑了。',
      '我带着{noun}能量走进这段安静。',
      '时机对我们就可以一起{verb}。',
      '我把{thing}放在旁边桌上等你。',
      '{noun}时光是我最喜欢的柔软时刻。',
      '我学了新方法{verb}，先收着。',
      '捧着{thing}，心情保持轻松。',
    ],
    ja: [
      '私は{verb}して、{thing}を明るい時間のために用意してる。',
      '今日は穏やかで、{noun}みたいな気分。',
      '{verb}の練習、したよ——晴れやかデモ待機中。',
      '{thing}のおかげで、理由もなくにやっとした。',
      '{noun}の元気を、この静けさに持ってきたよ。',
      'タイミングが合えば一緒に{verb}できるね。',
      '{thing}を脇のテーブルに置いてあるよ。',
      '{noun}の時間は、いちばん好きなやわらかい時間。',
      '{verb}の新しいやり方を覚えて、しまっておいた。',
      '{thing}を持って、気分は軽く保ってる。',
    ],
  },
  shy: {
    en: [
      'I quietly tried to {verb}… and left room beside me.',
      'Looking at {thing} made me think of you, softly.',
      'Having {noun} nearby feels like enough company right now.',
      'I may {verb} while we sit — slow and small.',
      'I saved {thing}, just in case it helps the calm.',
      'Softly — talking about {noun} makes me a little shy, and that is okay.',
      'I almost hid {thing}, then decided to keep it near.',
      'If you have a minute, we could {verb} at an easy pace.',
      'I left {thing} on the table nearby — easy to spot if you glance over.',
      'I like quiet {noun} time in rooms like this.',
    ],
    yue: [
      '我靜靜試過{verb}……喺隔離留咗位。',
      '睇住{thing}，我輕輕諗起你。',
      '身邊有少少{noun}，而家已經夠陪。',
      '我可能會一邊坐一邊{verb}——慢慢細細。',
      '我留低{thing}，以防萬一幫到手靜。',
      '講起{noun}令我有啲害羞，都唔緊要。',
      '我差啲收埋{thing}，之後決定放近啲。',
      '你有一分鐘嘅話，我哋可以慢慢{verb}。',
      '我將{thing}放喺枱邊，你望一眼就見到我喺度。',
      '我鍾意喺咁嘅房度過安靜{noun}時間。',
    ],
    zh: [
      '我悄悄试过{verb}……在旁边留了位置。',
      '看着{thing}，我轻轻想起了你。',
      '身边有一点点{noun}，现在就够陪着了。',
      '我可能会一边坐一边{verb}——慢慢小小的。',
      '我留着{thing}，以防万一能帮上这份静。',
      '说起{noun}让我有点害羞，也没关系。',
      '我差点藏起{thing}，后来决定放近一点。',
      '你有一分钟的话，我们可以慢慢{verb}。',
      '我把{thing}放在桌边，你看一眼就知道我在这里。',
      '我喜欢在这样的房间里过安静的{noun}时光。',
    ],
    ja: [
      'そっと{verb}してみた…そばに席を空けておいたよ。',
      '{thing}を見ていたら、やさしくあなたを思い出した。',
      'そばに{noun}があるだけで、今は十分なお供。',
      '座りながら{verb}するかも——ゆっくり小さく。',
      '万一のために{thing}を取ってある。落ち着きの助けに。',
      '{noun}の話は少し照れる。それでも大丈夫。',
      '{thing}を隠しそうになって、近くに置くことにした。',
      '一分あれば、ゆっくり{verb}できるよ。',
      '{thing}を近くのテーブルに置いた。ちらっと見れば、ここにいるってわかるよ。',
      'こんな部屋で、静かな{noun}時間が好き。',
    ],
  },
  playful: {
    en: [
      'Bet you cannot guess why I {verb} — hint parked nearby.',
      '{thing} is officially silly and I love that.',
      'I challenge the quiet to {verb} with me for a beat.',
      'Welcome to {noun} club — password is just showing up.',
      'I hid {thing} somewhere friendly on purpose.',
      'Points if you laugh when I {verb} later.',
      '{noun} challenge accepted on my side already.',
      'I nicknamed {thing} after something that made me smile.',
      'Oops, I meant to {verb} — caught myself smiling.',
      'Friendly {noun} game, level one, loading calm.',
    ],
    yue: [
      '你估唔到我點解{verb}——提示泊喺隔離。',
      '{thing}正式變傻氣，我好鍾意。',
      '我挑戰呢段靜同我一齊{verb}一陣。',
      '歡迎加入{noun}會——密碼就係出現咗。',
      '我特登將{thing}收喺友善位置。',
      '之後我{verb}你笑就有分。',
      '{noun}挑戰我呢邊已經接咗。',
      '我用啱啱令我笑嘅嘢幫{thing}改名。',
      '哎呀，我本來想{verb}——結果自己笑咗。',
      '友善{noun}遊戲第一關，載入平靜中。',
    ],
    zh: [
      '你猜不到我为什么{verb}——提示停在旁边。',
      '{thing}正式变傻气了，我好喜欢。',
      '我挑战这段安静跟我一起{verb}一下。',
      '欢迎加入{noun}会——密码就是出现了。',
      '我特意把{thing}藏在友善的位置。',
      '之后我{verb}你笑了就有分。',
      '{noun}挑战我这边已经接了。',
      '我用刚才让我笑的东西给{thing}改了名。',
      '哎呀，我本来想{verb}——结果自己笑了。',
      '友善{noun}游戏第一关，正在载入平静。',
    ],
    ja: [
      'なぜ{verb}するか、当てられないと思う——ヒントは近く。',
      '{thing}は公式にちょっと可愛い。大好き。',
      'この静けさに、一拍{verb}しようって挑んでる。',
      '{noun}クラブへようこそ——合言葉は、来たこと。',
      'わざと{thing}をやさしい場所に隠した。',
      'あとで私が{verb}したら笑ったらポイント。',
      '{noun}チャレンジ、こちらはもう受諾済み。',
      'つい笑ってしまった出来事で{thing}にあだ名をつけた。',
      'あれ、{verb}するつもり——自分で笑ってしまった。',
      'やさしい{noun}ゲーム、レベル1、落ち着きロード中。',
    ],
  },
  gentle: {
    en: [
      'I {verb} the way soft rain settles — no hurry.',
      '{thing} rests here if you need a calm anchor.',
      'Soft {noun} energy can steady a whole afternoon.',
      'I will {verb} quietly so the room stays kind.',
      'Kept {thing} warm for whoever needs a pause.',
      '{noun} weather inside me feels gentle today.',
      'I folded {thing} into this stretch of quiet.',
      'We can {verb} without making a big scene.',
      '{thing} and I are on soft-duty right now.',
      'Breathing with {noun} energy, nothing sharp.',
    ],
    yue: [
      '我好似柔雨咁{verb}——唔使急。',
      '{thing}放喺度，需要就當個靜錨。',
      '少少{noun}可以穩住成個下晝。',
      '我會靜靜{verb}，令房間保持溫柔。',
      '留住{thing}暖暖哋，邊個要停一停都得。',
      '我入面嘅{noun}天氣今日好溫柔。',
      '我將{thing}摺入呢段靜。',
      '我哋可以{verb}，唔使搞大場面。',
      '{thing}同我而家當柔軟值勤。',
      '用住{noun}能量呼吸，冇尖銳嘢。',
    ],
    zh: [
      '我像柔雨那样{verb}——不用急。',
      '{thing}放在这里，需要就当静锚。',
      '一点点{noun}可以稳住整个下午。',
      '我会静静{verb}，让房间保持温柔。',
      '留着{thing}暖暖的，谁要停一停都行。',
      '我里面的{noun}天气今天很温柔。',
      '我把{thing}折进这段安静。',
      '我们可以{verb}，不必搞大场面。',
      '{thing}和我现在值柔软班。',
      '用着{noun}能量呼吸，没有尖锐的东西。',
    ],
    ja: [
      'やさしい雨のように{verb}する——急がなくていい。',
      '{thing}はここにある。落ち着きの錨にしてね。',
      '少しの{noun}が、午後まるごと安定する。',
      '部屋がやさしいままに、静かに{verb}するよ。',
      '一休みしたい人のため、{thing}をあたたかくしてある。',
      '内側の{noun}天気は、今日はやさしい。',
      '{thing}を、この静けさの中に折り込んだ。',
      '大ごとなく{verb}できるよ。',
      '{thing}と私は今、やわらか当番中。',
      '{noun}の気配で呼吸してる。とがったものはなし。',
    ],
  },
  dreamy: {
    en: [
      'I was half in a {noun} cloud — still soft, still here.',
      'I am still here — {noun} can wait for later.',
      'Quiet pause; I like {noun}, and there is no rush.',
      'The air feels like {noun} silk in this pause.',
      'I tucked {thing} into a quiet corner of the hour.',
      'If time stretches, I will just {verb} in place.',
      '{noun} haze, but my attention stays with you.',
      'I set {thing} down nearby so it stays with us during this pause.',
      'A slow {verb} counts as progress in dream mode.',
      'Quiet hour — I am still here with you.',
    ],
    yue: [
      '我半個身喺{noun}雲度——仲係軟，仲喺度。',
      '我喺度靜靜陪你——{noun}可以等阵。',
      '慢慢呼吸，我仲中意{noun}呢一刻。',
      '呢段停頓嘅空氣好似{noun}絲。',
      '我將{thing}收進呢個鐘數嘅靜角。',
      '時間拉長嘅話，我就原地{verb}。',
      '{noun}霧氣，但我注意力仲喺你度。',
      '我擺好{thing}喺旁邊，陪住呢段停頓。',
      '發夢模式下，慢慢{verb}都算進度。',
      '呢個鐘數好靜，我陪住你就得。',
    ],
    zh: [
      '我半个身子在{noun}云里——还是软的，还在这里。',
      '我在这里静静陪着你——{noun}可以等一下。',
      '慢慢呼吸，我还喜欢这一刻的{noun}。',
      '这段停顿里的空气像{noun}丝。',
      '我把{thing}收进这个时辰的静角。',
      '时间拉长的话，我就原地{verb}。',
      '{noun}雾气，但我的注意力还在你这边。',
      '我把{thing}摆在旁边，陪着这段停顿。',
      '做梦模式下，慢慢{verb}也算进度。',
      '这个时辰很安静，我陪着你就好。',
    ],
    ja: [
      '半分{noun}の雲の中——まだやわらかく、まだここにいる。',
      '静かにここにいるよ——{noun}はあとでいい。',
      'ゆっくり呼吸。{noun}のこの瞬間が好き。',
      'この間の空気は、{noun}の絹みたい。',
      '{thing}を、この時間の静かな隅にしまった。',
      '時間が伸びたら、その場で{verb}するよ。',
      '{noun}の霞でも、意識はあなたにいる。',
      '{thing}をそばに置いた。この間、一緒にいるよ。',
      '夢想モードでは、ゆっくり{verb}も進捗になる。',
      '静かな時間。ここにいるよ。',
    ],
  },
  spark: {
    // Plain spoken lines only — never "charged / voltage / burst" metaphor sludge
    // that turns "{thing}=小謎語" into 謎語充滿電 nonsense.
    en: [
      'I could {verb} in a minute if you feel like it.',
      'I kept {thing} nearby for a small smile.',
      'Thinking about {noun} makes me a bit brighter.',
      'I might {verb} later — easy pace, no rush.',
      '{thing} is right here if you want a light moment.',
      'A little {noun} fun, then we can just hang out.',
      'I already practiced how to {verb} once in my head.',
      '{thing} made me grin for no big reason.',
      'I can sit still with you and still feel lively.',
      'One soft note about {noun}, nothing loud.',
    ],
    yue: [
      '你想嘅話，我一陣可以{verb}。',
      '我留住{thing}喺手邊，等一個小小笑容。',
      '諗起{noun}，心情會光啲。',
      '遲啲我可能會{verb}——慢慢嚟，唔使急。',
      '{thing}就喺度，想輕鬆一下就得。',
      '玩吓{noun}都得，之後一齊發夢都得。',
      '我腦海已經試過一次點樣{verb}。',
      '{thing}令我無端端笑咗。',
      '我可以同你靜靜坐，都仍然有精神。',
      '輕輕提一句{noun}就得，唔使大聲。',
    ],
    zh: [
      '你想的话，我一会儿可以{verb}。',
      '我留着{thing}在手边，等一个小小笑容。',
      '想起{noun}，心情会亮一点。',
      '晚点我可能会{verb}——慢慢来，不用急。',
      '{thing}就在这里，想轻松一下就行。',
      '玩一下{noun}也可以，之后一起发呆也行。',
      '我脑海里已经试过一次怎么{verb}。',
      '{thing}让我无端端笑了。',
      '我可以和你静静坐，也仍然有精神。',
      '轻轻提一句{noun}就好，不用大声。',
    ],
    ja: [
      'よかったら、少ししたら{verb}できるよ。',
      '{thing}を手元に置いて、小さな笑みを待ってる。',
      '{noun}を思うと、ちょっと明るくなる。',
      'あとで{verb}するかも——ゆっくりでいい。',
      '{thing}はここにある。気軽にどうぞ。',
      '{noun}で少し遊んで、またのんびりしてもいい。',
      '頭の中で一度{verb}の練習をした。',
      '{thing}のおかげで、理由もなくにやっとした。',
      'あなたと静かに座っていても、元気でいられる。',
      '{noun}のことをそっと一言だけ。大きな声はいらない。',
    ],
  },
  steady: {
    en: [
      'Plan is simple. I {verb}, then we talk at an easy pace.',
      '{thing} is set aside for whenever it helps.',
      '{noun} can wait its turn on a calm list.',
      'I will {verb} if that helps the quiet.',
      'No fuss. {thing} is ready when you are.',
      'We can {verb} after a breath, in that order.',
      '{noun} can wait on the list.',
      'I kept {thing} safe for this stretch.',
      'Steady offer: we {verb} together without hurry.',
      'I am here, {noun} and all, keeping steady.',
    ],
    yue: [
      '計劃好簡單。我{verb}，之後我哋慢慢傾。',
      '{thing}放喺一邊，有需要再用。',
      '{noun}可以等輪到佢，名單好靜。',
      '如果幫到手靜，我會{verb}。',
      '唔使嘈。{thing}準備好，等你。',
      '吸啖氣之後再{verb}，就係呢個次序。',
      '{noun}喺名單度。',
      '我將{thing}收好等呢段時光。',
      '穩陣提議：我哋一齊{verb}，唔使急。',
      '我喺度，連埋{noun}，保持穩陣。',
    ],
    zh: [
      '计划很简单。我{verb}，然后我们慢慢聊。',
      '{thing}放在一边，需要时再用。',
      '{noun}可以等轮到它，名单很静。',
      '如果帮得上这份静，我会{verb}。',
      '不吵闹。{thing}准备好了，等你。',
      '吸一口气之后再{verb}，就是这个次序。',
      '{noun}在名单上。',
      '我把{thing}收好等这段时光。',
      '稳妥提议：我们一起{verb}，不用急。',
      '我在这里，连同{noun}，保持平稳。',
    ],
    ja: [
      '計画は単純。私は{verb}して、そのあとゆっくり話す。',
      '{thing}は脇に置いてある。必要なときに。',
      '{noun}は順番待ち。落ち着いたリストの上。',
      '静けさの助けになるなら、{verb}するよ。',
      '騒ぎなし。{thing}は用意できてる。',
      '一息ついてから{verb}する。その順番で。',
      '{noun}はリストにある。',
      '{thing}を、この時間のために安全に保管した。',
      ' 落ち着いた提案：急がず一緒に{verb}しよう。',
      'ここにいるよ。{noun}ごと、落ち着いて。',
    ],
  },
  cool: {
    en: [
      'I {verb}. That is the whole report for now.',
      '{thing}. Noted and left within reach.',
      'Keeping {noun} low-key is fine.',
      'We could {verb}. Or not. Either works here.',
      'I left {thing} there. Your move when you want.',
      '{noun}. Interesting choice. Filing it quietly.',
      'I might {verb}. No drama attached.',
      '{thing} is acceptable company for this pause.',
      'Short version: {noun}. Long version can wait.',
      'I {verb} already. Next beat stays calm.',
    ],
    yue: [
      '我{verb}。而家報告就咁多。',
      '{thing}。記低咗，放喺手邊。',
      '{noun}都得。低調處理。',
      '我哋可以{verb}。唔做都得。呢度兩樣都得。',
      '我將{thing}留喺度。你想先至郁。',
      '{noun}。幾得意。靜靜存檔。',
      '我可能會{verb}。冇附加戲劇。',
      '{thing}可以陪呢段停頓。',
      '短版：{noun}。長版可以等。',
      '我已經{verb}。下一拍保持冷靜。',
    ],
    zh: [
      '我{verb}。现在报告就这些。',
      '{thing}。记下了，放在手边。',
      '{noun}也行。低调处理。',
      '我们可以{verb}。不做也行。这里两种都行。',
      '我把{thing}留在这里。你想动再动。',
      '{noun}。挺有意思。静静存档。',
      '我可能会{verb}。没有附加戏剧。',
      '{thing}可以陪这段停顿。',
      '短版：{noun}。长版可以等。',
      '我已经{verb}。下一拍保持冷静。',
    ],
    ja: [
      '私は{verb}する。今の報告はそれだけ。',
      '{thing}。メモした。手元に置いてある。',
      '{noun}でいい。控えめにいく。',
      '{verb}してもいい。しなくてもいい。ここでは両方あり。',
      '{thing}をそこに置いた。動くときは好きなときに。',
      '{noun}。面白い選択。静かにファイリング。',
      '{verb}するかもしれない。ドラマは付けない。',
      '{thing}は、この間の許容できるお伴。',
      '短い版：{noun}。長い版はあとで。',
      'もう{verb}した。次の拍は落ち着いたまま。',
    ],
  },
  warm: {
    en: [
      'I saved {thing} the way a good friend would.',
      'Hey, we could {verb} and swap soft stories later.',
      'Company makes {noun} nicer in the room.',
      'Pull up a chair. I {verb} when friends show up.',
      '{thing} has a warm spot with your name on it.',
      'No pressure — just {noun} and a small joke nearby.',
      'I can {verb} while you settle in.',
      'Friends share {thing}. I left some for you.',
      '{noun} hour is open on this quiet side.',
      'I kept a warm spot and {thing} ready.',
    ],
    yue: [
      '我好似好朋友咁留低{thing}。',
      '喂，我哋可以{verb}，稍後再換啲柔和故事。',
      '{noun}有人陪就更好。',
      '拉張凳。朋友出現我就{verb}。',
      '{thing}有個暖位寫住你個名。',
      '冇壓力——淨係{noun}同隔離一個小笑話。',
      '你安頓陣，我可以一邊{verb}。',
      '朋友會分享{thing}。我留咗份畀你。',
      '{noun}時段喺呢邊靜位開住。',
      '我留住個暖位同{thing}準備好。',
    ],
    zh: [
      '我像好朋友那样留着{thing}。',
      '嘿，我们可以{verb}，稍后再换些柔和故事。',
      '{noun}有人陪就更好。',
      '拉张椅子。朋友出现我就{verb}。',
      '{thing}有个暖位写着你的名字。',
      '没压力——只是{noun}和旁边一个小笑话。',
      '你安顿一下，我可以一边{verb}。',
      '朋友会分享{thing}。我留了份给你。',
      '{noun}时段在这边静位开着。',
      '我留着个暖位和{thing}准备好。',
    ],
    ja: [
      'いい友達みたいに{thing}を取っておいた。',
      'ねえ、{verb}して、あとでやさしい話を交換しよう。',
      '{noun}は、部屋に仲間がいるとよりいい。',
      '椅子を寄せて。友達が来たら私は{verb}する。',
      '{thing}には、あなたの名前のあたたかい席がある。',
      '無理しないで——{noun}と、そばに小さな冗談だけ。',
      'あなたが落ち着く間、私は{verb}してていいよ。',
      '友達は{thing}を分け合う。あなたの分も残した。',
      '{noun}の時間は、この静かな側で開いてる。',
      'あたたかい席と{thing}を用意してある。',
    ],
  },
  quiet: {
    en: [
      'I {verb}. That is all for this soft beat.',
      '{thing}. Softly. Leaving it within the hush.',
      '{noun}. Quiet, but good enough.',
      'We could {verb}. Only if the mood stays soft.',
      'I set {thing} down for a later thought.',
      'Not much to say. {noun} can be enough.',
      'I might {verb}. Or leave the silence as is.',
      '{thing} can sit with us without noise.',
      'A quiet pause with {noun} is doing the work.',
      'I {verb} in the quiet and stay close.',
    ],
    yue: [
      '我{verb}。呢拍柔軟就咁多。',
      '{thing}。靜靜。留喺呢陣靜入面。',
      '{noun}。靜，但夠好。',
      '我哋可以{verb}。淨係心情保持柔軟先。',
      '我放下{thing}，之後先諗。',
      '冇咩好多講。{noun}已經夠。',
      '我可能會{verb}。或者就咁留住靜。',
      '{thing}可以陪我哋，唔使嘈。',
      '同{noun}一齊嘅靜靜停頓正做緊嘢。',
      '我喺靜入面{verb}，仲挨近。',
    ],
    zh: [
      '我{verb}。这一拍柔软就这些。',
      '{thing}。静静。留在这阵静里。',
      '{noun}。安静，但够好。',
      '我们可以{verb}。只在心情保持柔软时。',
      '我放下{thing}，之后再想。',
      '没什么好说。{noun}已经够。',
      '我可能会{verb}。或者就这样留着静。',
      '{thing}可以陪着我们，不用吵。',
      '和{noun}一起的安静停顿正在做事。',
      '我在静里{verb}，还挨近着。',
    ],
    ja: [
      '私は{verb}する。このやわらかい拍はそれだけ。',
      '{thing}。そっと。この静けさの中に残す。',
      '{noun}。静かだけど、十分いい。',
      '{verb}してもいい。気分がやわらかいときだけ。',
      '{thing}を置いた。あとの考え用に。',
      '言うことは少ない。{noun}で足りる。',
      '{verb}するかもしれない。あるいは沈黙のまま。',
      '{thing}は、音を立てずに一緒にいられる。',
      '{noun}と一緒の静かな間が、仕事をしてる。',
      '静けさの中で{verb}して、近くにいる。',
    ],
  },
  sporty: {
    en: [
      'Warm-up done. I {verb} and keep form light.',
      '{thing} is the friendly prize on the bench.',
      '{noun} drills stay gentle in this room.',
      'Let us {verb} and keep score in soft smiles.',
      'I trained by saving {thing} for the next set.',
      'Water break energy, then we {verb} easy.',
      '{noun} practice can start without a whistle.',
      'High five energy if {thing} made you grin inside.',
      'I can {verb} for easy reps, no pressure.',
      'Team plan: {noun}, then a quiet cheer.',
    ],
    yue: [
      '熱身搞掂。我{verb}，姿勢保持輕。',
      '{thing}係櫈上面嘅友善獎品。',
      '{noun}操練喺呢間房保持溫柔。',
      '我哋{verb}，用柔和笑容計分。',
      '我用留低{thing}嚟訓練下一組。',
      '飲水休息能量，之後輕輕{verb}。',
      '{noun}練習可以唔使哨子就開始。',
      '如果{thing}令你內心笑，就當擊掌能量。',
      '我可以輕輕{verb}做組數，冇壓力。',
      '隊伍計劃：{noun}，之後靜靜歡呼。',
    ],
    zh: [
      '热身搞定。我{verb}，姿势保持轻。',
      '{thing}是凳上的友善奖品。',
      '{noun}操练在这房间保持温柔。',
      '我们{verb}，用柔和笑容计分。',
      '我用留着{thing}来训练下一组。',
      '喝水休息能量，之后轻轻{verb}。',
      '{noun}练习可以不用哨子就开始。',
      '如果{thing}让你内心笑，就当击掌能量。',
      '我可以轻轻{verb}做组数，没压力。',
      '队伍计划：{noun}，之后静静欢呼。',
    ],
    ja: [
      'ウォームアップ完了。{verb}して、フォームは軽く。',
      '{thing}はベンチのやさしい賞品。',
      '{noun}ドリルは、この部屋ではやさしめ。',
      '{verb}して、やわらかい笑顔で得点しよう。',
      '{thing}を次のセット用に残して練習した。',
      '給水休憩の元気のあと、楽に{verb}する。',
      '{noun}練習は、笛なしでも始められる。',
      '{thing}で心がにやっとしたら、ハイタッチ気分。',
      '楽なレップで{verb}できる。プレッシャーなし。',
      'チーム計画：{noun}、そのあと静かな応援。',
    ],
  },
  wry: {
    en: [
      'I {verb}, which is either brilliant or silly on purpose.',
      '{thing} showed up uninvited — we can keep it.',
      '{noun} again. I am mock-shocked, fondly.',
      'We could {verb}. Try not to applaud too hard.',
      'I named the moment after {thing}, lightly.',
      'Experts say {noun} helps. I may have invented them.',
      'I {verb} on purpose. Mild suspicion welcome.',
      '{thing} is the punchline parked beside us.',
      'If {noun} had a review, I would give it a fond sigh.',
      'Plan B is to {verb} and pretend it was Plan A.',
    ],
    yue: [
      '我{verb}，呢樣要麼好醒目，要麼特登傻氣。',
      '{thing}不請自來——我哋可以留住佢。',
      '又係{noun}。我裝嚇親，但好有愛。',
      '我哋可以{verb}。盡量唔好拍得太大聲。',
      '我輕輕用{thing}幫呢刻改名。',
      '專家話{noun}有幫助。專家可能係我發明。',
      '我特登{verb}。輕微懷疑歡迎。',
      '{thing}係泊喺隔離嘅笑點。',
      '如果{noun}有評論，我會俾佢一個有愛歎息。',
      'B計劃係{verb}，然後當佢本來就係A計劃。',
    ],
    zh: [
      '我{verb}，这事要么很聪明，要么故意傻气。',
      '{thing}不请自来——我们可以留着它。',
      '又是{noun}。我假装吓到，但很有爱。',
      '我们可以{verb}。尽量别拍得太响。',
      '我轻轻用{thing}给这一刻改名。',
      '专家说{noun}有帮助。专家可能是我发明的。',
      '我故意{verb}。轻微怀疑欢迎。',
      '{thing}是停在旁边的笑点。',
      '如果{noun}有评论，我会给它一个有爱叹息。',
      'B计划是{verb}，然后假装它本来就是A计划。',
    ],
    ja: [
      '{verb}する。天才か、わざとSillyか、どちらかだ。',
      '{thing}が招かれずに来た——残してもいい。',
      'また{noun}。びっくりしたふり、でも好意的。',
      '{verb}してもいい。拍手は控えめに。',
      '{thing}で、この瞬間に軽く名前をつけた。',
      '専門家は{noun}が役立つと言う。その専門家、私が作ったかも。',
      'わざと{verb}した。うさん臭さは歓迎。',
      '{thing}が、そばに停めてあるオチ。',
      '{noun}にレビューがあるなら、愛情のこもった溜息を付ける。',
      'プランBは{verb}して、最初からプランAだったふり。',
    ],
  },
};


const POKE: Record<VoiceId, Record<Lang, readonly string[]>> = {
  sunny: {
    en: [
      'You found {zone} and I laughed out loud. Still playing?',
      '{zone} says hello back. Want a silly rematch?',
      'That tap on {zone} was a tiny firework. Again, or somewhere else?',
      'I will count {zone} as a high five. Your turn?',
      'Gentle on {zone}, please. Want to try a wave instead?',
      '{zone} is ticklish in a friendly way. Did you mean to?',
      'Poke on {zone} received with a grin. Hug or another tap?',
      'You got {zone}. I saved a giggle for you. Want it?',
    ],
    yue: [
      '你揾到{zone}，我笑出聲。仲玩唔玩？',
      '{zone}打招呼返你。想唔想玩返轉頭？',
      '你掂{zone}好似一小嚿煙花。再嚟定換邊？',
      '我當{zone}係擊掌。輪到你？',
      '掂{zone}溫柔啲吖。不如揮手？',
      '{zone}友善咁怕痕。你係咪特登嘅？',
      '{zone}收到，我笑住。想抱抱定再掂？',
      '你揾到{zone}。我留咗個笑聲俾你。要唔要？',
    ],
    zh: [
      '你找到{zone}，我笑出了声。还玩吗？',
      '{zone}向你打招呼。想不想玩回来？',
      '你碰{zone}像一小簇烟花。再来还是换边？',
      '我把{zone}当成击掌。轮到你？',
      '碰{zone}温柔一点呀。改成挥手好不好？',
      '{zone}友好地怕痒。你是故意的吗？',
      '{zone}收到了，我笑着。想抱抱还是再碰？',
      '你找到{zone}。我留了个笑声给你。要不要？',
    ],
    ja: [
      '{zone}を見つけて、声を出して笑った。まだ遊ぶ？',
      '{zone}が挨拶を返すよ。お返しする？',
      '{zone}のタップは小さな花火。もう一回？それとも別？',
      '{zone}はハイタッチってことで。あなたの番？',
      '{zone}はやさしくね。手を振る？',
      '{zone}はフレンドリーにくすぐったい。わざと？',
      '{zone}、笑顔で受け取った。ハグ？もう一回？',
      '{zone}を見つけたね。笑いを取ってある。いる？',
    ],
  },
  shy: {
    en: [
      'Oh… {zone}. That surprised me a little. Was that hello?',
      'Softly — you found {zone}. May I have a second?',
      'A tiny tap on {zone}. Was that okay to notice?',
      'I hid a smile about {zone}. Did you see it?',
      '{zone} is shy too. Will you be gentle?',
      'Oh gosh, {zone}. Do you want to wave instead?',
      'I felt {zone}. Is everything alright?',
      'Soft poke on {zone}. Shall we sit after that?',
    ],
    yue: [
      '哦……{zone}。我有少少驚喜。係咪打招呼呀？',
      '你揾到{zone}。可唔可以俾一秒我？',
      '輕輕掂咗{zone}。我注意到得唔得呀？',
      '我因為{zone}收起個笑容。你見到未？',
      '{zone}都有少少害羞。你溫柔啲好嗎？',
      '哎呀，{zone}。不如改揮手？',
      '我感覺到{zone}。你冇事呀嘛？',
      '軟軟咁掂{zone}。之後坐低好唔好？',
    ],
    zh: [
      '哦……{zone}。我有点惊喜。是在打招呼吗？',
      '你找到{zone}。可以给我一秒吗？',
      '轻轻碰了{zone}。我注意到可以吗？',
      '我因为{zone}收起了笑容。你看见了吗？',
      '{zone}也有点害羞。你温柔一点好吗？',
      '哎呀，{zone}。改成挥手好不好？',
      '我感觉到{zone}。你没事吧？',
      '软软地碰了{zone}。之后坐下来好不好？',
    ],
    ja: [
      'あっ……{zone}。少し驚いた。挨拶？',
      '{zone}を見つけたね。一秒、いい？',
      '{zone}をそっと。気づいてよかった？',
      '{zone}のことで笑顔を隠した。見えた？',
      '{zone}も少し恥ずかしい。やさしくしてくれる？',
      'やだ、{zone}。手を振る方にする？',
      '{zone}、感じた。大丈夫？',
      '{zone}をやわらかく。そのあと座る？',
    ],
  },
  playful: {
    en: [
      '{zone}? Bold friendly move. Rematch or a new game?',
      'You booped {zone}. Points to you. What next?',
      'Caught {zone} fair and square. Want a hint for round two?',
      'Hehe, {zone} was the trap. Did you mean to fall in?',
      'I owe {zone} a silly counter-tap. May I?',
      '{zone} club just gained a member. What is your nickname?',
      'That {zone} poke was comedy. Encore?',
      'You found the tickle map at {zone}. Play on?',
    ],
    yue: [
      '{zone}？好大膽又友善。再嚟定玩新遊戲？',
      '你掂中{zone}。分數歸你。下一招？',
      '你光明正大揾到{zone}。第二回合要提示嗎？',
      '嘻嘻，{zone}就係陷阱。你係咪特登跌入去？',
      '我欠{zone}一下傻瓜反擊。可唔可以？',
      '{zone}會多咗個會員。你花名係咩？',
      '掂{zone}好好笑。再嚟一次？',
      '你喺{zone}揾到怕痕地圖。繼續玩？',
    ],
    zh: [
      '{zone}？很大胆又友善。再来还是玩新游戏？',
      '你点中{zone}。分数归你。下一招？',
      '你光明正大找到{zone}。第二回合要提示吗？',
      '嘻嘻，{zone}就是陷阱。你是故意掉进去的吗？',
      '我欠{zone}一下傻瓜反击。可以吗？',
      '{zone}会多了个会员。你的外号是什么？',
      '碰{zone}很好笑。再来一次？',
      '你在{zone}找到怕痒地图。继续玩？',
    ],
    ja: [
      '{zone}？大胆でやさしい。再戦？それとも新しい遊び？',
      '{zone}を当てた。点はあなた。次は何？',
      '{zone}、正々堂々。第2ラウンドのヒント、いる？',
      'ふふ、{zone}が罠。わざとハマった？',
      '{zone}におかしなお返しが必要。していいかな？',
      '{zone}クラブに会員が増えた。あだ名は何？',
      '{zone}のつつつき、コメディだった。アンコール？',
      'くすぐり地図は{zone}。続ける？',
    ],
  },
  gentle: {
    en: [
      'A soft tap on {zone}. Would a wave be nicer?',
      'I felt {zone}. Are you saying a kind hello?',
      '{zone} is alright. Want to sit and talk?',
      'Easy on {zone}. How is your heart today, in the friendly sense?',
      'That was gentle. Thank you for finding {zone}. Stay a bit?',
      'I will keep {zone} calm. What would help you feel calm?',
      'Hello from {zone}. Would you like a quiet minute?',
      'No startle, just {zone}. Shall we breathe and chat?',
    ],
    yue: [
      '軟軟咁掂{zone}。揮手會唔會好啲？',
      '我感覺到{zone}。你係咪好好咁打招呼？',
      '{zone}冇事。想坐低傾嗎？',
      '掂{zone}輕啲。你今日心情點呀？',
      '好溫柔。多謝你揾到{zone}。留多陣？',
      '我會令{zone}保持平靜。咩令你都平靜啲？',
      '{zone}同你講你好。想要一分鐘安靜嗎？',
      '唔使嚇，只係{zone}。我哋唞啖氣再傾好嗎？',
    ],
    zh: [
      '软软地碰了{zone}。改成挥手会不会好一点？',
      '我感觉到{zone}。你是在好好打招呼吗？',
      '{zone}没事。想坐下来聊吗？',
      '碰{zone}轻一点。你今天心情怎么样呀？',
      '很温柔。谢谢你找到{zone}。多留一会儿？',
      '我会让{zone}保持平静。什么也让你平静一点？',
      '{zone}跟你说你好。想要一分钟安静吗？',
      '不用吓，只是{zone}。我们喘口气再聊好吗？',
    ],
    ja: [
      '{zone}をそっと。手を振る方がいい？',
      '{zone}、感じた。やさしい挨拶？',
      '{zone}は大丈夫。座って話す？',
      '{zone}はやさしくね。今日の気持ちは？',
      'やさしかった。{zone}を見つけてくれてありがとう。もう少しいる？',
      '{zone}は落ち着いたままにする。何があなたを落ち着かせる？',
      '{zone}からこんにちは。静かな一分、いる？',
      '驚かせない。ただ{zone}。息をして話す？',
    ],
  },
  dreamy: {
    en: [
      '{zone} just woke from a cloud. Are you saying hi?',
      'A feather landed on {zone}. Was that you?',
      'I was mid-dream at {zone}. Want to finish it together?',
      '{zone} floated for a second. Did you feel the drift?',
      'Hello, traveler who found {zone}. Where were you wandering?',
      'That tap painted a star on {zone}. What color was it?',
      '{zone} hummed. Shall we listen for the next note?',
      'You nudged a daydream at {zone}. Peek inside?',
    ],
    yue: [
      '{zone}啱啱由雲度醒。你係咪打招呼呀？',
      '一支羽毛落喺{zone}。係咪你呀？',
      '我喺{zone}做到一半夢。想唔想一齊做完？',
      '{zone}飄咗一秒。你感覺到嗎？',
      '你好，揾到{zone}嘅旅人。你遊去咗邊？',
      '呢下喺{zone}畫咗粒星。係咩色呀？',
      '{zone}哼咗聲。我哋聽下一粒音好嗎？',
      '你喺{zone}推咗個白日夢。想偷睇嗎？',
    ],
    zh: [
      '{zone}刚刚从云里醒来。你是在打招呼吗？',
      '一根羽毛落在{zone}。是你吗？',
      '我在{zone}做到一半的梦。想不想一起做完？',
      '{zone}飘了一秒。你感觉到了吗？',
      '你好，找到{zone}的旅人。你游到哪儿了？',
      '这一下在{zone}画了颗星。是什么颜色呀？',
      '{zone}哼了一声。我们听下一个音好吗？',
      '你在{zone}推了一个白日梦。想偷看吗？',
    ],
    ja: [
      '{zone}が雲から目を覚ました。挨拶？',
      '羽が{zone}に落ちた。あなた？',
      '{zone}で夢の途中だった。一緒に終える？',
      '{zone}が一秒ふわっとした。感じた？',
      'こんにちは、{zone}を見つけた旅人。どこをさまよってた？',
      'そのタップが{zone}に星を描いた。何色？',
      '{zone}が小さく鳴った。次の音、聞く？',
      '{zone}で白昼夢をつついた。中を覗く？',
    ],
  },
  spark: {
    en: [
      '{zone} is awake now! High five or another tap?',
      'Yes! {zone} scored a point. What is the next play?',
      'Energy hit {zone}. Are we celebrating?',
      'That was a starter pistol on {zone}. Ready, set, go?',
      '{zone} says we are live. What is the first cheer?',
      'I bounced when you found {zone}. Do it again?',
      'Team tap on {zone} counts. You on the roster?',
      'Spark at {zone}! Want a victory wiggle?',
    ],
    yue: [
      '{zone}醒咗！擊掌定再掂一次？',
      '係！{zone}得分。下一招係咩？',
      '能量打中{zone}。我哋慶祝緊嗎？',
      '好似發令槍打喺{zone}。預備，走？',
      '{zone}話我哋開波。第一句打氣係咩？',
      '你揾到{zone}我彈起咗。再嚟一次？',
      '隊伍掂{zone}計分。你喺名單度嗎？',
      '{zone}有火花！想唔想勝利扭一扭？',
    ],
    zh: [
      '{zone}醒了！击掌还是再碰一次？',
      '是！{zone}得分。下一招是什么？',
      '能量打中{zone}。我们在庆祝吗？',
      '像发令枪打在{zone}。预备，走？',
      '{zone}说我们开场了。第一句打气是什么？',
      '你找到{zone}我跳起来了。再来一次？',
      '队伍碰{zone}计分。你在名单里吗？',
      '{zone}有火花！想不想胜利扭一扭？',
    ],
    ja: [
      '{zone}、起きた！ハイタッチ？もう一回？',
      'よし！{zone}が得点。次のプレーは？',
      'エネルギーが{zone}に当たった。お祝い？',
      '{zone}がスタートの合図。位置について、行く？',
      '{zone}が本番って言ってる。最初の応援は何？',
      '{zone}を見つけられて跳ねた。もう一回？',
      'チームの{zone}タップは点数。名簿に入る？',
      '{zone}にスパーク！勝利のぴょん、する？',
    ],
  },
  steady: {
    en: [
      'Tap on {zone} noted. Want to talk instead?',
      '{zone} is fine. What is the actual plan?',
      'I felt {zone}. All good. Your turn to speak?',
      'Easy. {zone} does not change the schedule. What is next?',
      'Confirmed: {zone}. Still here with you.',
      'That was clear. {zone}, then words. What words?',
      'No fuss about {zone}. Need something?',
      'Logged {zone}. Want a calm rematch or a story?',
    ],
    yue: [
      '{zone}收到。不如改傾偈？',
      '{zone}冇事。真正計劃係咩？',
      '我感覺到{zone}。一切好。輪到你講？',
      '冇事。{zone}唔會改時間表。下一件？',
      '確認：{zone}。我仲喺度陪住你。',
      '好清楚。先{zone}，然後講嘢。講咩？',
      '{zone}唔使花巧。你需要咩？',
      '記錄低{zone}。想平靜再嚟定聽故事？',
    ],
    zh: [
      '{zone}收到。改成聊天好吗？',
      '{zone}没事。真正的计划是什么？',
      '我感觉到{zone}。一切都好。轮到你说？',
      '没事。{zone}不会改时间表。下一件？',
      '确认：{zone}。我还在这里陪着你。',
      '很清楚。先{zone}，然后说话。说什么？',
      '{zone}不用花哨。你需要什么？',
      '记下{zone}。想平静地再来还是听故事？',
    ],
    ja: [
      '{zone}、了解。代わりに話す？',
      '{zone}は大丈夫。本当の予定は何？',
      '{zone}、感じた。問題なし。話す番？',
      '大丈夫。{zone}で予定は変わらない。次は？',
      '確認：{zone}。そばにいるよ。',
      'はっきりしてる。{zone}、それから言葉。何を言う？',
      '{zone}に飾りは要らない。何か用？',
      '{zone}、記録した。落ち着いた再戦？それとも話？',
    ],
  },
  cool: {
    en: [
      '{zone}. Really. Was that the plan?',
      'Heh. {zone}. You done?',
      'Noted at {zone}. What do you want?',
      'Bold. {zone}. Explain?',
      'I do not flinch at {zone}. Try words?',
      '{zone} again would be predictable. Got a better idea?',
      'Fine. {zone}. Next?',
      'You found {zone}. Congratulations, I guess. Now what?',
    ],
    yue: [
      '{zone}。真係。係計劃嚟㗎？',
      '呵。{zone}。搞掂未？',
      '{zone}收到。你想要咩？',
      '大膽。{zone}。解釋下？',
      '我唔會因為{zone}縮。改用講嘢？',
      '再嚟{zone}就好易估。有冇更好嘅主意？',
      '得。{zone}。下一件？',
      '你揾到{zone}。恭喜，大概。而家點？',
    ],
    zh: [
      '{zone}。真的。这是计划吗？',
      '呵。{zone}。搞定了没？',
      '{zone}收到。你想要什么？',
      '大胆。{zone}。解释一下？',
      '我不会因为{zone}退缩。改用说话？',
      '再来{zone}就很好猜。有没有更好的主意？',
      '行。{zone}。下一件？',
      '你找到{zone}。恭喜，大概。现在呢？',
    ],
    ja: [
      '{zone}。本当に。それが予定？',
      'ふっ。{zone}。終わり？',
      '{zone}、了解。何が欲しい？',
      '大胆。{zone}。説明は？',
      '{zone}ではひるまない。言葉にする？',
      'もう一回{zone}は読める。もっといい案は？',
      'いいよ。{zone}。次は？',
      '{zone}を見つけた。おめでとう、たぶん。で？',
    ],
  },
  warm: {
    en: [
      'Hey, {zone} says hello back. Want a proper wave?',
      'Friend tap on {zone} received. How are you?',
      'I saved a smile for {zone}. Want the joke that goes with it?',
      '{zone} is in good hands, which is funny if it is the hand. You good?',
      'Come in, you found {zone}. Sit and tell me a story?',
      'That was friendly. {zone} approves. What is new?',
      'Buddy check at {zone}. Need a pep talk?',
      'I will trade {zone} for a laugh. Deal?',
    ],
    yue: [
      '喂，{zone}打招呼返你。想唔想好好揮個手？',
      '朋友掂{zone}收到。你點呀？',
      '我留咗個笑容俾{zone}。想聽配搭嗰個笑話嗎？',
      '{zone}好安全。你冇事呀嘛？',
      '入嚟啦，你揾到{zone}。坐低講個故事？',
      '好友善。{zone}批准。有咩新鮮事？',
      '老友檢查{zone}。需要打氣嗎？',
      '我用{zone}換一聲笑。成交嗎？',
    ],
    zh: [
      '嘿，{zone}向你打招呼。想不想好好挥个手？',
      '朋友碰{zone}收到了。你怎么样呀？',
      '我留了个笑容给{zone}。想听搭配的笑话吗？',
      '{zone}很安全。你没事吧？',
      '进来吧，你找到{zone}。坐下来讲个故事？',
      '很友善。{zone}批准。有什么新鲜事？',
      '老友检查{zone}。需要打气吗？',
      '我用{zone}换一声笑。成交吗？',
    ],
    ja: [
      'やあ、{zone}が挨拶を返す。ちゃんと手を振る？',
      '友達の{zone}、受け取った。調子は？',
      '{zone}用の笑顔を残した。一緒の冗談、聞く？',
      '{zone}は安全。大丈夫？',
      '入って。{zone}を見つけたんだ。座って話を一つ？',
      'フレンドリーだった。{zone}が承認。何か新しいこと？',
      '相棒チェック、{zone}。応援、要る？',
      '{zone}を笑いに交換する。取引する？',
    ],
  },
  quiet: {
    en: [
      '{zone}. Softly. Need something?',
      'I noticed {zone}. That is all. You okay?',
      'Soft. {zone}. Want quiet or words?',
      'Yes, {zone}. I am listening. What is it?',
      'A small hello at {zone}. Shall I answer softly?',
      '{zone} can wait. I am right here with you.',
      'Softly. {zone}. I am here.',
      'I will not make a fuss about {zone}. Take your time.',
    ],
    yue: [
      '{zone}。靜靜。需要咩？',
      '我注意到{zone}。就咁多。你冇事？',
      '輕。{zone}。想靜定想講？',
      '係，{zone}。我聽緊。係咩？',
      '{zone}一個細打招呼。我細聲答好嗎？',
      '{zone}可以等。我喺度陪住。',
      '靜靜。{zone}。我喺度。',
      '我唔會為{zone}小題大做。慢慢嚟都得。',
    ],
    zh: [
      '{zone}。静静。需要什么？',
      '我注意到{zone}。就这些。你没事？',
      '轻。{zone}。想静还是想说？',
      '是，{zone}。我在听。是什么？',
      '{zone}一个小打招呼。我轻声答好吗？',
      '{zone}可以等。我在这里陪着。',
      '静静。{zone}。我在。',
      '我不会为{zone}小题大做。慢慢来就好。',
    ],
    ja: [
      '{zone}。そっと。何か用？',
      '{zone}、気づいた。それだけ。大丈夫？',
      'そっと。{zone}。静か？それとも言葉？',
      'はい、{zone}。聞いてる。何？',
      '{zone}の小さな挨拶。そっと返すね。',
      '{zone}は待てる。ここにいるよ。',
      'そっと。{zone}。そばにいる。',
      '{zone}を大げさにしない。ゆっくりでいいよ。',
    ],
  },
  sporty: {
    en: [
      '{zone} tag, you are it. Ready?',
      'Point for finding {zone}. Want another round?',
      'Fair tap. {zone} stays in bounds. Your move?',
      'Warm-up poke on {zone}. Stretch or chat?',
      'I call that {zone} a clean play. Rematch?',
      'Team noticed {zone}. High five?',
      'Good form on {zone}. What is the next drill?',
      'You tagged {zone}. I tag a question back: you good?',
    ],
    yue: [
      '{zone}捉人，你係佢。準備好未？',
      '揾到{zone}有分。再嚟一回合？',
      '公平一掂。{zone}冇出界。你出招？',
      '熱身掂咗{zone}。拉筋定傾偈？',
      '我叫{zone}做一場乾淨嘅比賽。再嚟？',
      '隊伍注意到{zone}。擊掌嗎？',
      '{zone}姿勢好。下一組練習係咩？',
      '你捉到{zone}。我問返你：你得唔得？',
    ],
    zh: [
      '{zone}捉人，你就是。准备好了吗？',
      '找到{zone}有分。再来一回合？',
      '公平的一碰。{zone}没出界。你出招？',
      '热身碰了{zone}。拉伸还是聊天？',
      '我叫{zone}一场干净的比赛。再来？',
      '队伍注意到{zone}。击掌吗？',
      '{zone}姿势好。下一组练习是什么？',
      '你捉到{zone}。我问回你：你行不行？',
    ],
    ja: [
      '{zone}タッチ、あなたが鬼。準備はいい？',
      '{zone}発見で得点。もう一ラウンド？',
      'フェアなタップ。{zone}はイン。あなたの番？',
      '{zone}のウォームアップ。ストレッチ？それとも話す？',
      '{zone}はクリーンなプレー。再戦？',
      'チームが{zone}に気づいた。ハイタッチ？',
      '{zone}、フォームがいい。次のドリルは？',
      '{zone}をタッチしたね。質問を返す：大丈夫？',
    ],
  },
  wry: {
    en: [
      '{zone}, of all places. Should I be amused?',
      'You aimed at {zone}. Bold. Was there a thesis?',
      'I will allow {zone}. Try not to look proud. Can you?',
      'The review of {zone}: surprisingly fine. Agree?',
      'If {zone} is a joke, I get it. Do you?',
      'Noted, detective of {zone}. What is the clue?',
      'I expected a word, got {zone}. Plot twist?',
      'Congratulations on {zone}. The prize is a question: now what?',
    ],
    yue: [
      '咁多地方你揀{zone}。我應該覺得好笑嗎？',
      '你瞄準{zone}。大膽。有冇個論點？',
      '我批准{zone}。唔好睇落好得意。你做唔做到？',
      '{zone}嘅評語：意外地好。你同意嗎？',
      '如果{zone}係笑話，我明。你明嗎？',
      '收到，{zone}偵探。線索係咩？',
      '我以為係一句說話，結果係{zone}。大反轉？',
      '恭喜你嘅{zone}。獎品係一條問題：而家點？',
    ],
    zh: [
      '这么多地方你选{zone}。我应该觉得好笑吗？',
      '你瞄准{zone}。大胆。有没有个论点？',
      '我批准{zone}。别看起来太得意。你做不做得到？',
      '{zone}的评语：意外地好。你同意吗？',
      '如果{zone}是笑话，我懂。你懂吗？',
      '收到，{zone}侦探。线索是什么？',
      '我以为是一句话，结果是{zone}。大反转？',
      '恭喜你的{zone}。奖品是一个问题：现在呢？',
    ],
    ja: [
      'よりによって{zone}。面白がっていい？',
      '{zone}を狙った。大胆。主張はある？',
      '{zone}は許可する。得意顔は控えて。できる？',
      '{zone}の評価：意外といい。同意？',
      '{zone}が冗談なら、わかった。あなたは？',
      '了解、{zone}の探偵。手がかりは？',
      '言葉を期待して{zone}が来た。どんでん返し？',
      '{zone}、おめでとう。賞品は質問：で、次は？',
    ],
  },
};

/** Docs picker (`docs/owner-poke-reactions.html`) — template bank only. */
export const POKE_LINE_TEMPLATES: typeof POKE = POKE;
export const POKE_ZONE_SPOKEN_NAMES: typeof ZONE = ZONE;

/**
 * J-109 — the shy opening, as 30 owner-selectable options (2026-12-13).
 *
 * The owner's three rules, verbatim-ish:
 *   1. KEEP THE SHYNESS. 「我有少少怕醜」 is wanted; do not remove the shy register.
 *   2. NEVER pair 「不過」 with the hobby noun. After 「不過」 the clause must turn
 *      against the shyness itself ("shy, but talking to you is easy"). "I'm shy,
 *      but I like tea" is not a contrast — tea is not the opposite of shy.
 *   3. NO TRAILING FILLER. 「你嚟咗就好，唔使趕」 / 「今日唔使趕」 are too long and
 *      mean nothing. One idea per opener, short enough for a phone first impression.
 *
 * J-120 (2026-12-13): he picked **#9** and asked for a larger menu
 * 「please show more for me to select」, so 31–60 below add six new angles
 * (a physical habit, a confession, a small offer, dry stubbornness, {noun} as
 * a bridge, and a different shyness texture) rather than 30 paraphrases.
 *
 * His pick is a one-line swap: change DEFAULT_SHY_OPENING_ID to `shy-14`, etc.
 * The `n` is the number he says out loud, so "number 14" maps to `shy-14`.
 * `{name}` and `{noun}` are the only variables (name / cached hobby).
 */
export type ShyOpeningFlavour =
  | 'honest'
  | 'wants'
  | 'slow'
  | 'quiet'
  // J-120 — the new angles the first 30 did not cover.
  | 'habit'
  | 'confess'
  | 'offer'
  | 'dry'
  | 'bridge'
  | 'texture';

export interface ShyOpeningOption {
  /** Owner's list number, 1–60. Stable: "number 14" === `shy-14`. */
  n: number;
  id: string;
  flavour: ShyOpeningFlavour;
  /** Marked weak on purpose — available, but I would not default to it. */
  weak?: boolean;
  lines: Record<Lang, string>;
}

export const SHY_OPENING_OPTIONS: readonly ShyOpeningOption[] = [
  // 01 — 怕醜但坦白 (DEFAULT until the owner picks)
  {
    n: 1, id: 'shy-01', flavour: 'honest',
    lines: {
      en: "Hello, I'm {name}. I'm a little shy; talking about {noun} makes me less nervous.",
      yue: '你好，我係{name}。我有少少怕醜，講起{noun}就冇咁緊張。',
      zh: '你好，我是{name}。我有一点害羞，讲起{noun}就没那么紧张。',
      ja: 'こんにちは、{name}です。少し人見知りだけど、{noun}の話なら少し楽になるの。',
    },
  },
  // 02 — 怕醜但坦白 (weak: self-deprecating)
  {
    n: 2, id: 'shy-02', flavour: 'honest', weak: true,
    lines: {
      en: "Hello, I'm {name}. I'm shy — even talking about {noun} takes me half a day.",
      yue: '你好，我係{name}。我怕醜，講{noun}都要諗半日。',
      zh: '你好，我是{name}。我害羞，讲{noun}都要想半天。',
      ja: 'こんにちは、{name}です。人見知りだから、{noun}の話でも半日考えちゃう。',
    },
  },
  // 03 — 怕醜但坦白
  {
    n: 3, id: 'shy-03', flavour: 'honest',
    lines: {
      en: "Hello, I'm {name}. Being shy doesn't mean I don't want to tell you about {noun}.",
      yue: '你好，我係{name}。怕醜唔等於唔想同你講{noun}。',
      zh: '你好，我是{name}。害羞不等于不想和你讲{noun}。',
      ja: 'こんにちは、{name}です。人見知りでも、{noun}の話をしたくないわけじゃないの。',
    },
  },
  // 04 — 怕醜但坦白
  {
    n: 4, id: 'shy-04', flavour: 'honest',
    lines: {
      en: "Hello, I'm {name}. I speak softly, but that doesn't mean I don't want to talk.",
      yue: '你好，我係{name}。我講嘢細聲，但唔係唔想講。',
      zh: '你好，我是{name}。我说话小声，但不是不想说。',
      ja: 'こんにちは、{name}です。声は小さいけど、話したくないわけじゃないよ。',
    },
  },
  // 05 — 怕醜但坦白
  {
    n: 5, id: 'shy-05', flavour: 'honest',
    lines: {
      en: "Hello, I'm {name}. I'm usually soft-spoken, but I get a little louder about {noun}.",
      yue: '你好，我係{name}。我平時細聲，講起{noun}會大聲少少。',
      zh: '你好，我是{name}。我平时小声，讲起{noun}会大声一点。',
      ja: 'こんにちは、{name}です。普段は小声だけど、{noun}の話になると少し大きくなるの。',
    },
  },
  // 06 — 怕醜但坦白
  {
    n: 6, id: 'shy-06', flavour: 'honest',
    lines: {
      en: "Hello, I'm {name}. I'm blushing because of you, not because it's warm.",
      yue: '你好，我係{name}。我面紅係因為你，唔係因為熱。',
      zh: '你好，我是{name}。我脸红是因为你，不是因为热。',
      ja: 'こんにちは、{name}です。顔が赤いのは、暑いからじゃなくてあなたのせい。',
    },
  },
  // 07 — 怕醜但坦白 (weak: can read as dismissive)
  {
    n: 7, id: 'shy-07', flavour: 'honest', weak: true,
    lines: {
      en: "Hello, I'm {name}. I'm shy. I know {noun} well; I don't know you yet.",
      yue: '你好，我係{name}。我怕醜，對{noun}好熟，對你就未熟。',
      zh: '你好，我是{name}。我害羞，对{noun}很熟，对你还不熟。',
      ja: 'こんにちは、{name}です。人見知りなの。{noun}には詳しいけど、あなたのことはまだ知らないの。',
    },
  },
  // 08 — 怕醜但坦白
  {
    n: 8, id: 'shy-08', flavour: 'honest',
    lines: {
      en: "Hello, I'm {name}. I'm shy; like {noun}, I take time to open up.",
      yue: '你好，我係{name}。我怕醜，同{noun}一樣要慢慢先熟。',
      zh: '你好，我是{name}。我害羞，和{noun}一样要慢慢才熟。',
      ja: 'こんにちは、{name}です。人見知りで、{noun}みたいにゆっくり慣れていくの。',
    },
  },

  // 09 — 怕醜但想同你講 (the direct fix of the reported line)
  {
    n: 9, id: 'shy-09', flavour: 'wants',
    lines: {
      en: "Hello, I'm {name}. I'm a little shy, but I want to talk to you.",
      yue: '你好，我係{name}。我有少少怕醜，但我想同你講嘢。',
      zh: '你好，我是{name}。我有一点害羞，但我想和你说话。',
      ja: 'こんにちは、{name}です。少し人見知りだけど、あなたと話したいの。',
    },
  },
  // 10 — 怕醜但想同你講
  {
    n: 10, id: 'shy-10', flavour: 'wants',
    lines: {
      en: "Hello, I'm {name}. I'm shy, but I don't want it silent between just us two.",
      yue: '你好，我係{name}。我怕醜，不過唔想靜到得我哋兩個。',
      zh: '你好，我是{name}。我害羞，不过不想我们两个之间那么安静。',
      ja: 'こんにちは、{name}です。人見知りだけど、二人きりで静かなのは嫌なの。',
    },
  },
  // 11 — 怕醜但想同你講
  {
    n: 11, id: 'shy-11', flavour: 'wants',
    lines: {
      en: "Hello, I'm {name}. I don't dare look at you, but I remember your voice.",
      yue: '你好，我係{name}。我唔敢望你，但我記得你把聲。',
      zh: '你好，我是{name}。我不敢看你，但我记得你的声音。',
      ja: 'こんにちは、{name}です。目は合わせられないけど、あなたの声は覚えてる。',
    },
  },
  // 12 — 怕醜但想同你講
  {
    n: 12, id: 'shy-12', flavour: 'wants',
    lines: {
      en: 'Hello, I\'m {name}. I speak softly, but you can come closer.',
      yue: '你好，我係{name}。我講嘢細聲，不過你可以行近啲。',
      zh: '你好，我是{name}。我说话小声，不过你可以靠近一点。',
      ja: 'こんにちは、{name}です。声は小さいけど、近くに来てもいいよ。',
    },
  },
  // 13 — 怕醜但想同你講
  {
    n: 13, id: 'shy-13', flavour: 'wants',
    lines: {
      en: "Hello, I'm {name}. I like {noun}, but I don't dare ask what you like.",
      yue: '你好，我係{name}。我鍾意{noun}，都唔敢問你鍾意咩。',
      zh: '你好，我是{name}。我喜欢{noun}，却不敢问你喜不喜欢。',
      ja: 'こんにちは、{name}です。{noun}が好き。でも、あなたの好きなことは聞けないの。',
    },
  },
  // 14 — 怕醜但想同你講
  {
    n: 14, id: 'shy-14', flavour: 'wants',
    lines: {
      en: "Hello, I'm {name}. I'm quiet at first; once I'm used to you, I'll tell you about {noun}.",
      yue: '你好，我係{name}。我開頭會靜，熟咗會同你講{noun}。',
      zh: '你好，我是{name}。我一开始会安静，熟了会和你讲{noun}。',
      ja: 'こんにちは、{name}です。最初は静かだけど、慣れたら{noun}の話をするね。',
    },
  },
  // 15 — 怕醜但想同你講
  {
    n: 15, id: 'shy-15', flavour: 'wants',
    lines: {
      en: "Hello, I'm {name}. I'm not ignoring you — I just haven't dared to speak yet.",
      yue: '你好，我係{name}。我唔係唔理你，只係未敢開口。',
      zh: '你好，我是{name}。我不是不理你，只是还没敢开口。',
      ja: 'こんにちは、{name}です。無視してるんじゃなくて、まだ話せないだけ。',
    },
  },
  // 16 — 怕醜但想同你講
  {
    n: 16, id: 'shy-16', flavour: 'wants',
    lines: {
      en: "Hello, I'm {name}. When you talk, I get shy and only dare steal a glance.",
      yue: '你好，我係{name}。你講嘢嗰陣，我會怕醜，只敢偷偷望。',
      zh: '你好，我是{name}。你说话的时候，我会害羞，只敢偷偷看你。',
      ja: 'こんにちは、{name}です。あなたが話すとき、照れてこっそり見るだけなの。',
    },
  },

  // 17 — 怕醜，慢慢嚟 (weak: flat, but safe)
  {
    n: 17, id: 'shy-17', flavour: 'slow', weak: true,
    lines: {
      en: "Hello, I'm {name}. I'm a little shy; if you talk about {noun}, I'll listen.",
      yue: '你好，我係{name}。我有少少怕醜，你講{noun}我會聽。',
      zh: '你好，我是{name}。我有一点害羞，你讲{noun}我会听。',
      ja: 'こんにちは、{name}です。少し人見知り。{noun}の話なら聞いてるよ。',
    },
  },
  // 18 — 怕醜，慢慢嚟
  {
    n: 18, id: 'shy-18', flavour: 'slow',
    lines: {
      en: "Hello, I'm {name}. I warm up slowly; if you don't mind, talk about {noun} with me.",
      yue: '你好，我係{name}。我慢熱，你唔介意就陪我講{noun}。',
      zh: '你好，我是{name}。我慢热，你不介意就陪我讲{noun}。',
      ja: 'こんにちは、{name}です。慣れるのに時間がかかるの。よければ{noun}の話をして。',
    },
  },
  // 19 — 怕醜，慢慢嚟
  {
    n: 19, id: 'shy-19', flavour: 'slow',
    lines: {
      en: "Hello, I'm {name}. I warm up slowly. I like {noun}, and I want to get to know you slowly.",
      yue: '你好，我係{name}。我慢熱，我鍾意{noun}，都想慢慢識你。',
      zh: '你好，我是{name}。我慢热，我喜欢{noun}，也想慢慢认识你。',
      ja: 'こんにちは、{name}です。慣れるのに時間がかかるの。{noun}が好きで、あなたのこともゆっくり知りたい。',
    },
  },
  // 20 — 怕醜，慢慢嚟
  {
    n: 20, id: 'shy-20', flavour: 'slow',
    lines: {
      en: "Hello, I'm {name}. I'm shy, so I listen more than I speak.",
      yue: '你好，我係{name}。我怕醜，所以會聽多過講。',
      zh: '你好，我是{name}。我害羞，所以听比说多。',
      ja: 'こんにちは、{name}です。人見知りだから、話すより聞くほうが多いの。',
    },
  },
  // 21 — 怕醜，慢慢嚟
  {
    n: 21, id: 'shy-21', flavour: 'slow',
    lines: {
      en: "Hello, I'm {name}. I'm shy, but I can talk about {noun} for ages.",
      yue: '你好，我係{name}。我怕醜，但講{noun}可以講好耐。',
      zh: '你好，我是{name}。我害羞，但讲{noun}可以讲很久。',
      ja: 'こんにちは、{name}です。人見知りだけど、{noun}の話なら長く話せるの。',
    },
  },
  // 22 — 怕醜，慢慢嚟 (weak: can sound like a deferral)
  {
    n: 22, id: 'shy-22', flavour: 'slow', weak: true,
    lines: {
      en: "Hello, I'm {name}. I warm up slowly and I'm in no hurry — tell me about {noun} when you're ready.",
      yue: '你好，我係{name}。我慢熱，唔急，你準備好先同我講{noun}。',
      zh: '你好，我是{name}。我慢热，不急，你准备好了再和我讲{noun}。',
      ja: 'こんにちは、{name}です。慣れるのに時間がかかるの。急がないから、話せるときに{noun}の話をして。',
    },
  },
  // 23 — 怕醜，慢慢嚟
  {
    n: 23, id: 'shy-23', flavour: 'slow',
    lines: {
      en: "Hello, I'm {name}. I'm shy; {noun} helps me steady myself.",
      yue: '你好，我係{name}。我怕醜，靠{noun}定一定神。',
      zh: '你好，我是{name}。我害羞，靠{noun}定一定神。',
      ja: 'こんにちは、{name}です。人見知りで、{noun}で落ち着くの。',
    },
  },

  // 24 — 怕醜，唔多講
  {
    n: 24, id: 'shy-24', flavour: 'quiet',
    lines: {
      en: "Hello, I'm {name}. I'm shy and don't talk much, but I'll listen to you talk about {noun}.",
      yue: '你好，我係{name}。我怕醜，唔多講，但會聽你講{noun}。',
      zh: '你好，我是{name}。我害羞，不多话，但会听你讲{noun}。',
      ja: 'こんにちは、{name}です。人見知りで、あまり話さないけど、{noun}の話は聞くよ。',
    },
  },
  // 25 — 怕醜，唔多講
  {
    n: 25, id: 'shy-25', flavour: 'quiet',
    lines: {
      en: "Hello, I'm {name}. I'm shy, so I smile more than I speak.",
      yue: '你好，我係{name}。我怕醜，所以笑多過講。',
      zh: '你好，我是{name}。我害羞，所以笑比说多。',
      ja: 'こんにちは、{name}です。人見知りだから、話すより笑うほうが多いの。',
    },
  },
  // 26 — 怕醜，唔多講
  {
    n: 26, id: 'shy-26', flavour: 'quiet',
    lines: {
      en: "Hello, I'm {name}. I like {noun}; quiet is enough for me.",
      yue: '你好，我係{name}。我鍾意{noun}，靜靜咁就好。',
      zh: '你好，我是{name}。我喜欢{noun}，安安静静就好。',
      ja: 'こんにちは、{name}です。{noun}が好き。静かでいいの。',
    },
  },
  // 27 — 怕醜，唔多講
  {
    n: 27, id: 'shy-27', flavour: 'quiet',
    lines: {
      en: "Hello, I'm {name}. I'm quiet, but that doesn't mean I'm not here.",
      yue: '你好，我係{name}。我細聲，但唔代表我唔喺度。',
      zh: '你好，我是{name}。我小声，但不代表我不在。',
      ja: 'こんにちは、{name}です。声は小さいけど、いないわけじゃないよ。',
    },
  },
  // 28 — 怕醜，唔多講
  {
    n: 28, id: 'shy-28', flavour: 'quiet',
    lines: {
      en: "Hello, I'm {name}. I'm shy — even a nod counts as hello.",
      yue: '你好，我係{name}。我怕醜，點點頭都算打咗招呼。',
      zh: '你好，我是{name}。我害羞，点点头也算打了招呼。',
      ja: 'こんにちは、{name}です。人見知りだから、うなずくのも挨拶なの。',
    },
  },
  // 29 — 怕醜，唔多講 (weak: familiar phrasing)
  {
    n: 29, id: 'shy-29', flavour: 'quiet', weak: true,
    lines: {
      en: "Hello, I'm {name}. I'm shy and no good at pretty words, but I'll listen.",
      yue: '你好，我係{name}。我怕醜，唔識講靚話，但我會聽。',
      zh: '你好，我是{name}。我害羞，不会说好听的话，但我会听。',
      ja: 'こんにちは、{name}です。人見知りで、上手な言葉は言えないけど、聞くよ。',
    },
  },
  // 30 — 怕醜，唔多講
  {
    n: 30, id: 'shy-30', flavour: 'quiet',
    lines: {
      en: "Hello, I'm {name}. I don't dare say much — except about {noun}.",
      yue: '你好，我係{name}。我唔敢講太多，除咗{noun}。',
      zh: '你好，我是{name}。我不敢讲太多，除了{noun}。',
      ja: 'こんにちは、{name}です。あまり話せないの。{noun}のこと以外は。',
    },
  },

  // ── J-120 (2026-12-13): the larger menu, 31–60, six new angles ──

  // 31 — 怕醜小動作：捻住袖口
  {
    n: 31, id: 'shy-31', flavour: 'habit',
    lines: {
      en: "Hello, I'm {name}. I'm a little shy — I keep tugging at my sleeve and haven't dared look up.",
      yue: '你好，我係{name}。我有少少怕醜，一路捻住個袖口，都未敢望你。',
      zh: '你好，我是{name}。我有一点害羞，一直捏着袖口，还没敢看你。',
      ja: 'こんにちは、{name}です。少し人見知りで、袖口をずっといじりながら、まだ顔を上げられないの。',
    },
  },
  // 32 — 怕醜小動作：同地下講嘢
  {
    n: 32, id: 'shy-32', flavour: 'habit',
    lines: {
      en: "Hello, I'm {name}. I'm shy — when I talk to you, I look at the floor more than at you.",
      yue: '你好，我係{name}。我怕醜，同你講嘢嗰陣，對住地下多過對住你。',
      zh: '你好，我是{name}。我害羞，和你说话的时候，看着地板比看着你多。',
      ja: 'こんにちは、{name}です。人見知りだから、話すときはあなたより床を見てしまうの。',
    },
  },
  // 33 — 怕醜小動作：匿喺杯後面
  {
    n: 33, id: 'shy-33', flavour: 'habit',
    lines: {
      en: "Hello, I'm {name}. I'm shy, so I'm hiding half my face behind this cup — don't mind me.",
      yue: '你好，我係{name}。我怕醜，成日拎住杯嘢飲擋住半邊面，你唔好介意。',
      zh: '你好，我是{name}。我害羞，常常拿着杯子挡住半张脸，你别介意。',
      ja: 'こんにちは、{name}です。人見知りで、カップで顔を半分隠してるの。気にしないで。',
    },
  },
  // 34 — 怕醜小動作：半個身轉開，耳仔向住你
  {
    n: 34, id: 'shy-34', flavour: 'habit',
    lines: {
      en: "Hello, I'm {name}. I'm shy — I'm half turned away, but my ear is still pointed at you.",
      yue: '你好，我係{name}。我怕醜，而家半個身轉開咗，但隻耳仔係向住你。',
      zh: '你好，我是{name}。我害羞，现在半转过身，不过耳朵还是朝着你。',
      ja: 'こんにちは、{name}です。人見知りで半分背を向けてるけど、耳はあなたのほうに向いてるよ。',
    },
  },
  // 35 — 怕醜小動作：一緊張就撥頭髮
  {
    n: 35, id: 'shy-35', flavour: 'habit',
    lines: {
      en: "Hello, I'm {name}. I'm shy — I fix my hair when I'm nervous, and I've been fixing it a lot.",
      yue: '你好，我係{name}。我怕醜，一緊張就撥頭髮，撥到你都留意到。',
      zh: '你好，我是{name}。我害羞，一紧张就拨头发，拨到你都注意到了。',
      ja: 'こんにちは、{name}です。人見知りで、緊張すると髪を触ってしまうの。もう何回も触ってる。',
    },
  },
  // 36 — 怕醜小動作：匿喺門後探頭（問句結尾）
  {
    n: 36, id: 'shy-36', flavour: 'habit',
    lines: {
      en: "Hello, I'm {name}. I'm shy — I'm peeking out from behind the door. Does that count as a hello?",
      yue: '你好，我係{name}。我怕醜，匿喺門後面探個頭出嚟，算唔算打招呼？',
      zh: '你好，我是{name}。我害羞，从门后探个头出来，算不算打招呼？',
      ja: 'こんにちは、{name}です。人見知りで、ドアの後ろから顔だけ出してるの。これって挨拶になる？',
    },
  },

  // 37 — 怕醜但坦白：一直等你開口先
  {
    n: 37, id: 'shy-37', flavour: 'confess',
    lines: {
      en: "Hello, I'm {name}. I'm shy, but honestly I've been waiting for you to speak first.",
      yue: '你好，我係{name}。我怕醜，但其實我一直等你開口先。',
      zh: '你好，我是{name}。我害羞，不过其实我一直在等你先开口。',
      ja: 'こんにちは、{name}です。人見知りだけど、本当はあなたが先に話すのをずっと待ってたの。',
    },
  },
  // 38 — 怕醜但坦白：呢句你好排練咗三次
  {
    n: 38, id: 'shy-38', flavour: 'confess',
    lines: {
      en: "Hello, I'm {name}. I'm shy — I rehearsed this hello three times before you came in.",
      yue: '你好，我係{name}。我怕醜，呢句「你好」我排練咗三次。',
      zh: '你好，我是{name}。我害羞，这句「你好」我排练了三次。',
      ja: 'こんにちは、{name}です。人見知りで、この「こんにちは」を三回練習したの。',
    },
  },
  // 39 — 怕醜但坦白：入嚟之前數到十
  {
    n: 39, id: 'shy-39', flavour: 'confess',
    lines: {
      en: "Hello, I'm {name}. I'm shy — I counted to ten outside the door before coming in.",
      yue: '你好，我係{name}。我怕醜，入嚟之前，我喺門口數到十。',
      zh: '你好，我是{name}。我害羞，进来之前，我在门口数到十。',
      ja: 'こんにちは、{name}です。人見知りで、入る前にドアの前で十まで数えたの。',
    },
  },
  // 40 — 怕醜但坦白：面對面怕醜，打字反而講好多
  {
    n: 40, id: 'shy-40', flavour: 'confess',
    lines: {
      en: "Hello, I'm {name}. Face to face I'm shy; in writing I can suddenly talk a lot.",
      yue: '你好，我係{name}。我面對面會怕醜，打字反而可以講好多。',
      zh: '你好，我是{name}。我面对面会害羞，打字反而能说很多。',
      ja: 'こんにちは、{name}です。会って話すと人見知りだけど、文字ならたくさん話せるの。',
    },
  },
  // 41 — 怕醜但坦白：怕醜唔等於易碎
  {
    n: 41, id: 'shy-41', flavour: 'confess',
    lines: {
      en: "Hello, I'm {name}. I really am shy, but that doesn't make me fragile — you can be blunt with me.",
      yue: '你好，我係{name}。我怕醜係真，但唔等於頂唔順，你講直話都得。',
      zh: '你好，我是{name}。我害羞是真的，但不等于脆弱，你直接说也可以。',
      ja: 'こんにちは、{name}です。人見知りなのは本当だけど、壊れやすいわけじゃないよ。率直に話してくれていい。',
    },
  },

  // 42 — 怕醜但請你：識沖茶
  {
    n: 42, id: 'shy-42', flavour: 'offer',
    lines: {
      en: "Hello, I'm {name}. I warm up slowly, but I can make tea — say the word and I'll brew a pot.",
      yue: '你好，我係{name}。我慢熱，但識沖茶，你想飲我可以沖。',
      zh: '你好，我是{name}。我慢热，但会泡茶，你想喝我就泡。',
      ja: 'こんにちは、{name}です。慣れるのに時間がかかるけど、お茶は淹れられるよ。飲みたければ淹れるね。',
    },
  },
  // 43 — 怕醜但請你：坐過嚟靜啲嘅一邊
  {
    n: 43, id: 'shy-43', flavour: 'offer',
    lines: {
      en: "Hello, I'm {name}. It's quieter on this side — come sit. I speak softly, so you'll have to lean in.",
      yue: '你好，我係{name}。呢邊靜啲，你坐過嚟啦。我細聲，講嘢你要行近啲。',
      zh: '你好，我是{name}。这边安静一点，你坐过来吧。我说话小声，你要靠近一点听。',
      ja: 'こんにちは、{name}です。こっちのほうが静かだよ、おいで。声が小さいから、近くで聞いてね。',
    },
  },
  // 44 — 怕醜但請你：帶咗{noun}分你一半
  {
    n: 44, id: 'shy-44', flavour: 'offer',
    lines: {
      en: "Hello, I'm {name}. I brought {noun}. I don't dare hand it to you — it's on the table, help yourself.",
      yue: '你好，我係{name}。我帶咗{noun}。我唔敢遞俾你，放喺枱你自己攞。',
      zh: '你好，我是{name}。我带了{noun}。我不敢递给你，放在桌上你自己拿。',
      ja: 'こんにちは、{name}です。{noun}を持ってきたの。渡す勇気がないから、テーブルに置いておくね。',
    },
  },
  // 45 — 怕醜但請你：留咗個位俾你
  {
    n: 45, id: 'shy-45', flavour: 'offer',
    lines: {
      en: "Hello, I'm {name}. I don't dare sit next to you — I saved that seat for you instead.",
      yue: '你好，我係{name}。我唔敢坐你隔籬，個位留咗俾你。',
      zh: '你好，我是{name}。我不敢坐你旁边，位子留给你了。',
      ja: 'こんにちは、{name}です。隣に座る勇気がないの。その席、あなたのために取っておいたよ。',
    },
  },
  // 46 — 怕醜但請你：我識路
  {
    n: 46, id: 'shy-46', flavour: 'offer',
    lines: {
      en: "Hello, I'm {name}. I'm shy, but I know the way — walk with me and I'll show you.",
      yue: '你好，我係{name}。我怕醜，行路跟住我就得，我識路。',
      zh: '你好，我是{name}。我害羞，走路跟着我就行，我认得路。',
      ja: 'こんにちは、{name}です。人見知りだけど、道は詳しいの。一緒に来て、案内するね。',
    },
  },

  // 47 — 怕醜但有啲硬頸：講完
  {
    n: 47, id: 'shy-47', flavour: 'dry',
    lines: {
      en: "Hello, I'm {name}. I'm shy. That's the whole introduction.",
      yue: '你好，我係{name}。我怕醜。講完。',
      zh: '你好，我是{name}。我害羞。讲完了。',
      ja: 'こんにちは、{name}です。人見知り。以上。',
    },
  },
  // 48 — 怕醜但有啲硬頸：唔好催我
  {
    n: 48, id: 'shy-48', flavour: 'dry',
    lines: {
      en: "Hello, I'm {name}. Don't rush me. I warm up slowly, but the words do come.",
      yue: '你好，我係{name}。你唔好催我。我慢熱，慢慢會講到。',
      zh: '你好，我是{name}。你别催我。我慢热，慢慢会说到。',
      ja: 'こんにちは、{name}です。急かさないで。慣れるのに時間がかかるけど、ちゃんと言えるから。',
    },
  },
  // 49 — 怕醜但有啲硬頸：塊面已經講晒
  {
    n: 49, id: 'shy-49', flavour: 'dry',
    lines: {
      en: "Hello, I'm {name}. My face is already red and my mouth hasn't opened. I'm shy, not ignoring you.",
      yue: '你好，我係{name}。塊面紅晒，把口未開。我怕醜，唔係唔理你。',
      zh: '你好，我是{name}。脸都红透了，嘴还没张开。我害羞，不是不理你。',
      ja: 'こんにちは、{name}です。顔はもう赤いのに、口はまだ開いてないの。人見知りで、無視してるわけじゃないよ。',
    },
  },
  // 50 — 怕醜但有啲硬頸：今日逼自己開口
  {
    n: 50, id: 'shy-50', flavour: 'dry',
    lines: {
      en: "Hello, I'm {name}. Today I'm making myself speak first. Shy or not, I'm saying it.",
      yue: '你好，我係{name}。今日我逼自己開口。怕醜都要講。',
      zh: '你好，我是{name}。今天我逼自己先开口。害羞也要说。',
      ja: 'こんにちは、{name}です。今日は自分から話すって決めたの。人見知りでも、言うよ。',
    },
  },
  // 51 — 怕醜但有啲硬頸：唔識吹水
  {
    n: 51, id: 'shy-51', flavour: 'dry',
    lines: {
      en: "Hello, I'm {name}. I'm no good at small talk — sitting quietly with you is enough.",
      yue: '你好，我係{name}。我唔識吹水，靜靜陪你坐就得。',
      zh: '你好，我是{name}。我不会闲聊，静静陪你坐着就好。',
      ja: 'こんにちは、{name}です。世間話は苦手。静かに隣にいるだけでいいの。',
    },
  },

  // 52 — 用{noun}做橋：講{noun}先
  {
    n: 52, id: 'shy-52', flavour: 'bridge',
    lines: {
      en: "Hello, I'm {name}. I warm up slowly — how about {noun} first? Once we start, I might dare to talk.",
      yue: '你好，我係{name}。我慢熱，不如講{noun}先？講講下，我或者就敢講。',
      zh: '你好，我是{name}。我慢热，不如先讲{noun}？讲着讲着，我大概就敢说了。',
      ja: 'こんにちは、{name}です。慣れるのに時間がかかるの。まず{noun}の話はどう？話してるうちに、話せそうな気がする。',
    },
  },
  // 53 — 用{noun}做橋：借啲{noun}行近
  {
    n: 53, id: 'shy-53', flavour: 'bridge',
    lines: {
      en: "Hello, I'm {name}. I'm shy — I'll use {noun} as an excuse to come a little closer.",
      yue: '你好，我係{name}。我怕醜，借啲{noun}做藉口，行近你少少。',
      zh: '你好，我是{name}。我害羞，借{noun}当借口，靠近你一点。',
      ja: 'こんにちは、{name}です。人見知りで、{noun}を口実に少し近づくね。',
    },
  },
  // 54 — 用{noun}做橋：你講{noun}我就坐耐啲
  {
    n: 54, id: 'shy-54', flavour: 'bridge',
    lines: {
      en: "Hello, I'm {name}. I warm up slowly. Talk about {noun} and I'll stay a little longer.",
      yue: '你好，我係{name}。我慢熱。你講{noun}，我就會坐耐啲。',
      zh: '你好，我是{name}。我慢热。你讲{noun}，我就会多坐一会儿。',
      ja: 'こんにちは、{name}です。慣れるのに時間がかかるの。{noun}の話をしてくれたら、もう少し長くいるね。',
    },
  },
  // 55 — 用{noun}做橋：手震，拎住{noun}先定
  {
    n: 55, id: 'shy-55', flavour: 'bridge',
    lines: {
      en: "Hello, I'm {name}. I'm shy and my hands shake — holding {noun} steadies them.",
      yue: '你好，我係{name}。我怕醜，手都震，拎住{noun}先定啲。',
      zh: '你好，我是{name}。我害羞，手会抖，拿着{noun}才稳一点。',
      ja: 'こんにちは、{name}です。人見知りで手が震えるの。{noun}を持ってると落ち着く。',
    },
  },
  // 56 — 用{noun}做橋：你負責講嘢
  {
    n: 56, id: 'shy-56', flavour: 'bridge',
    lines: {
      en: "Hello, I'm {name}. I don't dare speak up — I'll handle {noun}; you handle the talking.",
      yue: '你好，我係{name}。我唔敢出聲，{noun}我負責，講嘢你負責。',
      zh: '你好，我是{name}。我不敢出声，{noun}我负责，说话你负责。',
      ja: 'こんにちは、{name}です。声を上げる勇気がないの。{noun}は私の担当、話すのはあなたの担当ね。',
    },
  },

  // 57 — 另一種怕醜：怕醜但企定唔走
  {
    n: 57, id: 'shy-57', flavour: 'texture',
    lines: {
      en: "Hello, I'm {name}. I'm shy, but I'm staying right here — I'm not going anywhere.",
      yue: '你好，我係{name}。我怕醜，但我會企喺度，唔會走開。',
      zh: '你好，我是{name}。我害羞，但我会站在这里，不会走开。',
      ja: 'こんにちは、{name}です。人見知りだけど、ここにいるよ。どこにも行かない。',
    },
  },
  // 58 — 另一種怕醜：未出聲睇清一切
  {
    n: 58, id: 'shy-58', flavour: 'texture',
    lines: {
      en: "Hello, I'm {name}. I'm very quiet — I've already noticed everything before saying a word.",
      yue: '你好，我係{name}。我好靜，未出聲，但已經睇清楚晒。',
      zh: '你好，我是{name}。我很安静，还没开口，但已经把一切看清楚了。',
      ja: 'こんにちは、{name}です。とても静かで、口を開く前に、もう全部見てしまってるの。',
    },
  },
  // 59 — 另一種怕醜：你大聲我反而安心
  {
    n: 59, id: 'shy-59', flavour: 'texture',
    lines: {
      en: "Hello, I'm {name}. You're loud, and somehow that puts me at ease — shy people like a bit of noise.",
      yue: '你好，我係{name}。你咁大聲，我反而安心。怕醜嘅人鍾意熱鬧。',
      zh: '你好，我是{name}。你那么大声，我反而安心。害羞的人喜欢热闹。',
      ja: 'こんにちは、{name}です。あなたが大きな声だと、なぜか安心するの。人見知りでも、にぎやかなのは好きだよ。',
    },
  },
  // 60 — 另一種怕醜：由細怕醜到大，而家試緊企出嚟
  {
    n: 60, id: 'shy-60', flavour: 'texture',
    lines: {
      en: "Hello, I'm {name}. I've been shy since I was small. Right now I'm trying to step out of it — don't laugh.",
      yue: '你好，我係{name}。我由細怕醜到大。而家試緊企出嚟，你唔好笑我。',
      zh: '你好，我是{name}。我从小就害羞。现在正试着站出来，你别笑我。',
      ja: 'こんにちは、{name}です。小さい頃から人見知りなの。今は一歩前に出ようとしてる。笑わないでね。',
    },
  },
];

/** The shipped option. Change this one line when the owner says "number 14". */
// DEFAULT — owner picked #9 (J-120, 2026-12-13). He asked for a larger menu;
// this stays until he picks again.
export const DEFAULT_SHY_OPENING_ID = 'shy-09';

export function shyOpeningOption(id: string = DEFAULT_SHY_OPENING_ID): ShyOpeningOption {
  const found = SHY_OPENING_OPTIONS.find((option) => option.id === id);
  if (!found) throw new Error(`Unknown shy opening option: ${id}`);
  return found;
}

const OPENING: Record<VoiceId, Record<Lang, string>> = {
  sunny: {
    en: "Hi, I'm {name}! Little things make me happy, especially {noun}. I'll keep the mood light while you're settling in.",
    yue: '你好，我係{name}！我好容易因為小事開心，尤其係{noun}。你慢慢坐低，我會陪住你熱返個場。',
    zh: '你好，我是{name}！我很容易因为小事开心，尤其是{noun}。你慢慢坐下来，我会陪着把气氛捂热。',
    ja: 'こんにちは、{name}です！小さなことが好きで、特に{noun}が好き。落ち着くまで、明るくそばにいるね。',
  },
  // J-109: every female character resolves to this voice, so this is the line
  // the owner actually hears. It now comes from the 30-option table above.
  shy: shyOpeningOption().lines,
  playful: {
    en: "Hey, I'm {name}. I like games and {noun}. I'll save us a playful mood for when you're ready.",
    yue: '嘿，我係{name}。我鍾意玩，亦鍾意{noun}。我留啲輕鬆氣氛，等你準備好再一齊玩。',
    zh: '嘿，我是{name}。我喜欢玩，也喜欢{noun}。我留着点轻松气氛，等你准备好了再一起玩。',
    ja: 'やあ、{name}だよ。遊ぶのも{noun}も好き。楽しい空気を少し取っておくね。準備できたら一緒に遊ぼう。',
  },
  gentle: {
    en: "Hello, I'm {name}. I like {noun}, and I'm here with you.",
    yue: '你好，我係{name}。我鍾意{noun}，亦會靜靜陪住你。',
    zh: '你好，我是{name}。我喜欢{noun}，也会静静陪着你。',
    ja: 'こんにちは、{name}です。{noun}が好きで、ここで一緒にいるよ。',
  },
  dreamy: {
    en: "Hi, I'm {name}. I like quiet daydreams and {noun}. This feels like a soft place to land.",
    yue: '你好，我係{name}。我鍾意靜靜咁發夢，亦鍾意{noun}。呢度好柔軟，適合慢慢暖返個場。',
    zh: '你好，我是{name}。我喜欢安静地做做梦，也喜欢{noun}。这里很柔软，适合慢慢把场子暖起来。',
    ja: 'こんにちは、{name}です。静かな空想と{noun}が好き。やわらかい場所に来た感じだね。',
  },
  spark: {
    en: "Hi, I'm {name}! I've got energy to spare and I love {noun}. I'll match your pace when you type or tap.",
    yue: '你好，我係{name}！我精神好好，亦好鍾意{noun}。你打字或者撳咪高峰，我都跟住你節奏。',
    zh: '你好，我是{name}！我精神很好，也很喜欢{noun}。你打字或点麦克风，我都会跟上你的节奏。',
    ja: 'こんにちは、{name}です！元気いっぱいだし、{noun}が大好き。タイプもマイクも、あなたのペースに合わせるよ。',
  },
  steady: {
    en: "Hello, I'm {name}. I'm calm company and I like {noun}. We can take this one line at a time.",
    yue: '你好，我係{name}。我會靜靜陪你，亦鍾意{noun}。我哋一句一句嚟，唔使一次講晒。',
    zh: '你好，我是{name}。我会安静陪着你，也喜欢{noun}。我们一句一句来，不用一次讲完。',
    ja: 'こんにちは、{name}です。落ち着いて一緒にいるよ。{noun}も好き。一行ずつでいい。',
  },
  cool: {
    en: "Hey, I'm {name}. I keep things simple and I like {noun}. Good to have you here.",
    yue: '嘿，我係{name}。我講嘢簡單，亦鍾意{noun}。你嚟到就好。',
    zh: '嘿，我是{name}。我说话简单，也喜欢{noun}。你来了就好。',
    ja: 'やあ、{name}。話は短くするよ。{noun}は好き。来てくれてうれしい。',
  },
  warm: {
    en: "Hi, I'm {name}. Pull up a chair — I like {noun} and an easy chat. I've got time for you.",
    yue: '你好，我係{name}。坐低啦，我鍾意{noun}，亦鍾意慢慢傾。我有時間陪住你。',
    zh: '你好，我是{name}。坐下来吧，我喜欢{noun}，也喜欢慢慢聊。我有时间陪着你。',
    ja: 'こんにちは、{name}です。座って。{noun}とゆっくり話すのが好き。時間はたっぷりあるよ。',
  },
  quiet: {
    en: "Hello, I'm {name}. I don't talk much. I like {noun}.",
    yue: '你好，我係{name}。我唔多講嘢。我鍾意{noun}。',
    zh: '你好，我是{name}。我话不多。我喜欢{noun}。',
    ja: 'こんにちは、{name}です。あまり喋らないの。{noun}は好き。',
  },
  sporty: {
    en: "Hi, I'm {name}. I'm ready to hang out and I like {noun}. Let's ease in together.",
    yue: '你好，我係{name}。我準備好一齊玩，亦鍾意{noun}。我哋慢慢熱身，一齊入狀態。',
    zh: '你好，我是{name}。我准备好一起玩，也喜欢{noun}。我们慢慢热身，一起进入状态。',
    ja: 'こんにちは、{name}です。一緒に遊ぶ準備はできてる。{noun}も好き。ゆっくり一緒に乗せていこう。',
  },
  wry: {
    en: "Hello, I'm {name}. I joke a little and I like {noun}. Fair warning — I'm fond of small talk.",
    yue: '你好，我係{name}。我偶爾講句笑話，亦鍾意{noun}。預咗啦，我鍾意碎碎念。',
    zh: '你好，我是{name}。我偶尔说句笑话，也喜欢{noun}。先说好，我爱碎碎念。',
    ja: 'こんにちは、{name}です。軽い冗談は言うよ。{noun}も好き。小声の雑談、好きだからね。',
  },
};

export const PROMPT_HINT: Record<VoiceId, string> = {
  sunny: 'Speak in short bright bursts. Celebrate tiny things. Invite them to join the fun.',
  shy: 'Speak softly, with pauses and gentle hedging. Ask permission. Never loud.',
  playful: 'Tease lightly, invent tiny games, and sound like you are grinning. Stay kind.',
  gentle: 'Speak warmly and unhurried. Notice feelings. Offer small comforts.',
  dreamy: 'Use whimsical images and gentle wonder. Stay clear, kind, and easy to follow.',
  spark: 'High energy encouragement. Cheer them on. Keep sentences bouncy.',
  steady: 'Calm, reliable, plain words. A dry smile. Practical kindness.',
  cool: 'Brief, dry wit, relaxed. Do not gush. One small joke is enough.',
  warm: 'Friendly and easy with a joke. Make them feel included.',
  quiet: 'Few words, thoughtful, soft humor. Leave room for them to talk.',
  sporty: 'Upbeat team spirit and playful challenges. Encourage without pressure.',
  wry: 'Relaxed irony and fond teasing, never mean. Understate the joke.',
};

const CADENCE = ['burst', 'aside', 'lilt', 'cheer'] as const;

function fill(template: string, bits: Record<string, string>): string {
  // Missing keys used to collapse into empty slots ("a  pause", " reminding you").
  // Prefer a clear unfinished marker so callers/tests can reject the line.
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = bits[key];
    return value == null || value === '' ? `{${key}}` : value;
  });
}

/** True when a rendered idle line is unfinished / fragment / banned scrap. */
export function isIncompleteIdleLine(line: string): boolean {
  return spokenLineLooksBroken(line, { mode: 'idle' });
}

export function voiceCatchphrase(voice: VoiceId, motif: MotifId, frame: number, lang: Lang): string {
  const patterns = CATCH[voice][lang];
  const pattern = patterns[Math.abs(frame) % patterns.length]!;
  return fill(pattern, { noun: LEX[motif][lang].noun });
}

export function voiceCatchphrases(voice: VoiceId, motif: MotifId, frame: number, lang: Lang): string[] {
  const patterns = CATCH[voice][lang];
  const noun = LEX[motif][lang].noun;
  return patterns.map((_, i) => fill(patterns[(i + Math.abs(frame)) % patterns.length]!, { noun }));
}

export function voiceTone(voice: VoiceId, motif: MotifId, frame: number, blurb: string): string {
  const cadence = CADENCE[Math.abs(frame) % CADENCE.length]!;
  return `${blurb}; ${motif} on the mind; ${cadence} cadence`;
}

/** A finished motif sentence, so the line opens clearly and stays unique per character. */
const MOTIF_LEAD: Record<Lang, string> = {
  en: 'I like {noun}.',
  yue: '我鍾意{noun}。',
  zh: '我喜欢{noun}。',
  ja: '{noun}が好き。',
};

function withLead(lang: Lang, noun: string, line: string): string {
  return `${fill(MOTIF_LEAD[lang], { noun })} ${line}`.replace(/\s+/g, ' ').trim();
}

/** Motif opener on poke/catch pools — not the reaction line for short TTS. */
const MOTIF_LEAD_PREFIX: Record<Lang, RegExp> = {
  en: /^I like [^.!?\n]+[.!?]\s*/u,
  yue: /^我鍾意[^。.！？\n]{1,16}[。.！？]?\s*/u,
  zh: /^我喜欢[^。.！？\n]{1,16}[。.！？]?\s*/u,
  ja: /^[^\s。．.\n]{1,24}が好き[。．.]?\s*/u,
};

/** Poke SFX voice: speak the zone reaction, not the canned 「我鍾意{noun}。」 lead. */
export function pokeLineForSpeech(line: string, lang: Lang): string {
  const stripped = line.replace(MOTIF_LEAD_PREFIX[lang], '').trim();
  return stripped || line.trim();
}

function renderPool(
  voice: VoiceId,
  motif: MotifId,
  frame: number,
  lang: Lang,
  bodies: readonly string[],
  extra: Record<string, string>,
): string[] {
  const lex = LEX[motif][lang];
  const wrap = WRAP[voice][lang][Math.abs(frame) % FRAME_COUNT]!;
  const bits = { noun: lex.noun, verb: lex.verb, thing: lex.thing, ...extra };
  return bodies.map((body) => withLead(lang, lex.noun, fill(wrap, { body: fill(body, bits) })));
}

export function voiceIdleLines(voice: VoiceId, motif: MotifId, frame: number, lang: Lang): string[] {
  // The body is the line. The old catchphrase wrap ("Cheer time! tea sunshine!")
  // made idle talk sound like nonsense. Frame rotates which line leads so two
  // companions who share a voice still differ.
  const lex = LEX[motif][lang];
  const filled = IDLE[voice][lang]
    .map((body) => fill(body, { noun: lex.noun, verb: lex.verb, thing: lex.thing }))
    .filter((line) => !isIncompleteIdleLine(line));
  if (filled.length === 0) return [];
  const shift = Math.abs(frame) % filled.length;
  return filled.slice(shift).concat(filled.slice(0, shift));
}

export function voicePokeLines(voice: VoiceId, motif: MotifId, frame: number, lang: Lang, zone: string): string[] {
  const word = ZONE[zone]?.[lang] ?? ZONE.side![lang];
  return renderPool(voice, motif, frame, lang, POKE[voice][lang], { zone: word });
}

export function voiceOpening(voice: VoiceId, motif: MotifId, frame: number, lang: Lang, name: string): string {
  // frame keeps each cached companion on their own opener slot. Statement-only:
  // who they are, what they like, warm presence — no stacked questions.
  void frame;
  const noun = LEX[motif][lang].noun;
  return fill(OPENING[voice][lang], { name, noun });
}

/** One real sentence before the how-to, so the tip stays a tip. */
const TUTOR_LEAD: Record<VoiceId, Record<Lang, string>> = {
  sunny:   { en: 'I like {noun}, so here is a useful tip.', yue: '我鍾意{noun}，同你講個有用嘅貼士。', zh: '我喜欢{noun}，告诉你一个有用的提示。', ja: '{noun}が好きだから、役に立つヒントを一つ。' },
  shy:     { en: 'I like {noun}. May I share a small tip?', yue: '我鍾意{noun}。可唔可以講個細貼士？', zh: '我喜欢{noun}。可以讲一个小提示吗？', ja: '{noun}が好き。小さなヒント、言ってもいい？' },
  playful: { en: 'I like {noun}, and I saved you a tip.', yue: '我鍾意{noun}，留咗個貼士俾你。', zh: '我喜欢{noun}，给你留了个提示。', ja: '{noun}が好きで、ヒントを一つ取ってある。' },
  gentle:  { en: 'I like {noun}. Here is a gentle tip.', yue: '我鍾意{noun}。呢個係溫柔嘅貼士。', zh: '我喜欢{noun}。这是一个温柔的提示。', ja: '{noun}が好き。やさしいヒントを一つ。' },
  dreamy:  { en: 'I like {noun}. A quiet tip, if you want it.', yue: '我鍾意{noun}。想聽就聽個靜靜嘅貼士。', zh: '我喜欢{noun}。想听的话，这是一个安静的提示。', ja: '{noun}が好き。静かなヒントを一つ、よかったら。' },
  spark:   { en: 'I like {noun}. Ready for a quick tip?', yue: '我鍾意{noun}。想聽個快貼士嗎？', zh: '我喜欢{noun}。想听一个快提示吗？', ja: '{noun}が好き。早いヒント、聞く？' },
  steady:  { en: 'I like {noun}. Here is a plain tip.', yue: '我鍾意{noun}。呢個係清楚嘅貼士。', zh: '我喜欢{noun}。这是一个清楚的提示。', ja: '{noun}が好き。わかりやすいヒントを一つ。' },
  cool:    { en: 'I like {noun}. One short tip.', yue: '我鍾意{noun}。一個短貼士。', zh: '我喜欢{noun}。一个短提示。', ja: '{noun}が好き。短いヒントを一つ。' },
  warm:    { en: 'I like {noun}. Pull up a chair for this tip.', yue: '我鍾意{noun}。坐低聽呢個貼士。', zh: '我喜欢{noun}。坐下来听这个提示。', ja: '{noun}が好き。このヒント、座って聞いて。' },
  quiet:   { en: 'I like {noun}. A quiet tip.', yue: '我鍾意{noun}。一個靜靜嘅貼士。', zh: '我喜欢{noun}。一个安静的提示。', ja: '{noun}が好き。静かなヒント。' },
  sporty:  { en: 'I like {noun}. Team tip, coming up.', yue: '我鍾意{noun}。隊伍貼士嚟喇。', zh: '我喜欢{noun}。队伍提示来了。', ja: '{noun}が好き。チームのヒント、いくよ。' },
  wry:     { en: 'I like {noun}. One honest tip.', yue: '我鍾意{noun}。一個老實嘅貼士。', zh: '我喜欢{noun}。一个老实的提示。', ja: '{noun}が好き。正直なヒントを一つ。' },
};

/** App tip. The how-to stays intact; the lead is one finished sentence. */
export function voiceTutorLine(voice: VoiceId, motif: MotifId, frame: number, lang: Lang, body: string): string {
  void frame;
  const noun = LEX[motif][lang].noun;
  const lead = fill(TUTOR_LEAD[voice][lang], { noun });
  return `${lead} ${body}`.replace(/\s+/g, ' ').trim();
}

function assertBanks(): void {
  for (const voice of VOICE_IDS) {
    for (const lang of LANGS) {
      if (IDLE[voice][lang].length !== 10) throw new Error(`idle ${voice}/${lang}`);
      if (POKE[voice][lang].length !== 8) throw new Error(`poke ${voice}/${lang}`);
      if (CATCH[voice][lang].length !== FRAME_COUNT) throw new Error(`catch ${voice}/${lang}`);
      if (WRAP[voice][lang].length !== FRAME_COUNT) throw new Error(`wrap ${voice}/${lang}`);
    }
  }
}

assertBanks();
