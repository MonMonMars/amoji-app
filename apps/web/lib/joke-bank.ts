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

/** Medium jokes — original companion stories with a setup and a punchline. */
export const JOKE_MEDIUM: Record<JokeLang, readonly string[]> = {
  yue: [
    '阿明去茶樓，伙記問：「先生要咩？」阿明話：「我想要一籠笑話。」伙記話：「對唔住，笑話賣晒，得返蝦餃。」阿明話：「咁畀籠蝦餃我都得，最少佢哋識得笑口噬噬。」',
    '老師問：「邊種動物最鍾意上網？」小美答：「熊貓。」老師問點解，小美話：「因為佢成日都要『滾』動畫面。」',
    '爸爸買咗部新電話，阿仔問可唔可以玩。爸爸話：「得，不過要先做完功課。」阿仔做完功課，電話已經冇電。阿仔話：「原來呢部電話最識教人珍惜時間。」',
    '兩隻電池行街，一隻冇電，另一隻話：「你點解咁冇精神？」冇電嗰隻答：「因為我正極同負極都放咗假。」',
    '小玲問媽媽：「點解時鐘日日都要行？」媽媽話：「因為佢要趕時間。」小玲話：「咁佢今晚可唔可以請假？我想早啲瞓。」',
    '阿強去考試，監考老師話：「唔好交頭接耳。」阿強望住張白紙，細細聲話：「我同張紙都傾唔埋。」',
    '貓仔問狗仔：「你點解成日搖尾？」狗仔話：「因為我開心。」貓仔話：「我開心就瞓覺，咁大家都唔使做運動。」',
    '茶餐廳伙記問：「要唔要凍飲？」客人話：「要熱。」伙記再問：「咁要唔要走甜？」客人話：「我心入面已經夠甜，因為今日終於放工。」',
  ],
  zh: [
    '小明去圖書館，管理員問要借什麼。小明說：「我想借一個笑話。」管理員說笑話都借光了，只剩食譜。小明說：「那也行，至少食譜讀完會餓，笑話聽完會笑。」',
    '老師問哪一種動物最喜歡上網。小美說熊貓，因為牠整天都在滾動畫面。老師笑了，說下次記得把「滾」字寫工整一點。',
    '爸爸買了新手機，孩子問能不能玩。爸爸說先做完功課。孩子做完功課，手機已經沒電。孩子說：「原來這支手機最會教人珍惜時間。」',
    '兩顆電池一起散步，一顆沒電。另一顆問為什麼沒精神。沒電的那顆說：「因為我的正極和負極都請假了。」',
    '小玲問媽媽，時鐘為什麼每天都要走。媽媽說因為它要趕時間。小玲說：「那今晚讓它請假吧，我想早點睡。」',
    '阿強考試時，監考老師說不要交頭接耳。阿強看著白紙小聲說：「我和這張紙也聊不起來。」',
    '小貓問小狗為什麼一直搖尾巴。小狗說因為開心。小貓說：「我開心就去睡覺，這樣大家都不用做運動。」',
    '餐廳店員問要不要冰飲。客人說要熱的。店員又問要不要少糖。客人說：「我心裡已經夠甜了，因為今天終於下班。」',
  ],
  ja: [
    '図書館で男の子が「ジョークを貸してください」と言いました。司書は「ジョークは全部貸し出し中です」と答えました。男の子は「じゃあ料理の本でいいです。読んだらおなかがすくから」と言いました。',
    '先生が「いちばんネットが好きな動物は？」と聞きました。女の子は「パンダです。ずっと画面をころころしているから」と答えました。',
    'お父さんが新しい電話を買いました。子どもは遊んでいい？と聞き、宿題を先にやりました。終わったら電話の電池が切れていて、「この電話は時間を大切にしろって教えてくれる」と言いました。',
    '電池が二つ散歩していました。片方は元気がありません。理由を聞くと、「プラスとマイナスが両方お休みだから」と答えました。',
    '女の子が「時計はどうして毎日歩くの？」と聞きました。お母さんは「時間に遅れないため」と言いました。女の子は「今夜は時計をお休みさせて。早く寝たいの」と言いました。',
    '試験中、先生が「ひそひそ話は禁止」と言いました。男の子は白い紙を見て、「この紙とも相談できない」とつぶやきました。',
    '子猫が子犬に「どうしてしっぽを振るの？」と聞きました。子犬は「うれしいから」。子猫は「私はうれしいと寝るの。運動しなくていいから」と言いました。',
    '店員が「冷たい飲み物にしますか」と聞きました。お客さんは「温かいのがいい。砂糖は少なめで。今日やっと仕事が終わったから、もう十分あまい気分です」と言いました。',
  ],
  en: [
    'A boy asked the librarian for a joke book. She said every joke was already checked out. He borrowed a cookbook instead and said, "At least this one leaves you hungry for a laugh later."',
    'The teacher asked which animal loves the internet most. A girl said, "A panda, because it keeps scrolling." The teacher smiled and asked her to spell scrolling without rolling her eyes.',
    'Dad bought a new phone. His child asked to play after homework. By the time the homework was done, the battery was empty. The child said, "This phone is excellent at teaching patience."',
    'Two batteries went for a walk. One looked tired. The other asked why. The tired battery said, "My positive and negative ends both took the day off."',
    'A girl asked why clocks keep walking every day. Mum said they were trying not to be late. The girl asked if the clock could take tonight off so she could sleep early.',
    'During a test the teacher said no whispering. A boy stared at his blank page and whispered to himself, "Even the paper will not help me brainstorm."',
    'A kitten asked a puppy why it always wagged its tail. The puppy said it was happy. The kitten said, "When I am happy I nap. Then nobody has to exercise."',
    'A waiter asked if the guest wanted a cold drink. The guest asked for something warm and less sugar, then added, "I am sweet enough already — I finally finished work today."',
  ],
};

/** Long jokes — original short scenes, still companion-safe. */
export const JOKE_LONG: Record<JokeLang, readonly string[]> = {
  yue: [
    '有日，小熊想請朋友飲茶。佢寫低三張邀請卡：一張畀長頸鹿，一張畀企鵝，一張畀自己。到咗茶樓，長頸鹿話張枱太矮，企鵝話杯茶太熱，小熊就話：「唔緊要，我哋一人食一件點心，再一齊笑自己手忙腳亂。」最後三個朋友發現，最好味唔係點心，而係大家肯坐低慢慢傾。小熊臨走仲話：「下次我寫清楚：請自備長頸同冰袋，但笑容可以現場供應。」',
    '阿晴第一日返工，主管叫佢影印二十份文件。佢撳錯掣，部機吐出二十張白紙。阿晴好驚，主管卻話：「白紙都有用，可以寫低今日學到咩。」阿晴寫：「第一，影印前要望清楚。第二，做錯可以重來。第三，肯問就唔會再出錯。」第二日佢再影印，今次二十份都啱。佢同自己講：「原來笑話唔一定要好笑，有時只係提醒自己慢慢嚟。」',
    '海邊有間小店賣「聽海螺」。遊客問：「海螺真係識講嘢？」老闆話：「佢唔講大道理，只會重複你心入面最想聽嗰句。」有個小朋友聽完，話海螺話『慢慢行都得』。老闆笑住話：「咁即係你今日跑得太快，連自己都未跟上。」小朋友後來真係慢慢行，發現沙灘上原來有好多小貝殼。',
    '班房舉行「最安靜比賽」。大家坐定定，突然有人肚餓，個肚咕咕叫。全班想笑又唔敢笑。老師話：「比賽改規則：邊個肯承認自己肚餓，就可以去食個包。」結果人人都舉手。老師再話：「你睇，誠實有時比安靜更有用，而且食飽先有力氣繼續比賽。」',
    '小狗學跳舞，第一步向左，第二步向右，第三步踩到自己條尾。佢坐低話：「我唔適合跳舞。」主人話：「你適合練習。」小狗再跳，今次冇踩到尾，但轉圈轉到頭暈。主人拍手：「你已經由『唔得』跳到『再試』，呢一步最值得鼓掌。」小狗後來每晚都練兩分鐘，雖然仲係唔似跳舞明星，但每晚都好開心。',
    '兩個朋友約好去睇星星，一個遲到。先到嗰個冇嬲，只係數住天上有幾多粒星。遲到嗰個到咗，先到嗰個話：「我數到四十七粒，仲差你一齊數先完整。」遲到嗰個笑：「咁我哋由四十八開始。」後來雲遮住天空，兩個人都冇走，因為佢哋發現，等朋友同睇星星一樣，都要耐性。',
  ],
  zh: [
    '有一天，小熊想請朋友喝茶。他寫了三張邀請卡：一張給長頸鹿，一張給企鵝，一張給自己。到了茶館，長頸鹿說桌子太矮，企鵝說茶太燙，小熊說：「沒關係，我們一人吃一塊點心，再一起笑自己手忙腳亂。」最後三個朋友發現，最好吃的不是點心，而是大家肯坐下來慢慢聊。小熊臨走還說：「下次我寫清楚：請自備長脖子和冰袋，但笑容可以現場供應。」',
    '阿晴第一天上班，主管請她影印二十份文件。她按錯鍵，機器吐出二十張白紙。阿晴很緊張，主管卻說：「白紙也有用，可以寫下今天學到什麼。」阿晴寫：「第一，影印前要看清楚。第二，做錯可以重來。第三，肯問就比較不會再錯。」第二天她再影印，二十份都正確。她對自己說：「原來笑話不一定要很好笑，有時只是提醒自己慢慢來。」',
    '海邊有間小店賣「聽海螺」。遊客問海螺是不是真的會說話。老闆說：「它不講大道理，只會重複你心裡最想聽的那句。」有個小朋友聽完，說海螺講了『慢慢走也可以』。老闆笑著說：「那就是你今天跑得太快，連自己都還沒跟上。」小朋友後來真的慢慢走，發現沙灘上原來有好多小貝殼。',
    '班上舉行「最安靜比賽」。大家坐好，突然有人肚子餓，肚子咕咕叫。全班想笑又不敢笑。老師說：「比賽改規則：誰肯承認自己肚子餓，就可以去吃個麵包。」結果人人舉手。老師又說：「你看，誠實有時比安靜更有用，而且吃飽才有力氣繼續比賽。」',
    '小狗學跳舞，第一步向左，第二步向右，第三步踩到自己的尾巴。他坐下說：「我不適合跳舞。」主人說：「你適合練習。」小狗再跳，這次沒踩到尾巴，但轉圈轉到頭暈。主人拍手：「你已經從『不行』跳到『再試』，這一步最值得鼓掌。」小狗後來每晚都練兩分鐘，雖然還不像跳舞明星，但每晚都很開心。',
    '兩個朋友約好去看星星，一個遲到。先到的人沒有生氣，只是數著天上有幾顆星。遲到的人到了，先到的人說：「我數到四十七顆，還差你一起數才完整。」遲到的人笑著說：「那我們從四十八開始。」後來雲遮住天空，兩個人都沒走，因為他們發現，等朋友和看星星一樣，都需要耐心。',
  ],
  ja: [
    'ある日、子ぐまが友だちをお茶に誘いました。キリン、ペンギン、自分の分の招待状を書きます。お茶屋では、キリンは机が低いと言い、ペンギンはお茶が熱いと言いました。子ぐまは「大丈夫、一人ひとつおやつを食べて、慌てた自分を一緒に笑おう」と言いました。最後に三人が気づいたのは、いちばんおいしいのはおやつではなく、ゆっくり話せた時間でした。',
    '初めての仕事の日、晴さんは書類を二十枚コピーするよう頼まれました。ボタンを間違えて、白い紙が二十枚出てきました。上司は「白い紙にも使い道がある。今日学んだことを書きなさい」と言いました。晴さんは「コピーの前に確認する。失敗したらやり直す。聞けば次は間違えにくい」と書きました。次の日、二十枚とも正しくコピーできました。',
    '海辺の小さな店が「貝殻の声を聞く」体験を売っていました。お客が「本当に話すの？」と聞くと、店主は「難しい話はしない。いちばん聞きたい一言を返すだけ」と言いました。子どもが聞くと、貝殻は「ゆっくり歩いてもいい」と言ったそうです。店主は「今日は急ぎすぎたんだね」と笑いました。子どもはそのあとゆっくり歩き、小さな貝をたくさん見つけました。',
    'クラスで「いちばん静かな人」コンテストがありました。突然だれかのおなかが鳴り、みんな笑いたいのを我慢しました。先生は「ルールを変えます。おなかがすいたと正直に言えた人はパンをどうぞ」と言いました。すると全員が手を挙げました。先生は「正直は静けさより役に立つことがある。おなかがいっぱいなら、また続けられる」と言いました。',
    '子犬がダンスを習いました。左、右と進み、三歩目で自分のしっぽを踏みました。子犬は「ぼくはダンスに向いてない」と言いました。飼い主は「練習には向いているよ」と言いました。次はしっぽを踏まずに回れましたが、目が回りました。飼い主は「できないから、もう一回へ進めた。その一歩がいちばん拍手に値する」と言いました。',
    '友だち二人が星を見に行く約束をしました。一人が遅れ、先に着いた人は怒らず星を数えていました。遅れた人が着くと、「四十七まで数えた。君と一緒に数えないと完成しない」と言いました。遅れた人は「じゃあ四十八から」と笑いました。雲が出ても二人は帰りませんでした。友だちを待つことも、星を見ることも、待つ力がいると分かったからです。',
  ],
  en: [
    'One afternoon a little bear invited friends to tea. He wrote three cards: one for the giraffe, one for the penguin, and one for himself. At the tea shop the giraffe said the table was too low, and the penguin said the tea was too hot. The bear said, "That is fine. We can each eat one bun and laugh at our clumsy paws." In the end they decided the best part was not the buns, but sitting still long enough to talk. As they left, the bear added, "Next time I will write: bring a long neck and an ice pack. Smiles will be served here."',
    'On her first day at work, Qing was asked to copy twenty pages. She pressed the wrong button and the machine printed twenty blank sheets. Her manager said the blank pages were still useful: she could write what she learned. Qing wrote, "Check before you copy. If you miss, try again. Asking makes the next try easier." The next day all twenty copies were right. She told herself that a joke does not always have to be loud; sometimes it just reminds you to slow down.',
    'A seaside stall sold "listen to the shell." A visitor asked if the shell really talked. The owner said it never gave lectures; it only repeated the sentence you most wanted to hear. A child listened and said the shell told them it was all right to walk slowly. The owner smiled and said the child had been rushing so fast that even they had not caught up. Later the child walked slowly and found many tiny shells on the sand.',
    'A class held a quiet contest. Suddenly someone’s stomach rumbled, and everyone tried not to laugh. The teacher changed the rule: anyone who honestly admitted they were hungry could have a bun. Every hand went up. The teacher said honesty can be more useful than silence, and a full stomach helps you try again.',
    'A puppy learned to dance. Left, right, then it stepped on its own tail and sat down. "I am not made for dancing," it said. Its owner answered, "You are made for practice." Next time the puppy missed its tail but spun until it felt dizzy. The owner clapped: "You moved from I cannot to I will try again, and that step deserves applause." The puppy practised two minutes each night. It never became a star, but it went to sleep happy.',
    'Two friends planned to watch stars. One arrived late. The first friend did not get angry; they counted stars instead. When the late friend arrived, the first said, "I counted forty-seven. It is not finished until we count together." The late friend laughed and said, "Then we start at forty-eight." Clouds covered the sky, but neither left, because waiting for a friend, like watching stars, needs patience.',
  ],
};

export function asJokeLang(lang?: string): JokeLang {
  if (lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en') return lang;
  return 'yue';
}

export function jokesForLength(lang: string | undefined, length: 'short' | 'medium' | 'long'): readonly string[] {
  const L = asJokeLang(lang);
  if (length === 'medium') return JOKE_MEDIUM[L];
  if (length === 'long') return JOKE_LONG[L];
  return JOKE_BANK[L];
}

export function allLibraryJokes(lang: string | undefined): readonly string[] {
  const L = asJokeLang(lang);
  return [...JOKE_BANK[L], ...JOKE_MEDIUM[L], ...JOKE_LONG[L]];
}

export function jokeLibraryCounts(): Record<JokeLang, Record<'short' | 'medium' | 'long', number>> {
  const out = {} as Record<JokeLang, Record<'short' | 'medium' | 'long', number>>;
  for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
    out[lang] = {
      short: JOKE_BANK[lang].length,
      medium: JOKE_MEDIUM[lang].length,
      long: JOKE_LONG[lang].length,
    };
  }
  return out;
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
