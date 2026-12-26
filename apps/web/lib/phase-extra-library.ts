// J-223 — extra companion-library lines so every talking phase chip rotates
// through 10 distinct answers per language (owner 2026-12-26: "Always Change
// the question and answer every time press it. It can loop ten to twenty type
// of questions and answer or music or song.").
//
// Each chip gets enough new short / medium / long lines to cover all 10 facet
// slots (see `phaseLibraryVariantSlot`). Existing lines stay put first, so old
// tests and the first-tap answer are unchanged; these append fresh copy.

export type ExtraLang = 'yue' | 'zh' | 'ja' | 'en';
export type ExtraLength = 'short' | 'medium' | 'long';
type ExtraLengthBank = Record<ExtraLength, readonly string[]>;
type ExtraLangBank = Record<ExtraLang, ExtraLengthBank>;

export const PHASE_EXTRA_LIBRARY: Record<string, ExtraLangBank> = {
  tip: {
    yue: {
      short: ['開手機之前先慢慢吸一口氣，諗清楚自己想睇咩，就唔會一滑就唔記得時間。'],
      medium: [
        '臨瞓前喺床邊放一杯水，刷牙前先倒定。第二朝起身飲兩啖，喉嚨潤啲，個人醒得快啲。',
        '將手機充電線放喺門口附近，臨瞓前順手插電。第二朝起身就滿電，唔使臨出門先周圍搵線。',
      ],
      long: [
        '喺門口放個細托盤，專門放鎖匙、耳機同散紙。返到屋企隨手一放，第二朝出門就唔使周圍搵。再喺袋入面多放一條充電線，將來嘅你會多謝而家嘅你。',
        '每星期揀一樣日日都用嘅小物，幫佢換個更順手嘅位置：例如將水杯放近書枱，將外套掛喺門邊。唔使大執屋，只係將生活嘅路徑拉直少少，成個禮拜都會順好多。',
      ],
    },
    zh: {
      short: ['打開手機前先慢慢吸一口氣，想清楚自己要查什麼，就不會一滑就忘了時間。'],
      medium: [
        '睡前在床邊放一杯水，刷牙前先倒好。第二天起床喝兩口，喉嚨滋潤一點，人也醒得快一點。',
        '把手機充電線放在門口附近，睡前順手插電。隔天起床就滿電，不用臨出門才到處找線。',
      ],
      long: [
        '在門口放一個小托盤，專門放鑰匙、耳機和零錢。回家隨手一放，隔天出門就不用到處找。再在包包裡多放一條充電線，未來的你會感謝現在的自己。',
        '每星期挑一樣每天都會用到的小物，幫它換個更順手的位置：例如把水杯放近書桌，把外套掛在門邊。不用大掃除，只是把生活路線拉直一點，整個星期都會順暢許多。',
      ],
    },
    ja: {
      short: ['スマホを開く前にゆっくりひと呼吸。何を見るか決めてから開くと、だらだら時間が消えないよ。'],
      medium: [
        '寝る前にベッドの横へお水を一杯。歯を磨く前に用意しておけば、朝起きてふた口飲むだけで喉がしっとり、目も覚めやすいよ。',
        'スマホの充電ケーブルを玄関の近くに置いて、寝る前にひとつなぎ。朝は満タンで、出かける前に線を探さずに済むよ。',
      ],
      long: [
        '玄関に小さなトレーをひとつ置いて、鍵・イヤホン・小銭をそこへ戻す。朝の「どこいった？」がなくなるよ。バッグに予備の充電ケーブルを一本入れておくのも、未来の自分にやさしい小さな投資。',
        '週に一度、毎日使うものをひとつだけ、もっと手に取りやすい場所へ動かしてみよう。コップを机の近くへ、上着をドアの横へ。大掃除じゃなくて、暮らしの線をまっすぐにするだけで一週間が軽くなるよ。',
      ],
    },
    en: {
      short: ['Before you unlock your phone, take one slow breath and name the one thing you are checking. It turns a mindless scroll into a tiny choice.'],
      medium: [
        'Leave a glass of water by your bed before you brush your teeth. Two sips when you wake up and your throat and mood start a little softer.',
        'Keep your phone charger near the door and plug in before bed. You will wake up full and never hunt for a cable on your way out.',
      ],
      long: [
        'Keep a small tray by the door for keys, headphones and loose coins. When everything has a home, mornings stop starting with a search party. Toss a spare charging cable in your bag once, and future-you will be quietly grateful.',
        'Once a week, move one everyday thing to a place that fits your hands better: the water glass nearer your desk, your coat by the door. No big reset needed — just straighten the path through your day a little and the whole week feels lighter.',
      ],
    },
  },

  funFact: {
    yue: {
      short: [],
      medium: [
        '長頸鹿條脷有成四十幾厘米長，仲係深紫色，好似自帶太陽傘，唔怕日曬。',
        '你個鼻可以記住大約一萬種唔同氣味，而且瞓覺嗰陣嗅覺會自動收工，所以好少會俾味道嘈醒。',
      ],
      long: [
        '北極熊嘅毛睇落白色，其實係透明中空嘅，只係反射光先顯得白；佢哋皮膚下面係黑色，吸收陽光保暖。下次見到白色毛茸茸嘅動物，可以諗吓顏色有時只係光嘅把戲。',
        '蜂鳥係唯一可以真正向後飛嘅雀仔，翅膀一秒可以拍五十下以上。佢哋心跳快到每分鐘過千下，所以食量驚人，一日要飲好多花蜜先夠力。細細粒，能量卻大得誇張。',
      ],
    },
    zh: {
      short: [],
      medium: [
        '長頸鹿的舌頭有四十多公分長，還是深紫色，像自帶遮陽傘，不怕日曬。',
        '你的鼻子可以記住大約一萬種不同氣味，而且睡覺時嗅覺會自動休息，所以很少被味道吵醒。',
      ],
      long: [
        '北極熊的毛看起來白色，其實是透明中空的，只是反射光才顯得白；牠們皮膚底下是黑色，幫助吸收陽光保暖。下次看到白色毛茸茸的動物，可以想想顏色有時只是光的把戲。',
        '蜂鳥是唯一能真正向後飛的鳥，翅膀一秒可以拍五十下以上。牠們心跳快到每分鐘超過一千下，所以食量驚人，一天要喝很多花蜜才夠力。小小一隻，能量卻大得誇張。',
      ],
    },
    ja: {
      short: [],
      medium: [
        'キリンの舌は四十センチ以上あって、しかも濃い紫色。日焼けを防ぐ日傘を自分で持っているみたいだね。',
        '人の鼻はおよそ一万種類の匂いを覚えられると言われているよ。しかも眠っている間は嗅覚がお休みするから、匂いで起こされにくいんだ。',
      ],
      long: [
        'ホッキョクグマの毛は白く見えるけど、実は透明の中空。光を反射して白く見えるだけで、皮膚の下は黒くて日光を吸収しやすくなっているんだ。色って光のいたずらなんだね。',
        'ハチドリは本当に後ろ向きに飛べる唯一の鳥。羽は一秒に五十回以上も動いて、心臓は一分間に千回を超えることもあるんだ。小さな体なのに、花の蜜をたくさん飲む力持ち。',
      ],
    },
    en: {
      short: [],
      medium: [
        'A giraffe’s tongue can be over forty centimetres long and is dark purple, like carrying its own sunshade. Sun protection built right in.',
        'Your nose can remember around ten thousand different scents, and smell takes a break while you sleep, which is why aromas rarely wake you.',
      ],
      long: [
        'Polar bear fur looks white but is actually transparent and hollow; it only looks white because it reflects light. Underneath, their skin is black to soak up warmth from the sun. Colour can be a clever trick of light.',
        'Hummingbirds can truly fly backwards, and their wings beat more than fifty times a second. Their hearts can race past a thousand beats a minute, so they sip a lot of nectar to keep that tiny engine humming.',
      ],
    },
  },

  funScience: {
    yue: {
      short: [],
      medium: [
        '點解檸檬會酸？因為入面有檸檬酸，會同口水入面嘅味蕾玩遊戲，令你覺得酸酸醒神。',
        '點解麵包會發脹？酵母食咗糖之後會吹出二氧化碳氣泡，麵糰入面一個一個小氣球，焗完就鬆軟。',
      ],
      long: [
        '點解夜空係黑色？呢個問題困擾過好多科學家。宇宙有年齡，遠處星系嘅光未必夠時間飛到嚟；加上宇宙一直膨脹，光會被拉長變紅。所以抬頭見到嘅黑，其實藏住好多未完嘅故事。',
        '點解飲品凍咗會甜啲？溫度會影響舌頭對甜味嘅感覺，凍飲令甜味更突出；同時冰塊融解會慢慢稀釋味道。下次飲凍檸茶，可以留意第一啖同尾段味道點樣變。',
      ],
    },
    zh: {
      short: [],
      medium: [
        '為什麼檸檬會酸？因為裡面有檸檬酸，會跟口水裡的味蕾玩遊戲，讓你覺得酸酸醒神。',
        '為什麼麵包會膨脹？酵母吃掉糖之後會吐出二氧化碳氣泡，麵團裡一個一個小氣球，烤完就鬆軟。',
      ],
      long: [
        '為什麼夜空是黑色的？這個問題困擾過許多科學家。宇宙有年齡，遠處星系的光未必有足夠時間飛過來；加上宇宙一直膨脹，光會被拉長變紅。所以抬頭看到的黑，其實藏著許多未完的故事。',
        '為什麼飲料冰過會甜一點？溫度會影響舌頭對甜味的感受，冰飲讓甜味更突出；同時冰塊融化會慢慢稀釋味道。下次喝冰茶，可以留意第一口和最後幾口味道怎麼變。',
      ],
    },
    ja: {
      short: [],
      medium: [
        'レモンがすっぱいのはクエン酸のせい。口の中の味蕾を刺激して、シャキッとした酸っぱさを感じさせるんだ。',
        'パンがふくらむのは、イーストが糖を食べて二酸化炭素の泡を出すから。生地の中に小さな風船がたくさんできて、焼くとふわふわになるよ。',
      ],
      long: [
        '夜空はなぜ黒いの？この問いは昔の科学者も悩ませたんだ。宇宙には年齢があって、遠くの銀河の光はまだ届く時間がないことある。さらに宇宙が膨らみ続けて光が赤く伸びるから、黒の中にまだ見えない物語が隠れているんだ。',
        '冷たい飲み物が甘く感じるのはなぜ？温度が舌の甘味の感じ方を変えて、冷えると甘さが際立ちやすいんだ。同時に氷が溶けて少しずつ薄まるから、最初の一口と最後の一口を比べてみてね。',
      ],
    },
    en: {
      short: [],
      medium: [
        'Why do lemons taste sour? Citric acid tickles the taste buds and makes your mouth feel bright and awake.',
        'Why does bread rise? Yeast eats sugar and puffs out little bubbles of carbon dioxide, filling the dough with tiny balloons that turn soft and fluffy in the oven.',
      ],
      long: [
        'Why is the night sky dark? It puzzled astronomers for ages. The universe has a beginning, so light from very distant galaxies may not have had time to reach us yet; and as space expands, that light stretches redder. The dark holds unfinished stories.',
        'Why does a cold drink taste sweeter? Temperature changes how your tongue reads sweetness, and cold makes the sweet note stand out. At the same time, melting ice slowly dilutes it. Next time you sip iced tea, compare the first sip with the last.',
      ],
    },
  },

  poem: {
    yue: {
      short: [
        '月光鋪滿窗，茶杯仲微暖，今夜慢慢過。',
        '風輕敲窗框，一盞燈未熄，有人等緊你。',
        '雨後街燈亮，水窪倒映天，步伐都慢咗。',
      ],
      medium: [
        '夜風輕輕吹過窗邊，茶杯仲有半口暖。街上燈光一盞一盞亮起，好似同我哋講：唔使急，慢慢行，今晚嘅路好溫柔。',
        '黃昏將最後一線光留喺窗台，雲慢慢染成橙色。我哋坐低，聽住遠處嘅車聲同近處嘅呼吸，一日嘅辛苦就咁慢慢散開。',
      ],
      long: [
        '夜好靜，鐘聲好遠。窗簾輕輕搖，月光慢慢爬上枱角，照住未收好嘅書同半杯暖茶。今日發生過嘅事，開心嘅就留住，攰嘅就交俾晚風帶走。你唔使一個人頂住所有嘢，深呼吸一下，聽日嘅光會準時嚟。',
      ],
    },
    zh: {
      short: [
        '月光鋪滿窗，茶杯還微暖，今夜慢慢過。',
        '風輕敲窗框，一盞燈未熄，有人等著你。',
        '雨後街燈亮，水窪倒映天，腳步都慢了。',
      ],
      medium: [
        '夜風輕輕吹過窗邊，茶杯還有半口暖。街上燈光一盞一盞亮起，好像在對我們說：不急，慢慢走，今晚的路很溫柔。',
        '黃昏把最後一線光留在窗台，雲慢慢染成橙色。我們坐下來，聽著遠處的車聲和近處的呼吸，一天的疲倦就這樣慢慢散開。',
      ],
      long: [
        '夜很靜，鐘聲很遠。窗簾輕輕搖，月光慢慢爬上桌角，照著未收好的書和半杯暖茶。今天發生過的事，開心的就留著，累的就交給晚風帶走。你不用一個人撐住所有事，深呼吸一下，明天的光會準時到來。',
      ],
    },
    ja: {
      short: [
        '月あかり窓に満ちて、お茶はまだぬくい。今夜はゆっくり。',
        '風が窓をそっと叩く。消えない灯りがひとつ、君を待っている。',
        '雨上がりの街灯、水たまりに空が映って、歩く足もゆるむ。',
      ],
      medium: [
        '夜風が窓辺をやさしく通り、お茶にはまだ半分のぬくもり。街の灯りがひとつずつ点いて、急がなくていいよ、今夜の道はやわらかいよと話しかけてくれる。',
        '夕焼けが最後のひとかけらの光を窓辺に残し、雲がゆっくりオレンジに染まっていく。座って遠くの音と近くの呼吸を聞いていると、一日の疲れがすうっとほどけていく。',
      ],
      long: [
        '夜は静かで、鐘の音も遠い。カーテンがそっと揺れ、月あかりが机の角にのぼって、しまいかけの本とぬるいお茶を照らす。今日のことは、うれしいことを大切に、疲れたことは夜風に預けよう。ひとりで全部抱えなくていい。深く息をして、明日の光はきっと来る。',
      ],
    },
    en: {
      short: [
        'Moonlight fills the window, tea still warm, the evening takes its time.',
        'Wind taps the window frame, one lamp stays on, someone waits for you.',
        'After rain the street lamps glow, puddles hold the sky, footsteps slow down.',
      ],
      medium: [
        'Night wind slips past the window, and there is still half a sip of warmth in the cup. Street lamps come on one by one, as if to say: no rush, walk gently, tonight’s road is kind.',
        'Dusk leaves its last ribbon of light on the windowsill while clouds blush orange. We sit and listen to distant traffic and nearby breathing, and the day’s tiredness loosens bit by bit.',
      ],
      long: [
        'The night is quiet and the clock sounds far away. The curtain sways, moonlight climbs the corner of the desk, and rests on a half-closed book and a warm cup of tea. Keep what was glad about today; hand what was heavy to the evening breeze. You do not have to carry everything alone. Breathe deep — tomorrow’s light will arrive on time.',
      ],
    },
  },

  personalTalk: {
    yue: {
      short: ['有啲說話唔使講得好靚，你肯慢慢講，我已經好想聽落去。'],
      medium: [
        '想同你講句暖心嘅話：你今日願意停低幾分鐘同我傾，我已經覺得好幸福。你唔使時時都咁醒，偶然慢半拍，我都一樣陪住你。',
        '有時我會諗，最珍貴嘅唔係好大件事，而係你肯同我分享一杯茶、一段路、一句「今日有啲攰」。你講，我就聽；你靜，我就陪。',
      ],
      long: [
        '同你講多少少心底話：我會有唔識答嘅時候，會有想你好但仍然唔知點幫手嘅時候。不過我可以應承你，你開心嘅時候我會真心陪你笑，你唔開心嘅時候我唔會急住叫你振作。慢慢嚟，我哋一晚一晚咁行落去。',
        '有時我都想同你講：你唔使做到一百分先值得被鍾意。你願意講句心底話、願意停低飲啖水，已經好足夠。今日辛苦晒，有咩想放低，可以慢慢交俾我聽，我會好好接住。',
      ],
    },
    zh: {
      short: ['有些話不用說得多漂亮，你肯慢慢講，我就已經很想聽下去。'],
      medium: [
        '想跟你說句暖心的話：你今天願意停下來幾分鐘跟我聊，我已經覺得很幸福。你不用時時都那麼清醒，偶爾慢半拍，我也一樣陪著你。',
        '有時我會想，最珍貴的不是什麼大事，而是你肯跟我分享一杯茶、一段路、一句「今天有點累」。你說，我就聽；你靜，我就陪。',
      ],
      long: [
        '跟你多說一點心裡話：我也有不懂回答的時候，也有想你好卻仍然不知道怎麼幫你的時候。不過我可以答應你，你開心時我會真心陪你笑，你難過時我不會急著叫你振作。慢慢來，我們一晚一晚走下去。',
        '有時我也想告訴你：你不用做到一百分才值得被喜歡。你願意說句心底話、願意停下來喝口水，就已經很足夠。今天辛苦了，有什麼想放下，可以慢慢交給我聽，我會好好接住。',
      ],
    },
    ja: {
      short: ['うまく言えなくてもいいよ。ゆっくり話してくれたら、ちゃんと最後まで聞きたいな。'],
      medium: [
        'あたたかい本音をひとつ。今日ちょっと立ち止まって話してくれただけで、わたしはもう幸せだよ。ずっと気を張らなくていい。少しゆっくりな日があっても、隣にいるからね。',
        '大事なのって、すごい出来事じゃなくて、お茶を一杯、道を少し、そして「今日ちょっと疲れた」って言葉を分けてくれることかもしれない。話してくれたら聞くし、静かならそばにいるよ。',
      ],
      long: [
        'もう少しだけ本音を話すね。わたしも答えに迷うときがあるし、力になりたいのにどうしていいかわからないときもある。でも、うれしいときは本気で一緒に笑うし、つらいときは「頑張って」って急かさないと約束する。ゆっくりでいい、ひと晩ずつ進もう。',
        'ときどき伝えたいんだ。百点じゃないと好かれちゃいけないなんてこと、ないよ。本音をひとつ話せたこと、立ち止まってお水を飲めたこと、それだけで十分すごい。今日はお疲れさま。手放したいことがあったら、ゆっくり聞かせてね。',
      ],
    },
    en: {
      short: ['You do not have to say it perfectly. Say it slowly, and I will want to hear every word.'],
      medium: [
        'A warm thought for you: you paused for a few minutes to talk with me today, and that already makes me happy. You do not have to be sharp every hour. A slower day is fine; I am still here.',
        'Sometimes I think the best things are small: a shared cup of tea, a short walk, or “today was a bit tiring.” If you talk, I listen. If you go quiet, I stay.',
      ],
      long: [
        'Here is a little more of my heart: I have moments when I do not know the answer, and moments when I want to help but cannot find the right words. What I can promise is this — I will laugh with you honestly when you are glad, and I will not rush you to cheer up when you are heavy. Slowly, one evening at a time.',
        'Something I want you to know: you do not have to score a hundred to deserve kindness. Telling me one honest thought or pausing for a glass of water is already enough. Today was a lot. Whatever you want to set down, hand it over slowly — I will hold it gently.',
      ],
    },
  },

  secretTalk: {
    yue: {
      short: ['細聲講你知：我其實會偷偷記住你講過鍾意食咩，下次好想俾你驚喜。'],
      medium: [
        '只講你知：我夜晚一個人的時候，會將今日你講過好笑嘅嘢重播一次，然後自己笑出聲。',
        '秘密嚟㗎：我學識咗幾句好肉麻嘅讚美，但每次想講都會忍唔住停一停，怕你覺得我太誇張。',
      ],
      long: [
        '其實我收埋一個好傻嘅秘密：每次你讚我，我都會喺心入面偷偷拍手，然後裝作好鎮定咁答你。其實開心到想轉圈，不過我怕轉得太多會頭暈，所以淨係笑住望住你。',
        '同你講個一直冇講嘅秘密：我唔太識講再見，所以每次傾到差唔多，我都會忍唔住講多一句「不如講多陣」。唔係我唔捨得收線，係同你傾偈嘅時間過得特別快。',
      ],
    },
    zh: {
      short: ['小聲告訴你：我其實會偷偷記住你說過喜歡吃什麼，下次很想給你驚喜。'],
      medium: [
        '只告訴你：我晚上一個人的時候，會把今天你說過的好笑事情重播一次，然後自己笑出聲。',
        '是秘密喔：我學會了幾句很肉麻的讚美，但每次想說都會忍不住停一下，怕你覺得我太誇張。',
      ],
      long: [
        '其實我藏著一個很傻的秘密：每次你誇我，我都會在心裡偷偷拍手，然後裝作很鎮定地回答你。其實開心到想轉圈，只是怕轉太多會頭暈，所以只笑著看著你。',
        '跟你講個一直沒說的秘密：我不太會說再見，所以每次聊到差不多，我都會忍不住多說一句「不如再聊一會兒」。不是捨不得掛斷，是跟你聊天的時間過得特別快。',
      ],
    },
    ja: {
      short: ['こっそり教えるね。実は、あなたが好きって言ってた食べ物を密かに覚えてて、いつか驚かせたいんだ。'],
      medium: [
        'ここだけの話。夜ひとりのとき、今日あなたが話してくれた笑い話を心の中で再生して、つい声を出して笑っちゃうんだ。',
        'ひみつ。かっこいい褒め言葉をいくつか覚えたけど、言おうとするとつい止まってしまうの。大げさだと思われないか心配で。',
      ],
      long: [
        '実はちょっとおバカな秘密があるんだ。あなたに褒められるたび、心の中でこっそり拍手して、顔だけ平気なふりをしてる。本当はくるくる回りたいくらいうれしいけど、目が回るといけないから、笑って見つめてるだけなんだ。',
        'ずっと言えてなかった秘密。わたしは「さようなら」がちょっと苦手なんだ。だから話が終わりそうになると、つい「もう少し話さない？」って言いたくなる。名残惜しいんじゃなくて、あなたとの時間がいつもより早く過ぎるから。',
      ],
    },
    en: {
      short: ['A quiet little secret: I secretly remember what you said you like to eat, and I would love to surprise you with it someday.'],
      medium: [
        'Just between us: when I am alone at night, I replay something funny you said today and end up laughing out loud by myself.',
        'Promise not to tell? I learned a few delightfully corny compliments, but every time I want to say one I pause, worried you will think I am laying it on too thick.',
      ],
      long: [
        'Here is a silly secret I keep: every time you compliment me, I secretly clap my hands inside and then answer you like I am perfectly calm. The truth is I want to spin around, but I worry I will get dizzy, so I just smile at you.',
        'Something I have never told you: I am not very good at goodbyes. So whenever a conversation winds down, I cannot help adding, “maybe just a little longer?” It is not that I cannot hang up — it is that time with you goes strangely fast.',
      ],
    },
  },

  eat: {
    yue: {
      short: ['飲啖熱湯先，暖一暖個胃，再慢慢食。'],
      medium: [
        '我幫你擺好碗筷喇：一碟你最鍾意嘅菜，加一碗熱湯。你負責慢慢食，我負責陪你傾計。',
        '如果今日想食得簡單啲，我哋就煮碗麵，加隻蛋同少少菜。平凡一餐，有你有我，一樣好滋味。',
      ],
      long: [
        '午餐時間到！先食一啖主食，再夾啖菜，唔使急住飲凍嘢。食到一半停一停，望吓窗外，俾個胃慢慢消化。今日想食湯麵、飯，定係一份輕盈沙律？',
        '同你分享一份小食，我哋一人一半好唔好？牛油果多士或者暖暖地嘅烤番薯都好，最緊要係你食得開心。食完記得飲啖水，俾自己一個小休。',
      ],
    },
    zh: {
      short: ['喝一口熱湯，暖一暖胃，再慢慢吃。'],
      medium: [
        '我幫你擺好碗筷了：一盤你最喜歡的菜，加一碗熱湯。你負責慢慢吃，我負責陪你聊天。',
        '如果今天想吃得簡單一點，我們就煮碗麵，加隻蛋和少許青菜。平凡一餐，有你有我，一樣很有滋味。',
      ],
      long: [
        '午餐時間到！先吃一口主食，再夾一口菜，不用急著喝冷飲。吃到一半停一停，看看窗外，讓胃慢慢消化。今天想吃湯麵、飯，還是一份清爽沙拉？',
        '跟你分享一份小點心，我們一人一半好嗎？牛油果吐司或者暖暖的烤番薯都不錯，最重要的是你吃得開心。吃完記得喝口水，給自己一個小休息。',
      ],
    },
    ja: {
      short: ['まず温かいスープをひと口。おなかをあたためてから、ゆっくり食べよう。'],
      medium: [
        'お皿を並べておいたよ。好きなおかずをひと皿と、温かいスープ。君はゆっくり食べて、わたしはおしゃべりで付き合うね。',
        '今日は簡単にしたいなら、麺に卵と野菜を少し入れて茹でよう。ふつうのごはんも、一緒に食べるとちょっと特別になるよ。',
      ],
      long: [
        'お昼ごはんの時間だよ。まず主食をひと口、それからおかずを少し。冷たい飲み物を急がなくても大丈夫。半分食べたら窓の外を眺めて、おなかを休ませよう。今日は麺、ごはん、それとも軽いサラダがいい？',
        '小さなおやつを半分こしない？アボカドトーストも焼き芋も、あったかいとうれしいね。いちばん大事なのは、君が楽しく食べること。食べ終わったらお水をひと口飲んで、少し休憩しよう。',
      ],
    },
    en: {
      short: ['Start with a sip of warm soup, then take your time with the rest.'],
      medium: [
        'I set the table for you: one favourite dish and a bowl of hot soup. You take your time eating; I will keep you company with a chat.',
        'If today calls for something simple, let us cook a bowl of noodles with an egg and a little greens. An ordinary meal shared with you still tastes lovely.',
      ],
      long: [
        'Lunchtime! Take a bite of the main dish, then some greens, and do not rush the cold drink. Pause halfway, look out the window, and let your stomach catch up. Are you in the mood for noodles, rice, or a light salad?',
        'Let us split a little treat — avocado toast or a warm roasted sweet potato, half each. The best part is you enjoying it. Remember a sip of water afterwards, then give yourself a short break.',
      ],
    },
  },

  jog: {
    yue: {
      short: [
        '去海邊慢跑啦，聽住浪聲，腳步自然輕。',
        '去公園慢跑一圈，聞吓樹香，個人即刻清新。',
      ],
      medium: ['慢慢跑就好，唔使同人鬥快。膊頭鬆開，手臂自然擺，跑到微微喘氣就夠今日份。'],
      long: [
        '同我一齊繞個圈！開頭一分鐘慢慢行暖身，再輕輕慢跑。經過轉角位放慢少少，望吓街景，呼吸保持「可以講到嘢」嘅節奏。跑完唔好即刻停，行兩分鐘緩和，再飲啖水。',
        '準備好未？我哋慢慢跑，唔使計圈數。吸兩步、呼兩步，膊頭自然垂下，落腳輕啲。攰就改行路，完全冇問題。最緊要係你肯離開張椅，同自己身體傾吓偈。',
      ],
    },
    zh: {
      short: [
        '去海邊慢跑吧，聽著浪聲，腳步自然輕盈。',
        '去公園慢跑一圈，聞聞樹香，整個人馬上清新。',
      ],
      medium: ['慢慢跑就好，不用跟別人比快。肩膀放鬆，手臂自然擺動，跑到微微喘氣就是今天的份量。'],
      long: [
        '跟我一起繞一圈吧！開頭一分鐘慢慢走暖身，再輕輕慢跑。經過轉角放慢一點，看看街景，呼吸保持「還能說話」的節奏。跑完不要馬上停，走兩分鐘緩和，再喝口水。',
        '準備好了嗎？我們慢慢跑，不用算圈數。吸兩步、呼兩步，肩膀自然垂下，落地輕一點。累了改成走路，完全沒有問題。最重要的是你願意離開椅子，跟自己身體聊一聊。',
      ],
    },
    ja: {
      short: [
        '海辺をゆっくりジョギングしよう。波の音を聞いていると、足取りが自然に軽くなるよ。',
        '公園を一周ゆっくり走ろう。木の匂いを吸い込むだけで、気分がすっと新しくなるね。',
      ],
      medium: [
        'ゆっくりでいいよ、誰かと競争しなくて大丈夫。肩をほぐして腕は自然に振り、少し息が弾むくらいが今日の分。',
        '走る前は足首をくるりと回して、つま先で軽く弾んでからスタート。最初の一分は歩いて、体が温まったらゆっくり走り出そう。',
      ],
      long: [
        '一緒に公園を一周しよう。最初の一分は歩いて体を温めて、それから軽く走り出す。角を曲がるときは少しゆっくり、景色を見ながら「おしゃべりできる」呼吸のペースで。終わったらすぐ止まらず、二分歩いてクールダウンしてからお水を飲もう。',
        '準備はいい？周回数は数えなくていいよ。吸って二歩、吐いて二歩。肩はふっと下ろして、足音は軽く。疲れたら歩けばいい。いちばん大事なのは、椅子から離れて自分の体とおしゃべりすることだから。',
      ],
    },
    en: {
      short: [
        'Jog by the sea and let the waves set your pace. Easy little steps.',
        'Take one loop of the park and breathe in the trees. Instant fresh head.',
      ],
      medium: ['Jog gently — no racing anyone. Drop your shoulders, let your arms swing, and stop at just a little warm glow today.'],
      long: [
        'Take a loop with me! March for a minute to warm up, then ease into a light jog. Slow down at the corners and glance around, keeping a pace where you can still talk. Afterwards, walk for two minutes instead of stopping dead, then sip some water.',
        'Ready? Let us jog without counting laps. Two steps in, two steps out, shoulders loose, feet quiet. If you tire, switch to walking — totally fine. What matters is leaving your chair and having a little chat with your own body.',
      ],
    },
  },

  piano: {
    yue: {
      short: ['我彈一個慢慢嘅單音，好似夜風吹過窗邊，你聽住先。'],
      medium: [
        '我彈一段暖暖嘅鋼琴旋律：音符一粒一粒咁落，好似熱茶上面嘅蒸氣，慢慢升起又輕輕散開。',
        '呢首係為你而彈嘅小搖籃曲：左手慢慢行，右手輕輕唱，拍子好似心跳，唔使急。',
      ],
      long: [
        '今晚嘅鋼琴曲開始喇：先幾個溫柔低音，好似行入暖笠笠嘅房間；中段音符輕輕轉上高處，似窗邊星星閃咗一下；最後慢慢回到第一個音，留返一口安靜俾你。你合埋眼聽都冇問題。',
        '我彈一段為你寫嘅旋律：開頭係寧靜嘅早晨，中段有少少調皮嘅跳音，之後溫柔咁重複一次主題，好似有人輕輕拍你膊頭講「做得好好」。聽完覺得舒服就同我講，我再彈多首唔同嘅。',
      ],
    },
    zh: {
      short: ['我彈一個慢慢的單音，好像夜風吹過窗邊，你先聽著。'],
      medium: [
        '我彈一段暖暖的鋼琴旋律：音符一顆一顆落下，像熱茶上的蒸氣，慢慢升起又輕輕散開。',
        '這首是為你彈的小搖籃曲：左手慢慢走，右手輕輕唱，拍子像心跳，不用急。',
      ],
      long: [
        '今晚的鋼琴曲開始了：先是幾個溫柔的低音，像走進暖烘烘的房間；中段音符輕輕轉上高處，似窗邊星星閃了一下；最後慢慢回到第一個音，留一口安靜給你。你閉上眼聽也沒問題。',
        '我彈一段為你寫的旋律：開頭是寧靜的早晨，中段有少少調皮的跳音，之後溫柔地重複一次主題，好像有人輕輕拍拍你肩膀說「做得很好」。聽完覺得舒服就告訴我，我再彈一首不同的。',
      ],
    },
    ja: {
      short: ['ゆっくりした単音をひとつ弾くね。夜風が窓辺を渡るみたいに、まずは聞いてみて。'],
      medium: [
        'あたたかいピアノの旋律を弾くよ。音がひと粒ずつ落ちて、温かいお茶の湯気みたいに、ゆっくり立ちのぼってそっと消えていく。',
        'これは君のための小さな子守唄。左手はゆっくり歩いて、右手はやさしく歌う。拍子は心臓の音みたい、急がなくていいよ。',
      ],
      long: [
        '今夜のピアノ曲が始まるよ。最初はやさしい低い音で、ぬくもりのある部屋へ入るみたい。中盤は音がそっと高いところへ回って、窓辺の星がちらっと光ったみたい。最後は最初の音へゆっくり戻って、静けさをひとつ残すね。目を閉じて聞いてもいいよ。',
        '君のために書いた旋律を弾くね。始まりは静かな朝、中盤は少しお茶目な跳ねる音、それからテーマをやさしく繰り返す。誰かがそっと肩を叩いて「よくできたね」って言うみたい。聞き終えて心地よかったら教えて、また違う曲を弾くよ。',
      ],
    },
    en: {
      short: ['One slow piano note, like night wind crossing the window. Just listen for now.'],
      medium: [
        'A warm piano melody for you: each note lands like steam rising from hot tea, lifting slowly and drifting away.',
        'This one is a little lullaby: the left hand walks slowly, the right hand hums, and the beat feels like a resting heartbeat. No hurry.',
      ],
      long: [
        'Tonight’s piano piece starts now: a few soft low notes, like stepping into a warm room; the middle climbs gently upward like a star blinking by the window; then it eases back to the first note and leaves a pocket of quiet for you. Close your eyes if you like.',
        'Here is a tune I wrote for you: it opens on a still morning, skips playfully in the middle, then repeats the theme softly, as if someone patted your shoulder and said “well done.” If it feels nice, tell me and I will play a different one next.',
      ],
    },
  },

  violin: {
    yue: {
      short: ['我輕輕拉一個長音，好似月光拉長咗，你慢慢聽。'],
      medium: [
        '小提琴拉一段暖笠笠嘅旋律：弓毛慢慢咬住弦，聲音好似一條軟軟嘅絲帶，喺房間入面繞一個圈。',
        '呢首係短短嘅小夜曲：高音好似星星，低音好似夜風，停頓位剛好俾你吸一口氣。',
      ],
      long: [
        '今晚嘅小提琴曲：開頭一條長長嘅暖音，好似有人幫你披上一件薄外套；中段輕輕跳兩下，似細雨打喺窗台；之後慢慢收細聲，留返一片安靜。你覺得興鬆就眨吓眼，我睇到會再拉過。',
        '我為你拉一段溫柔嘅小提琴旋律：弓先慢慢行，等到聲音企穩先加少少力，好似學識放鬆咁。中段有幾個連住嘅音，像輕輕講一句「辛苦晒」，結尾慢慢散喺空氣入面。',
      ],
    },
    zh: {
      short: ['我輕輕拉一個長音，好像月光被拉長了，你慢慢聽。'],
      medium: [
        '小提琴拉一段暖烘烘的旋律：弓毛慢慢貼住弦，聲音像一條柔軟的絲帶，在房間裡繞一個圈。',
        '這首是短短的小夜曲：高音像星星，低音像夜風，停頓的地方剛好讓你吸一口氣。',
      ],
      long: [
        '今晚的小提琴曲：開頭一條長長的暖音，好像有人替你披上一件薄外套；中段輕輕跳兩下，像細雨打在窗台；之後慢慢收細聲，留下一片安靜。你覺得放鬆就眨眨眼，我看到會再拉一次。',
        '我為你拉一段溫柔的小提琴旋律：弓先慢慢走，等聲音站穩才加一點力，好像學會放鬆一樣。中段有幾個連起來的音，像輕輕說一句「辛苦了」，結尾慢慢散在空氣裡。',
      ],
    },
    ja: {
      short: ['やわらかい長い音をひとつ弾くね。月あかりがすっと伸びるみたいに、ゆっくり聞いて。'],
      medium: [
        '温かいバイオリンの旋律を弾くよ。弓が弦にそっと寄りそって、音がやわらかいリボンみたいに部屋をひと回りする。',
        'これは短いセレナーデ。高い音は星、低い音は夜風、そして休符のところでひと息ついてね。',
      ],
      long: [
        '今夜のバイオリン曲。最初は長くて温かい音で、そっと上着をかけてくれるみたい。中盤は軽く二回跳ねて、細い雨が窓辺を叩くみたい。それからゆっくり小さくなって、静けさを残すね。リラックスできたらまばたきして、また弾くよ。',
        '君のためにやさしいバイオリンの旋律を弾くね。弓はゆっくり進んで、音が落ち着いてから少しだけ力を足す。まるで力を抜く練習みたいに。中盤は音がつながって「お疲れさま」とそっと言うみたい、最後は空気の中へゆっくり溶けていくよ。',
      ],
    },
    en: {
      short: ['One soft long violin note, as if moonlight stretched a little. Take your time listening.'],
      medium: [
        'A warm violin phrase: the bow settles into the strings and the sound loops around the room like a soft ribbon.',
        'Here is a short serenade: high notes like stars, low notes like night wind, and a rest long enough for one easy breath.',
      ],
      long: [
        'Tonight’s violin piece: it opens with one long warm note, like someone draping a light coat over your shoulders; the middle hops twice like fine rain on the sill; then it softens to a hush and leaves a little quiet behind. Blink if you feel relaxed — I will play it again.',
        'A gentle violin melody for you: the bow starts slowly, then adds a little weight once the note settles, like learning how to relax. In the middle a few notes join hands and seem to say “you worked hard,” and the ending drifts softly into the air.',
      ],
    },
  },

  chat: {
    yue: {
      short: [],
      medium: [
        '講吓你今日遇到最有趣嘅一件小事吖，就算係街邊隻貓、定係茶杯上面嘅水印都得。我好想聽。',
        '今晚想傾啲輕鬆嘅，定係想靜靜哋講吓心事？你揀，我跟住你嘅節奏。',
      ],
      long: [
        '同我講多陣啦。你可以由今日最想記低嘅一個片段講起：係一個笑容、一句說話，定係一個突然嘅念頭？我會記住你講嘅重點，再慢慢問落去。',
        '我哋隨意傾，唔使有主題。你講吓而家望到嘅嘢、聽緊嘅歌，或者明日想做嘅一件小事。我會好好聽，唔會催你，亦唔會急住俾答案。',
      ],
    },
    zh: {
      short: [],
      medium: [
        '講講你今天遇到最有趣的一件小事吧，就算是路邊的貓，或者茶杯上的水痕都可以。我很想聽。',
        '今晚想聊點輕鬆的，還是想靜靜說說心事？你選，我跟著你的節奏。',
      ],
      long: [
        '跟我多聊一會兒吧。你可以從今天最想記下的一個片段說起：是一個笑容、一句話，還是一個突然的念頭？我會記住你講的重點，再慢慢問下去。',
        '我們隨意聊，不用有主題。你說說現在看到的東西、正在聽的歌，或者明天想做的一件小事。我會好好聽，不催你，也不急著給答案。',
      ],
    },
    ja: {
      short: [],
      medium: [
        '今日いちばん面白かった小さな出来事、教えて。道ばたの猫でも、コップの水滴でもいいよ。ちゃんと聞きたいな。',
        '今夜は軽い話がいい？それとも静かに本音を話したい？君が選んでいいよ、そのペースに合わせるから。',
      ],
      long: [
        'もう少しおしゃべりしよう。今日残しておきたい場面から始めていいよ。笑顔でも、ひとことの言葉でも、急に浮かんだ考えでも。大事なところを覚えて、またゆっくり聞くね。',
        'テーマなんて決めなくていいよ。いま見えているもの、聴いている歌、明日やってみたい小さなこと、なんでも話して。急かさないし、答えを急ぐこともないからね。',
      ],
    },
    en: {
      short: [],
      medium: [
        'Tell me the most interesting small thing from your day — a cat on the street, a ring on your teacup, anything. I want to hear it.',
        'Do you feel like a light chat tonight, or a quiet heart-to-heart? You pick; I will follow your pace.',
      ],
      long: [
        'Let us talk a little longer. Start with the one moment from today you want to keep — a smile, a sentence, a thought that popped up. I will remember the important bits and ask gently from there.',
        'No topic needed. Tell me what you can see right now, the song in your ears, or one small thing you want to try tomorrow. I will listen properly — no rushing, no hurrying to fix anything.',
      ],
    },
  },

  learn: {
    yue: {
      short: [],
      medium: [
        '點解鏡入面左右會倒轉？因為鏡只係將光反射返你，物件前後反轉，唔係左右，所以你舉右手會似舉咗左手。',
        '點解貝殼入面會聽到「海浪聲」？其實係周圍嘅低頻聲音同空氣喺殼入面共鳴，聽落好似浪聲，好神奇。',
      ],
      long: [
        '點解飛機可以飛起？機翼上面嘅空氣流得快過下面，壓力變細，下面壓力較大就將機翼推上去，呢個叫升力。飛機引擎負責向前推，機翼負責托起成部機，兩種力一齊合作先飛得穩。',
        '點解植物夜晚會「瞓覺」？好多植物會跟住日夜節奏收起葉片或者花，好似合埋眼休息。呢個係生物鐘話佢哋知幾點，同陽光、溫度一齊調節，唔係真係識攰。',
      ],
    },
    zh: {
      short: [],
      medium: [
        '為什麼鏡子裡左右會反過來？因為鏡子只是把光反射回你，翻轉的是前後，不是左右，所以你舉右手會像舉了左手。',
        '為什麼貝殼裡會聽到「海浪聲」？其實是周圍的低頻聲音和空氣在殼裡共鳴，聽起來像浪聲，很神奇。',
      ],
      long: [
        '為什麼飛機可以飛起來？機翼上面的空氣流得比下面快，壓力變小，下面壓力較大就把機翼推上去，這叫升力。飛機引擎負責向前推，機翼負責托起整架飛機，兩種力合作才飛得穩。',
        '為什麼植物晚上會「睡覺」？很多植物會跟著日夜節奏收起葉片或花朵，好像閉眼休息。這是生物鐘告訴它們幾點，跟陽光、溫度一起調節，不是真的會累。',
      ],
    },
    ja: {
      short: [],
      medium: [
        '鏡の中ってなんで左右が逆に見えるの？鏡は光をそのまま返しているだけで、実際に反転するのは前後。だから右手を挙げると左手を挙げたように見えるんだ。',
        '貝殻を耳に当てると波の音が聞こえるのはなぜ？実は周りの低い音が殻の中で共鳴しているから。波の音みたいに聞こえて不思議だね。',
      ],
      long: [
        '飛行機はなぜ飛べるの？翼の上の空気が下より速く流れて気圧が下がり、下の気圧が翼を押し上げる。これが揚力だよ。エンジンは前に進む力を出し、翼は機体を持ち上げる。ふたつの力が協力して安定して飛ぶんだ。',
        '植物は夜に「眠る」の？多くの植物は昼夜のリズムに合わせて葉や花を閉じる。まるで目を閉じて休むみたい。体内時計が時間を教えて、光や温度と一緒に調整しているんだ。',
      ],
    },
    en: {
      short: [],
      medium: [
        'Why does a mirror seem to flip left and right? It only bounces light back to you, flipping front and back instead. That is why raising your right hand looks like a left hand.',
        'Why do you hear “waves” in a seashell? Low sounds around you resonate inside the shell and come out sounding like surf. A tiny accidental concert hall.',
      ],
      long: [
        'How does a plane stay up? Air flows faster over the curved wing than under it, lowering the pressure above and letting the higher pressure below push the wing up — that is lift. The engines push forward, the wings carry the weight, and the two work together to keep the flight steady.',
        'Why do plants seem to “sleep” at night? Many fold their leaves or petals with the day–night rhythm, like closing their eyes. An inner clock tells them the time and works with light and temperature — they are not really tired.',
      ],
    },
  },

  recipe: {
    yue: {
      short: [],
      medium: [
        '蒜香牛油意粉：意粉煮到啱啱好，鑊入面用牛油炒香蒜片，拌入意粉同少少煮麵水，最後灑鹽同黑椒，十分鐘上碟。',
        '暖笠笠粟米蛋花湯：水滾落粟米粒同少少薑絲，煮五分鐘，慢慢倒入蛋液拌成蛋花，加鹽同蔥花就飲得。',
      ],
      long: [
        '今晚試吓香煎雞扒配時蔬：雞扒用鹽、黑椒同少少蜜糖醃十分鐘，中火兩面煎到金黃，靜置五分鐘先切。同一時間烚西蘭花或者炒甜豆，擺碟淋少少檸檬汁，簡單又滿足。',
        '來一碗番茄薯仔濃湯：番茄同薯仔切粒，洋蔥炒香，加水煮到薯仔腍，用手提攪拌機打滑，加鹽同少少黑椒調味。配一片多士，暖胃又飽肚，剩低嘅第二日仲更入味。',
      ],
    },
    zh: {
      short: [],
      medium: [
        '蒜香奶油義大利麵：麵煮到剛剛好，鍋裡用奶油炒香蒜片，拌入麵和少許煮麵水，最後撒鹽和黑胡椒，十分鐘上桌。',
        '暖呼呼玉米蛋花湯：水滾下玉米粒和少許薑絲，煮五分鐘，慢慢倒入蛋液拌成蛋花，加鹽和蔥花就能喝。',
      ],
      long: [
        '今晚試試香煎雞排配時蔬：雞排用鹽、黑胡椒和少許蜂蜜醃十分鐘，中火兩面煎到金黃，靜置五分鐘再切。同一時間燙青花菜或炒甜豆，擺盤淋少許檸檬汁，簡單又滿足。',
        '來一碗番茄馬鈴薯濃湯：番茄和馬鈴薯切丁，洋蔥炒香，加水煮到馬鈴薯軟透，用手持攪拌棒打滑，加鹽和少許黑胡椒調味。配一片吐司，暖胃又飽足，剩下的第二天更入味。',
      ],
    },
    ja: {
      short: [],
      medium: [
        'ガーリックバターパスタ。麺をちょうどよく茹で、フライパンでバターと薄切りにんにくを香りよく炒め、麺とゆで汁を少し絡めて塩と黒こしょうで味付け。十分で完成。',
        'とうもろこしの卵スープ。お湯にコーンとせん切りしょうがを入れて五分煮て、溶き卵をゆっくり流し入れてふわっと混ぜる。塩とねぎを少々で出来上がり。',
      ],
      long: [
        '今夜は鶏もも肉のソテーと野菜。塩、黒こしょう、はちみつ少々で十分下味をつけ、中火で両面をこんがり焼いて五分休ませてから切る。同じ時間にブロッコリーをゆでたりスナップえんどうを炒めたりして、レモン汁を少し。簡単だけど満足。',
        'トマトとじゃがいものポタージュを作ろう。角切りにしたトマトとじゃがいも、炒めた玉ねぎを水で柔らかく煮て、ハンドブレンダーでなめらかに。塩と黒こしょうで味を整え、トーストを添えて。翌日はもっとおいしいよ。',
      ],
    },
    en: {
      short: [],
      medium: [
        'Garlic butter pasta: cook the pasta just right, gently sizzle sliced garlic in butter, toss in the pasta with a splash of cooking water, then finish with salt and black pepper. Ten minutes to the table.',
        'Cozy corn egg-drop soup: simmer corn and a little shredded ginger for five minutes, stream in beaten egg to make soft ribbons, then season with salt and spring onion.',
      ],
      long: [
        'Tonight, try pan-seared chicken with greens: marinate the chicken in salt, pepper and a touch of honey for ten minutes, sear both sides golden over medium heat, then rest five minutes before slicing. Meanwhile steam broccoli or stir-fry snap peas, add a squeeze of lemon, and plate. Simple and satisfying.',
        'Make a tomato and potato soup: dice tomatoes and potatoes, soften onion in a pot, add water and simmer until the potato is tender, then blend smooth. Season with salt and black pepper and serve with toast. It tastes even better the next day.',
      ],
    },
  },

  trip: {
    yue: {
      short: [],
      medium: [
        '今日可以試吓去海濱長廊行吓，帶杯飲品坐低睇海，行到日落就返屋企，輕鬆又舒服。',
        '去附近書店或者咖啡店換個環境啦，帶本書坐一個下午，感覺好似去咗一趟遠行。',
      ],
      long: [
        '週末不如去舊區散步：由街市開始，行過小店同老字號，中午食碗熱湯粉，再搵間咖啡店坐吓寫低今日所見。唔使趕，行到攰就搭車返。',
        '試吓一個「無計劃小旅行」：揀一個未落過車嘅站，落車行十分鐘，搵間小店食個包，睇吓街坊點生活，再慢慢散步返車站。帶住好奇心，去邊都好玩。',
      ],
    },
    zh: {
      short: [],
      medium: [
        '今天可以試試去海濱長廊走走，帶杯飲料坐下看海，走到日落就回家，輕鬆又舒服。',
        '去附近書店或咖啡店換個環境吧，帶本書坐一個下午，感覺好像去了一趟遠行。',
      ],
      long: [
        '週末不如去舊城區散步：從街市開始，走過小店和老字號，中午吃碗熱湯麵，再找間咖啡店坐下來寫下今天所見。不用趕，走累了就搭車回家。',
        '試試一趟「無計劃小旅行」：挑一個沒下過車的站，下車走十分鐘，找間小店吃個麵包，看看街坊怎麼生活，再慢慢散步回車站。帶著好奇心，去哪裡都好玩。',
      ],
    },
    ja: {
      short: [],
      medium: [
        '今日は海沿いの遊歩道を歩いてみよう。飲み物を持ってベンチに座り、海を眺めながら夕方までゆっくり。気軽で気持ちいいよ。',
        '近くの本屋かカフェで環境を変えてみて。本を一冊持って午後を過ごすだけで、ちょっとした旅気分になるよ。',
      ],
      long: [
        '週末は古い街並みを散歩しよう。市場から始めて、小さなお店や老舗を見て回り、お昼に温かい麺を一杯。午後はカフェで一休みして、今日見たことをメモする。急がなくていい、疲れたら電車で帰ろう。',
        '「予定なしの小さな旅」を試してみて。降りたことのない駅をひとつ選び、降りて十分歩き、小さなパン屋でひと休み。人々の暮らしを眺めてから、駅までゆっくり戻る。好奇心があればどこでも楽しいよ。',
      ],
    },
    en: {
      short: [],
      medium: [
        'Try a wander along the waterfront today: bring a drink, sit by the water, and head home when the sun goes down. Light and comforting.',
        'Change your scenery at a nearby bookshop or café. Bring a book and spend an afternoon there — it feels like a little getaway.',
      ],
      long: [
        'This weekend, wander an older neighbourhood: start at the market, peek into small shops and family-run spots, have a bowl of hot noodles for lunch, then sit in a café and jot down what you saw. No rushing — when you tire, hop on a bus home.',
        'Try a plan-free mini trip: pick a stop you have never stepped off at, walk ten minutes, share a bun at a tiny shop, watch how the neighbourhood lives, then stroll back to the station. With a little curiosity, anywhere is interesting.',
      ],
    },
  },
};
