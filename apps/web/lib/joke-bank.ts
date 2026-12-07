// Local joke bank for the zero-latency fallback lane.
//
// Owner 2026-12-07: 講個笑話嚟聽下 → 「聽到喇，我陪住你。」 There was no joke
// anywhere in the instant lane, only presence lines, so a joke ask could never
// be answered when the fast model lost the race. These are short, wholesome,
// kid-safe setup→punch jokes in the four shipped languages (this cast's
// persona is explicitly kid-friendly), so the fallback can serve real content
// instead of pretending the user went quiet.
//
// Pure data; no DOM, no network.

export type JokeLang = 'yue' | 'zh' | 'ja' | 'en';

export const JOKE_BANK: Record<JokeLang, readonly string[]> = {
  yue: [
    '點解啲蛋唔敢講笑話？因為佢哋驚自己會爆笑。',
    '有隻番茄過馬路，俾架車撞到。佢爬起身，紅住塊面話：「好彩我係番茄，唔係番茄醬。」',
    '小貓問貓媽媽：「點解我哋成日都要洗面？」貓媽媽話：「因為我哋要靚呀。」小貓又問：「咁你點解洗咁耐？」貓媽媽話：「因為我塊面大。」',
  ],
  zh: [
    '为什么鸡蛋不敢讲笑话？因为它们怕自己会笑破肚皮。',
    '一颗番茄过马路被车撞了。它爬起来，红着脸说：“还好我是番茄，不是番茄酱。”',
    '小猫问妈妈：“为什么我们每天都要洗脸？”猫妈妈说：“因为我们要漂亮呀。”小猫又问：“那你为什么洗那么久？”猫妈妈说：“因为我脸大。”',
  ],
  ja: [
    'なぜ卵はジョークを言わないの？笑いすぎて割れちゃうからだよ。',
    'トマトが道路を渡っていたら車にぶつかりました。起き上がって真っ赤な顔で言いました。「よかった、ケチャップにならなくて。」',
    '子猫がお母さんに聞きました。「どうしてみんな毎日顔を洗うの？」お母さんは答えました。「かわいくなりたいからよ。」子猫はまた聞きました。「じゃあ、お母さんはどうしてそんなに長く洗うの？」お母さんは言いました。「顔が大きいからよ。」',
  ],
  en: [
    "Why don't eggs tell jokes? They're afraid they'll crack each other up.",
    "A tomato crossed the road and got hit by a car. It got up, blushed bright red, and said, “Phew — good thing I'm a tomato, not ketchup.”",
    "A kitten asked, “Mom, why do we wash our faces every day?” “Because we want to look nice,” said Mama Cat. The kitten thought for a moment. “Then why do you wash yours for so long?” “Because my face is big.”",
  ],
};

export function asJokeLang(lang?: string): JokeLang {
  if (lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en') return lang;
  return 'yue';
}

/** Deterministic pick — rotates by a caller-provided seed (mirrors `pickSong`). */
export function pickLocalJoke(lang: string | undefined, seed: number): string {
  const bank = JOKE_BANK[asJokeLang(lang)];
  return bank[Math.abs(Math.trunc(seed)) % bank.length]!;
}
