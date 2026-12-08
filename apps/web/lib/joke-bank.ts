// Local joke bank for the zero-latency fallback lane.
//
// Owner 2026-12-07: 講個笑話嚟聽下 → 「聽到喇，我陪住你。」 There was no joke
// anywhere in the instant lane, only presence lines, so a joke ask could never
// be answered when the fast model lost the race.
//
// Owner 2026-12-08: "Add to 50 and never repeat". The bank grew from 3 to the
// counts below, and `joke-deck.ts` serves them from a shuffled deck so a joke
// cannot come back until every other joke in that language has been told.
//
// Rules kept here:
//  - kid-safe, warm: no cruelty, no scary imagery, no adult innuendo;
//  - a real twist or wordplay, not an observation;
//  - Cantonese is spoken HK Cantonese (口語), Mandarin reads as Mandarin;
//  - Japanese entries are native なぞなぞ / だじゃれ, not translations;
//  - setup is short enough for one breath of TTS (no long paragraphs);
//  - nothing depends on visual formatting.
//
// Pure data; no DOM, no network.

export type JokeLang = 'yue' | 'zh' | 'ja' | 'en';

export const JOKE_BANK: Record<JokeLang, readonly string[]> = {
  yue: [
    // — wordplay / 急轉彎 —
    '點解啲蛋唔敢講笑話？因為佢哋驚自己會爆笑。',
    '咩布剪唔斷？瀑布。',
    '咩帽唔戴得？螺絲帽。',
    '咩包食唔得？書包。',
    '咩河冇水？銀河。',
    '咩馬唔會跑？木馬。',
    '咩魚食唔得？美人魚。',
    '咩書喺書局買唔到？秘書。',
    '咩動物最鍾意貼牆？海豹。',
    '咩花睇唔見？眼花。',
    '咩球離你最近？眼球。',
    '咩嘢有頭冇腳？磚頭。',
    '咩嘢有眼但睇唔見嘢？針。',
    '咩水唔飲得？薪水。',
    '咩門永遠關唔埋？球門。',
    '咩嘢越分越多？開心。',
    '咩嘢越擦越細？擦膠。',
    '咩車寸步難行？風車。',
    '咩嘢明明係你嘅，但人人都用得比你多？你個名。',
    '咩字人人都會讀錯？「錯」字。',
    '咩嘢打爛咗人人都叫好？紀錄。',
    '咩嘢越晒越濕？毛巾。',
    '咩嘢有嘴唔識講嘢？茶壺。',
    '咩嘢有腳唔識行？枱。',
    '咩傘擋唔到雨？降落傘。',
    '咩線唔可以縫衫？光線。',
    '咩嘢唔使嘴都講到嘢？電話。',
    '咩人最唔怕凍？雪人。',
    '咩嘢有翼但飛唔起？風扇。',
    '咩嘢越嬲越大？脾氣。',
    '咩嘢越打越開心？鼓。',
    '咩鳥唔識飛？鴕鳥。',
    '咩嘢越熱越走出嚟？汗。',
    '咩嘢睇唔見摸唔到，但個個都要？空氣。',
    '咩菜永遠煮唔熟？生菜。',
    '咩瓜食唔得？傻瓜。',
    '咩雞冇翼？田雞。',
    '咩牛唔食草？蝸牛。',
    '咩虎唔食人？壁虎。',
    '咩老鼠用兩隻腳行路？米奇老鼠。',
    '咩嘢有手但冇腳？鐘。',
    // — 生活小故事 —
    '有隻番茄過馬路俾車撞到，佢爬起身紅住塊面話：「好彩我係番茄，唔係番茄醬。」',
    '小貓問貓媽媽：「點解我哋日日都要洗面？」貓媽媽話：「因為要靚呀。」小貓又問：「咁你點解洗咁耐？」貓媽媽話：「因為我塊面大。」',
    '老師叫小明用「天真」造句，小明話：「今日真係好熱。」',
    '老師叫小明用「難過」造句，小明話：「我屋企門口條水溝好難過。」',
    '老師叫小明用「果然」造句，小明話：「我先食個蘋果，然後飲水，果然肚痛。」',
    '小明考第一，返到屋企俾媽媽鬧，點解？因為佢考倒數第一。',
    '小明問爸爸：「爸爸，我係咪傻仔？」爸爸話：「傻仔，你點會係傻仔呢？」',
    '老師問：「邊個識答呢條問題？」小明舉手。老師叫佢答，小明話：「我唔識。」老師問：「咁你舉手做咩？」小明話：「我以為你問邊個唔識。」',
    '媽媽問小明喺學校學咗咩，小明話學咗「唔知」；媽媽問唔知咩，小明話「唔知」。',
  ],
  zh: [
    // — 脑筋急转弯 —
    '什么东西越洗越脏？水。',
    '什么布剪不断？瀑布。',
    '什么帽子不能戴？螺帽。',
    '什么蛋不能吃？脸蛋。',
    '什么包不能背？面包。',
    '什么河没有水？银河。',
    '什么马不会跑？木马。',
    '什么鱼不能吃？美人鱼。',
    '什么书在书店买不到？秘书。',
    '什么动物最爱贴在墙上？海豹。',
    '鸡蛋为什么不敢说话？怕一开口就露馅。',
    '什么花看不见？眼花。',
    '什么球离你最近？眼球。',
    '什么东西有头没有脚？砖头。',
    '什么东西有眼睛却看不见？针。',
    '什么水不能喝？薪水。',
    '什么门永远关不上？球门。',
    '什么东西越分享越多？快乐。',
    '什么东西越擦越小？橡皮。',
    '什么车寸步难行？风车。',
    '什么东西明明是你的，别人却用得比你多？你的名字。',
    '什么字大家都会念错？“错”字。',
    '什么东西打破了大家都叫好？纪录。',
    '什么东西越晒越湿？毛巾。',
    '什么东西有嘴不会说话？茶壶。',
    '什么东西有脚不会走？桌子。',
    '什么伞不能挡雨？降落伞。',
    '什么线不能缝衣服？光线。',
    '什么东西不用嘴也能说话？电话。',
    '什么人最不怕冷？雪人。',
    '什么东西有翅膀却飞不起来？风扇。',
    '什么东西越生气越大？脾气。',
    '什么东西越打越开心？鼓。',
    '什么鸟不会飞？鸵鸟。',
    '什么东西越热越爱出来？汗。',
    '什么东西看不见摸不着，人人却需要？空气。',
    '什么菜永远煮不熟？生菜。',
    '什么瓜不能吃？傻瓜。',
    '什么鸡没有翅膀？田鸡。',
    '什么牛不会吃草？蜗牛。',
    '什么虎不吃人？壁虎。',
    '什么老鼠两条腿走路？米老鼠。',
    '什么东西有手没有脚？钟。',
    // — 小故事 —
    '一颗番茄过马路被车撞了。它爬起来，红着脸说：“还好我是番茄，不是番茄酱。”',
    '小猫问妈妈：“为什么我们每天都要洗脸？”猫妈妈说：“因为我们要漂亮呀。”小猫又问：“那你为什么洗那么久？”猫妈妈说：“因为我脸大。”',
    '老师让小明用“天真”造句，小明写：“今天真热。”',
    '老师让小明用“难过”造句，小明写：“我家门前的水沟很难过。”',
    '老师让小明用“果然”造句，小明写：“我先吃苹果，然后喝水，果然肚子疼。”',
    '妈妈问小明考了第几名，小明说第一，妈妈很高兴，小明又说：“倒数第一。”',
    '小明问爸爸：“爸爸，我是不是傻孩子？”爸爸说：“傻孩子，你怎么会是傻孩子呢？”',
  ],
  ja: [
    // — だじゃれ —
    '食べられないパンは何でしょう？ フライパン。',
    '布団が風で飛ばされた。さて、何て言う？ ふっとんだ。',
    'アルミ缶の上にある果物は？ みかん。',
    '水族館で「イルカはいるか」と聞かれたら？ 「いるか」と答える。',
    '「イカはイカが？」はどういう意味？ 「イカはどうですか」ということ。',
    'カエルが家に帰ることを何て言う？ かえる。',
    'サメが朝になっても起きないことを何て言う？ さめがさめない。',
    'トイレに行きたいときの合言葉は？ トイレに行っといれ。',
    'クモが好きな空模様は？ くもり。',
    '蜜を集める虫と数字の八、同じ読み方は？ はち。',
    '「トマト」を逆から読むと？ トマト。',
    '「しんぶんし」を逆から読むと？ しんぶんし。',
    '「たけやぶやけた」を逆から読むと？ たけやぶやけた。',
    'タイに行くと大変なことを何て言う？ タイがタイヘン。',
    // — なぞなぞ —
    '毎日使うのに、どんどん短くなるものは？ えんぴつ。',
    '毎日使うのに、どんどん小さくなるものは？ けしゴム。',
    '一日中動いているのに、一歩も進まないものは？ 時計。',
    '世界中どこにでもあって、目に見えないものは？ 空気。',
    '手が二本あるのに、物を持てないものは？ 時計の針。',
    '目が一つしかないのに、ちゃんと見えるものは？ 針。',
    '口があるのに、しゃべれないものは？ やかん。',
    '首があるのに、頭がないものは？ びん。',
    '家を背負って歩く生き物は？ かたつむり。',
    '雨の日に外に出るのに、自分は濡れないものは？ かさ。',
    '空に浮かんで、形を変えるものは？ 雲。',
    '冷たいと固くて、温かいと溶けるものは？ こおり。',
    'ふくらんで、割れると消えるものは？ しゃぼんだま。',
    '白くてふわふわ、空から落ちてくるものは？ 雪。',
    '上から落ちてくるのに、痛くないものは？ 雨。',
    '夏に食べると頭がキーンとするものは？ かき氷。',
    '夜、空でまたたくものは？ 星。',
    '走るのに足がないものは？ 川。',
    'しゃべるのに口がないものは？ ラジオ。',
    '空を飛ぶのに鳥じゃないものは？ 飛行機。',
    '海にいるのに魚じゃないものは？ くじら。',
    '「はし」と読む言葉を三つ言える？ 橋、箸、端。',
    '「かみ」と読む言葉を三つ言える？ 紙、髪、神。',
    '「あめ」と読む言葉を二つ言える？ 雨、飴。',
    '「かき」と読む言葉を三つ言える？ 柿、牡蠣、下記。',
    '「とる」と読む言葉を二つ言える？ 取る、撮る。',
    '「せん」と読む言葉を三つ言える？ 千、線、栓。',
    '「もも」と読む言葉を二つ言える？ 桃、もも。',
    '「はな」と読む言葉を三つ言える？ 花、鼻、華。',
    // — 小ばなし —
    '子：「お母さん、ぼく虫歯がある！」母：「見せて。」子：「虫の歯？」',
    '子：「先生、うんどうが好きです。」先生：「何の運動？」子：「うん、どうしようかな。」',
    '父：「テストどうだった？」子：「百点！」父：「すごい！」子：「百点中二十点。」',
    '先生：「『ありがとう』を十回言うと？」子：「ありがとう十。」',
    '母：「宿題終わった？」子：「終わった！」母：「見せて。」子：「終わったって言っただけ。」',
    '先生：「大きな声で『シー』と言って。」子：「シー！」先生：「静かに！」',
    '先生：「『うそ』で文を作って。」子：「うそです。」先生：「本当？」子：「うそです。」',
  ],
  en: [
    "Why don't eggs tell jokes? They'd crack each other up.",
    'Why did the cookie go to the nurse? It felt crummy.',
    'What do you call a sleeping dinosaur? A dino-snore.',
    "Why did the banana go to the doctor? It wasn't peeling well.",
    "What's a cat's favourite colour? Purr-ple.",
    'Why did the teddy bear say no to dessert? It was stuffed.',
    'What do you call a bear with no teeth? A gummy bear.',
    'Why did the scarecrow win an award? He was outstanding in his field.',
    'What did the ocean say to the beach? Nothing — it just waved.',
    "Why can't a bicycle stand up by itself? It's two-tired.",
    'What do you call a fish wearing a bow tie? So-fish-ticated.',
    'Why did the maths book look sad? It had too many problems.',
    "What's orange and sounds like a parrot? A carrot.",
    'How do you make a tissue dance? Put a little boogie in it.',
    'Why did the tomato blush? It saw the salad dressing.',
    'What do elves learn at school? The elf-abet.',
    'Why did the golfer bring two pairs of trousers? In case he got a hole in one.',
    'What do you call a factory that makes okay things? Satisfactory.',
    'Why do bees have sticky hair? They use honeycombs.',
    'What did the zero say to the eight? Nice belt.',
    'Why was six afraid of seven? Because seven ate nine.',
    'What do you call a dinosaur that crashes his car? Tyrannosaurus wrecks.',
    'How does a penguin build its house? Igloos it together.',
    'What do you call a snowman with a six-pack? An abdominal snowman.',
    "What's brown and sticky? A stick.",
    'What kind of shoes do frogs wear? Open-toad sandals.',
    'How do you talk to a giant? Use big words.',
    'What do you call a cow with no legs? Ground beef.',
    'Why did the coach go to the bank? To get his quarter back.',
    'What do you call a dog that does magic? A labracadabrador.',
    'Why did the chicken cross the playground? To get to the other slide.',
    "What's a ghost's favourite dessert? Boo-berry pie.",
    'What do you call a sleeping bull? A bulldozer.',
    'How do you catch a squirrel? Climb a tree and act like a nut.',
    'Why was the broom late? It overswept.',
    "What do you call cheese that isn't yours? Nacho cheese.",
    'What did one wall say to the other? I will meet you at the corner.',
    "Why do cows wear bells? Because their horns don't work.",
    'What do you call a lazy kangaroo? A pouch potato.',
    'What has ears but cannot hear? A cornfield.',
    'Why did the police officer go to the beach? To catch a wave.',
    'What did the big flower say to the little flower? Hi, bud!',
    'Why are fish so clever? They live in schools.',
    'What do you call a snowman in July? A puddle.',
    'What has four wheels and flies? A rubbish truck.',
    'How do you make seven even? Take away the s.',
    "What's a newspaper's favourite music? Rock and scroll.",
    'Why did the mushroom get invited to the party? He was a fun-guy.',
    'Why did the raisin go to the party alone? He could not find a date.',
    'What do you call a pony with a sore throat? A little horse.',
  ],
};

/** Actual shipped counts — the guard test and the owner report both read these. */
export const JOKE_COUNTS: Record<JokeLang, number> = {
  yue: JOKE_BANK.yue.length,
  zh: JOKE_BANK.zh.length,
  ja: JOKE_BANK.ja.length,
  en: JOKE_BANK.en.length,
};

export function asJokeLang(lang?: string): JokeLang {
  if (lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en') return lang;
  return 'yue';
}

/**
 * Deterministic single pick (no deck). Kept for callers that only need a stable
 * sample; the live fallback lane uses `nextLocalJoke()` from `joke-deck.ts` so
 * consecutive asks never repeat.
 */
export function pickLocalJoke(lang: string | undefined, seed: number): string {
  const bank = JOKE_BANK[asJokeLang(lang)];
  return bank[Math.abs(Math.trunc(seed)) % bank.length]!;
}
