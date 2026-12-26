// r2026-10-04.42: "together" activities — sing a duet with her, share a meal.
// These are triggers + spoken lines only; the heavy lifting (singing, body
// language, toasts riding on the reply) is wired in ChatPanel. Every line
// ends with a question or invitation so the moment never dies mid-air.

export type ActLang = 'yue' | 'zh' | 'ja' | 'en';

/** "sing WITH me" — must NOT fire on plain "sing a song for me" requests */
export const DUET_TRIGGER = /(一齊唱歌|一齐唱歌|一齊唱|一齐唱|一起唱|一起唱歌|陪我唱|同我唱|合唱|sing with me|sing along|duet|一緒に歌|デュエット)/i;

/** the user wants out of whatever together-mode is running */
export const QUIT_RE = /(唔玩|不玩|唔唱|不唱|停止|退出|stop|quit|やめ)/i;

/** "eat WITH me" — dinner together, not "I'm hungry, talk about food" */
export const MEAL_TOGETHER_TRIGGER = /(一齊食|一齐食|陪我食|陪我吃|同我食|食飯喇|开饭|開餐|eat with me|have dinner with me|dinner together|一緒に食|ごはん一緒)/i;

// J-223: every duet chip press gets a fresh invitation line too (10 per lang,
// looping). Index 0 stays the original line so older tests and first taps match.
const DUET_INVITE: Record<ActLang, string[]> = {
  yue: [
    '合唱時間！你唱一句，我幫你和音——你開聲先？',
    '好呀，一齊唱和音！你想由慢歌定輕快歌開始？',
    '我幫你托住低音，你唱主音——預備好未？',
    '輪到你開頭四個字，我跟住接落去，得唔得？',
    '我哋一人一句，好似講嘢咁自然，你試吓先？',
    '你揀一句最鍾意嘅歌詞，我即刻幫你配和音好唔好？',
    '我數三聲，一齊入歌——三、二、一，你唱先？',
    '呢首我哋慢慢唱，你大聲啲，我喺後面輕輕托住你？',
    '想試副歌定先試一句？你揀，我跟住你？',
    '好，合唱開始！你唱一句，我應一句，好玩嗎？',
  ],
  zh: [
    '合唱時間！你唱一段，我來和聲——你起個頭吧？',
    '好呀，一起唱和聲！你想從慢歌還是輕快的歌開始？',
    '我幫你托住低音，你唱主音——準備好了嗎？',
    '輪到你開頭四個字，我接著唱下去，好嗎？',
    '我們一人一句，像聊天一樣自然，你先試試？',
    '你挑一句最喜歡的歌詞，我馬上幫你配和聲好嗎？',
    '我數三聲，一起開口——三、二、一，你先唱？',
    '這首我們慢慢唱，你大聲一點，我在後面輕輕托著你？',
    '想試副歌還是先試一句？你選，我跟著你？',
    '好，合唱開始！你唱一句，我應一句，好玩嗎？',
  ],
  ja: [
    'デュエットしよう。君が歌って、僕がハモるよ——最初のひとつ、どうぞ？',
    '一緒にハモろう！ゆっくりした歌と明るい歌、どっちから始める？',
    '低い音は僕が支えるから、君はメロディを歌って。準備はいい？',
    '最初の四文字を君から、僕が続きを歌うね。やってみる？',
    'ひとり一句ずつ、おしゃべりみたいに自然に。君からお願い？',
    '好きな歌詞をひとつ選んで、僕がすぐハモリを付けるね？',
    '三つ数えて一緒に入るよ——さん、に、いち、君から？',
    'この曲はゆっくり歌おう。君は少し大きめに、僕が後ろでそっと支えるね？',
    'サビを試したい？それとも最初の一句から？君が選んでいいよ？',
    'よし、デュエット開始！君が一句、僕が返す。楽しい？',
  ],
  en: [
    "Duet time. You take the melody, I'll harmonize — you start us off?",
    'Let us harmonize! Want to begin with a slow one or a bright one?',
    'I will hold the low harmony while you sing the melody — ready?',
    'You sing the first four words and I will pick up from there, okay?',
    'One line each, easy as chatting. Want to go first?',
    'Pick a lyric you love and I will weave a harmony around it, yes?',
    'I will count us in — three, two, one, you lead?',
    'Let us take this one slowly. Sing out a little; I will support you softly from behind?',
    'Chorus first, or just one line to warm up? You choose — I will follow?',
    'And we are off! You sing a line, I answer it. Fun, right?',
  ],
};

const DUET_GOODBYE: Record<ActLang, string> = {
  yue: '好開心呀今日！下次再一齊唱過？',
  zh: '今天唱得好開心！下次再一起唱？',
  ja: '今日は楽しかった！また一緒に歌おう？',
  en: 'That was so fun! Same time next duet?',
};

const MEAL_TOASTS: Record<ActLang, string[]> = {
  yue: ['乾杯！', '好味吖！', '慢慢食，唔使急。', '呢餐我請～'],
  zh: ['乾杯！', '好好吃呀！', '慢慢吃，不急。', '這頓我請～'],
  ja: ['乾杯！', 'おいしいね！', 'ゆっくり食べよう。', '今日は僕のおごり〜'],
  en: ["Cheers!", 'So good, right?', 'Slow down, no rush.', "This one's on me~"],
};

export function duetInviteLine(lang: ActLang, n = 0): string {
  const bank = DUET_INVITE[lang] ?? DUET_INVITE.en;
  return bank[Math.abs(Math.trunc(n)) % bank.length] ?? bank[0] ?? '';
}

export function duetGoodbyeLine(lang: ActLang): string {
  return DUET_GOODBYE[lang] ?? DUET_GOODBYE.en;
}

/** the little toast she raises while the meal reply is spoken — rotates by n */
export function pickMealToast(lang: ActLang, n: number): string {
  const bank = MEAL_TOASTS[lang] ?? MEAL_TOASTS.en;
  return bank[Math.abs(n) % bank.length]!;
}
