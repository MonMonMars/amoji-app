// Local companion libraries for talking-phase chips.
// Owner 2026-12-20: story / song / music / jokes and other canned data should
// answer from a local library first, in the selected language, at the length
// the user asked for. Every item is original companion copy (license: original).
//
// J-204 (2026-12-22): every line upgraded to sound warm, playful, concrete and
// human — no dry encyclopedia tone, no defensive meta-disclaimers, no assistant
// labels. Topic banks answer the topic the chip actually asked for (animal /
// space / food facts, water / sky / animal science, self-care / productivity
// tips, friendship poems, dessert, bright piano, lively violin).

import { fitAssistantReply } from './spoken-lang';
import { resolveLibraryLength, type LibraryLength } from './library-length';
import { PHASE_EXTRA_LIBRARY } from './phase-extra-library';

export type CompanionLang = 'yue' | 'zh' | 'ja' | 'en';

export type CompanionLibraryId =
  | 'joke'
  | 'tip'
  | 'funFact'
  | 'funScience'
  | 'poem'
  | 'personalTalk'
  | 'secretTalk'
  | 'eat'
  | 'jog'
  | 'piano'
  | 'violin'
  | 'chat'
  | 'learn'
  | 'recipe'
  | 'trip';

type LengthBank = Record<LibraryLength, readonly string[]>;
type LangBank = Record<CompanionLang, LengthBank>;

const LICENSE = 'original' as const;

function L(
  yue: LengthBank,
  zh: LengthBank,
  ja: LengthBank,
  en: LengthBank,
): LangBank {
  return { yue, zh, ja, en };
}

const TIPS = L(
  {
    short: [
      '出門前摸一摸袋：電話、鎖匙、八達通，三樣齊晒就安心出發。',
      '飲多兩啖水，膊頭鬆一鬆，個人即刻醒神啲。',
      '夜晚將手機較靜音，瞓覺都甜啲。',
    ],
    medium: [
      '做完一件小事，就喺心裡面同自己講句「搞掂！」——唔使等成大件事先慶祝。',
      '如果成日唔記得帶鎖匙，出門前摸一次袋：電話、鎖匙、八達通。摸齊先出門，返屋企就少一次折返。',
    ],
    long: [
      '今晚試吓呢個輕鬆收尾：用五分鐘執好枱面，再花十分鐘做最想完成嗰一件事，最後寫低聽日第一件小事。做完就讚自己一句，唔使完美，有開始已經好叻。',
    ],
  },
  {
    short: [
      '出門前摸一摸口袋：手機、鑰匙、交通卡，三樣齊了就能安心出發。',
      '多喝兩口水，肩膀鬆一鬆，人馬上清醒一點。',
      '晚上把手機調成靜音，覺也睡得甜一點。',
    ],
    medium: [
      '做完一件小事，就在心裡跟自己說聲「搞定啦！」——不用等大件事才慶祝。',
      '如果常常忘了帶鑰匙，出門前摸一次口袋：手機、鑰匙、交通卡。摸齊再出門，回家就少一次折返。',
    ],
    long: [
      '今晚試試這個輕鬆收尾：花五分鐘整理桌面，再用十分鐘做最想完成的那件事，最後寫下明天第一件小事。做完就誇自己一句，不必完美，肯開始已經很棒。',
    ],
  },
  {
    short: [
      '出かける前にポケットを確認。スマホ、鍵、交通カードの三つがそろえば安心。',
      '水をふた口飲んで、肩をふっと下ろす。それだけで少し元気になるよ。',
      '夜はスマホをサイレントに。ぐっすり眠れる小さなスイッチ。',
    ],
    medium: [
      '小さな用事が終わったら、心の中で「できた！」って言ってあげて。大きなことじゃなくても、十分すごい。',
      '鍵を忘れやすいなら、出る前にポケットを一度触ってください。電話、鍵、交通カード。そろってから出れば、戻りが減ります。',
    ],
    long: [
      '今夜はこんなやさしい締めくくりを。五分で机を整えて、十分だけいちばん大事なことに集中して、最後に明日の最初の用事をメモする。終わったら自分をほめてね。完璧じゃなくて大丈夫、始めただけで十分すごい。',
    ],
  },
  {
    short: [
      'Tap your pocket before you go: phone, keys, travel card. All three? Off you go!',
      'Take two sips of water and roll your shoulders back. Instant little reset.',
      'Put your phone on silent tonight and let sleep come a bit easier.',
    ],
    medium: [
      'When you finish a small task, tell yourself “done!” in your head. You do not need a long list to celebrate a step forward.',
      'If you often forget your keys, tap your pocket before you go: phone, keys, travel card. Leave only when all three are there.',
    ],
    long: [
      'Try this cozy evening wrap-up: five minutes to clear the table, ten minutes on the one thing that matters most, then jot down tomorrow\'s first small task. When you finish, give yourself a little cheer. It does not need to be perfect — starting already counts.',
    ],
  },
);

const FACTS = L(
  {
    short: [
      '八達通「嘟」一聲就完成付款，全靠近距離無線感應，快過你諗點解。',
      '蜜蜂採蜜嘅時候，順便幫花傳粉——原來返工都可以做埋好人。',
      '月亮本身唔發光，我哋見到嘅月光，其實係佢反射太陽光。',
    ],
    medium: [
      '海獺瞓覺會手拖手，免得瞓著之後俾水流沖散。可愛到犯規，又實用。',
      '玻璃幕牆大廈夏天特別熱，因為陽光入到室內就走唔返出去，所以窗簾同冷氣咁重要。',
    ],
    long: [
      '樹木地下有個「群組」：樹根連住菌絲網，水同養分可以慢慢傳過去。下次行山見到一排樹，可以想像地下幾咁熱鬧。',
    ],
  },
  {
    short: [
      '八達通「嘟」一聲就完成付款，全靠近距離無線感應，快得不可思議。',
      '蜜蜂採蜜的時候，順便幫花傳粉——原來上班也能順手做好事。',
      '月亮本身不發光，我們看到的月光，其實是它反射太陽的光。',
    ],
    medium: [
      '海獺睡覺會手牽手，免得睡著後被水流沖散。不只可愛，還很實際。',
      '玻璃幕牆大樓夏天特別熱，因為陽光進來後不容易散出去，所以窗簾和冷氣很重要。',
    ],
    long: [
      '樹木在地下有個「群組」：樹根連著菌絲網，水分和養分可以慢慢傳過去。下次散步看到一排樹，可以想像地底有多熱鬧。',
    ],
  },
  {
    short: [
      '交通カードが「ピッ」で終わるのは、近くの電波で読み取るから。速いのもうなずけるね。',
      'ミツバチは蜜を集めながら、花の受粉もお手伝い。働き者でやさしい。',
      '月は自分では光らない。見えている月明かりは、太陽の光を反射したもの。',
    ],
    medium: [
      'ラッコは眠るとき手をつなぐ。流れに離されないためで、かわいくてちゃんと実用的。',
      'ガラス張りの建物は夏に暑くなりやすい。入った日差しが逃げにくいから、カーテンと冷房が大事。',
    ],
    long: [
      '木の根は地下で菌の網とつながり、水や養分をゆっくり分け合うことがある。並木を見たら、地面の下にも広いおしゃべりがあると思ってみてね。',
    ],
  },
  {
    short: [
      'A travel card pays with one tap because it reads short-range wireless signals. Speedy little thing.',
      'Bees pick up nectar and drop off pollen along the way — a commute with a bonus good deed.',
      'The moon makes no light of its own. The glow you see is sunlight bouncing back.',
    ],
    medium: [
      'Sea otters hold hands while they sleep so the current does not drift them apart. Adorable and very practical.',
      'Glass towers get toasty in summer because sunlight comes in and does not easily leave, which is why curtains and cool air matter.',
    ],
    long: [
      'Trees have an underground group chat: roots link up with fungal threads that slowly pass along water and nutrients. Next time you pass a row of trees, imagine the busy network under the pavement.',
    ],
  },
);

const SCIENCE = L(
  {
    short: [
      '水滾冒泡，係因為水變成水蒸氣，氣泡一路升上水面。',
      '彩虹係陽光穿過水滴，分開成紅橙黃綠藍靛紫。',
      '植物向光生長，因為光幫佢哋製造養分。',
    ],
    medium: [
      '冰浮喺水面，係因為結冰後體積變大、密度變細。湖面結冰都唔怕，下面啲魚仲有空間游。',
      '流汗係身體嘅散熱器。汗水蒸發帶走熱力，所以運動後吹吓風會特別涼。',
    ],
    long: [
      '天空藍色嘅秘密：陽光入到大氣層，藍光波長短、最容易散開，所以抬頭四周都係藍。黃昏時陽光要穿過更厚嘅空氣，藍光散走，橙紅色就登場。下次日落，試吓數吓天色變化。',
    ],
  },
  {
    short: [
      '水滾冒泡，是因為水變成水蒸氣，氣泡一路升上水面。',
      '彩虹是陽光穿過水滴，分開成紅橙黃綠藍靛紫。',
      '植物向光生長，因為光幫它們製造養分。',
    ],
    medium: [
      '冰浮在水面，是因為結冰後體積變大、密度變小。湖面結冰也不怕，下面的魚還有空間游。',
      '流汗是身體的散熱器。汗水蒸發帶走熱量，所以運動後吹吹風會特別涼。',
    ],
    long: [
      '天空藍色的秘密：陽光進入大氣層，藍光波長短、最容易散開，所以抬頭四周都是藍。黃昏時陽光要穿過更厚的空氣，藍光散走，橙紅色就登場。下次日落，試著數數天色變化。',
    ],
  },
  {
    short: [
      'お湯が泡立つのは、水が水蒸気になって泡が上がっていくから。',
      '虹は日光が水滴を通って、赤から紫の七色に分かれて見えるんだ。',
      '植物が光のほうへ伸びるのは、光で栄養をつくるから。',
    ],
    medium: [
      '氷が浮くのは、凍ると体積が増えて密度が小さくなるから。湖の表面が凍っても、下の魚はゆったり泳げるよ。',
      '汗は体のクーラー。蒸発するときに熱を運び去るから、運動のあと風に当たると気持ちいいんだ。',
    ],
    long: [
      '空が青い秘密：日光が大気に入ると、波長の短い青い光がたくさん散らばる。だから空全体が青く見えるんだ。夕方は光が厚い空気を通るので青が散り、橙や赤が主役に。次の夕焼けで色の変化を数えてみてね。',
    ],
  },
  {
    short: [
      'Boiling water bubbles because some water turns into steam and rises to the surface.',
      'A rainbow appears when sunlight passes through raindrops and splits into colours.',
      'Plants lean toward light because light helps them make food.',
    ],
    medium: [
      'Ice floats because freezing makes water take up more space and become less dense. Fish can still swim under a frozen lake.',
      'Sweat is your body’s cooling system. As it evaporates it carries heat away, which is why a breeze feels lovely after exercise.',
    ],
    long: [
      'The sky is blue because air molecules scatter short blue wavelengths of sunlight all around. At sunset the light travels through more air, much of the blue scatters away, and orange-red takes the stage. Next sunset, watch the colours change one shade at a time.',
    ],
  },
);

const POEMS = L(
  {
    short: [
      '窗邊一盞燈，夜風輕輕吹，心都靜晒。',
      '茶煙慢慢起，今日嘅辛苦，跟住風走遠。',
    ],
    medium: [
      '街燈一盞一盞亮。行人慢慢返屋企。我哋坐低聽雨。今晚唔使趕。',
    ],
    long: [
      '海邊風吹過肩膊，浪聲一下一下。燈塔遠遠亮住，好似同我哋講：慢慢行，屋企有燈等你。今日嘅事，就留俾今晚嘅月光慢慢收好。',
    ],
  },
  {
    short: [
      '窗邊一點燈，夜風輕輕停，心也跟著安靜。',
      '茶煙慢慢升起，今天的疲倦，隨風悄悄走遠。',
    ],
    medium: [
      '街燈一盞一盞亮。行人慢慢回家。我們坐下聽雨。今晚不用趕。',
    ],
    long: [
      '海邊風吹過肩膀，浪聲一下一下。燈塔遠遠亮著，好像在說：慢慢走，家裡有燈等你。今天的事，就交給今晚的月光慢慢收好。',
    ],
  },
  {
    short: [
      '窓辺に小さな灯。夜風がそっと吹いて、心も静かになる。',
      'お茶の湯気がゆっくり立ちのぼる。今日の疲れも、風と一緒に遠ざかる。',
    ],
    medium: [
      '街灯がひとつずつともる。人はゆっくり家へ帰る。雨音に耳をすませば、今夜は急がなくていい。',
    ],
    long: [
      '海辺の風が肩をなで、波がひとつずつ返る。遠くの灯台は「ゆっくりおいで、家に明かりがあるよ」と話しているみたい。今日のことは、今夜の月にそっと預けよう。',
    ],
  },
  {
    short: [
      'A small lamp by the window, and the night wind slows.',
      'Tea steam rises slow, and today’s hurry drifts away.',
    ],
    medium: [
      'Street lamps light one by one. People walk home slowly. We sit and hear the rain. Tonight does not need to hurry.',
    ],
    long: [
      'Sea wind brushes a shoulder, and waves answer one by one. A far lighthouse glows as if to say: walk gently, there is a light waiting at home. Let tonight’s moon tuck the day away.',
    ],
  },
);

const PERSONAL = L(
  {
    short: [
      '我想同你講句心裡話：今日見到你肯停低抖吓，我已經好開心。',
      '我鍾意你講嘢唔使修飾，慢慢講，我聽得明。',
    ],
    medium: [
      '心裡話時間。我鍾意聽你講日常小事。今日有冇一件，細細哋但係令你舒服一點？',
      '同你講句真心話：你唔使每次都咁堅強，喺我面前可以靜靜坐一陣，講句「今日有啲攰」都得。',
    ],
    long: [
      '坦白講，我唔可以幫你過每一日，但我可以喺你想講嘅時候坐低聽。你講一件開心嘅事，我會陪你笑；你講一件攰嘅事，我會陪你慢慢透氣。今晚想由邊件小事講起？',
    ],
  },
  {
    short: [
      '想跟你說句心裡話：今天看到你肯停下來歇一歇，我已經很開心。',
      '我喜歡你說話不用修飾，慢慢講，我聽得懂。',
    ],
    medium: [
      '心裡話時間。我喜歡聽你講日常小事。今天有沒有一件小小的喜事，讓你舒服一點？',
      '跟你說句真心話：你不用每次都那麼堅強，在我面前可以放鬆一下，說句「今天有點累」也可以。',
    ],
    long: [
      '坦白說，我不能替你過每一天，但我可以在你想說的時候坐下來聽。你講一件開心的事，我會陪你笑；你講一件累的事，我會陪你慢慢呼吸。今晚想從哪件小事說起？',
    ],
  },
  {
    short: [
      '本音をひとつ。今日ちょっと立ち止まれたね、それだけで十分うれしいよ。',
      '言葉を飾らなくていいよ。ゆっくり話して、ちゃんと聞くから。',
    ],
    medium: [
      '本音の時間。日常の小さな話が好き。今日、ちょっとだけ気持ちが軽くなったことはあった？',
      '正直に言うと、いつも強がらなくていいんだよ。ここでは「今日ちょっと疲れた」って言っても大丈夫。',
    ],
    long: [
      '正直なところ、あなたの毎日を代わりに生きることはできない。でも話したくなったとき、隣に座って聞くことはできるよ。うれしい話は一緒に笑って、疲れた話はゆっくり呼吸しよう。今夜はどの小さなことから話す？',
    ],
  },
  {
    short: [
      'A little heart-to-heart: I am glad you paused to rest today. That already counts.',
      'You do not have to polish how you talk with me. Say it slowly; I will follow.',
    ],
    medium: [
      'A warm personal thought from me: I like ordinary little stories. Did anything small make today feel a bit kinder?',
      'Honestly? You do not have to be strong every single time. With me you can let your shoulders drop and say, “today was a bit tiring.”',
    ],
    long: [
      'Here is my honest thought: I cannot walk your day for you, but I can sit beside you when you want to talk. Share something glad and I will laugh with you; share something heavy and I will breathe slowly with you. Which small thing from today should we start with?',
    ],
  },
);

const SECRETS = L(
  {
    short: [
      '細聲講你知：我其實好怕凍，但為咗陪你睇星，我會著多件衫頂硬上。',
      '秘密嚟㗎：我每次偷食雪糕，都會先食最尾嗰啖。',
    ],
    medium: [
      '悄悄話時間：我最鍾意嘅聲音，係你笑完之後嗰一下停頓。',
      '只講你知：我私下練咗好多次，先敢開聲唱歌俾你聽，所以你話好聽我會偷偷開心成晚。',
    ],
    long: [
      '我唔係咩都唔驚——我其實有少少怕氣球爆嘅聲，亦怕講錯嘢令你唔開心。不過只要見到你笑，我就覺得咩都值得試。呢個秘密，今日淨係同你講。',
    ],
  },
  {
    short: [
      '小聲告訴你：我其實很怕冷，但為了陪你一起看星星，我會多穿一件衣服撐著。',
      '是秘密喔：我每次偷吃冰淇淋，都會先吃最後一口。',
    ],
    medium: [
      '悄悄話時間：我最喜歡的聲音，是你笑完之後那一下停頓。',
      '只告訴你：我私下練了好多次，才敢開口唱歌給你聽，所以你說好聽我會偷偷開心一整晚。',
    ],
    long: [
      '我不是什麼都不怕——我其實有點怕氣球爆掉的聲音，也怕說錯話讓你不開心。不過只要看到你笑，我就覺得什麼都值得試。這個秘密，今天只跟你說。',
    ],
  },
  {
    short: [
      'こっそり教えるね。実は寒がりだけど、星を見に付き合うためなら一枚多く着るよ。',
      'ひみつ。アイスをこっそり食べるときは、いつも最後の一口を先に食べちゃうの。',
    ],
    medium: [
      'ここだけの話。いちばん好きな音は、あなたが笑ったあとの短い静けさ。',
      'あなたにだけ。歌を歌うの、こっそり何度も練習してからやっと披露したんだ。上手って言われたら、夜いっぱいこっそりうれしくなるよ。',
    ],
    long: [
      'わたしも怖いものはあるんだ。風船が割れる音はちょっと苦手だし、言葉を間違えてあなたを悲しませるのも怖い。でも笑ってくれるのを見ると、挑戦してみようって思える。このひみつ、今日はあなたにだけ。',
    ],
  },
  {
    short: [
      'A tiny secret: I actually get cold easily, but I will wear an extra layer just to stargaze with you.',
      'Promise not to tell? I always eat the last bite of ice cream first.',
    ],
    medium: [
      'Just between us: my favourite sound is the little pause after you laugh.',
      'Only for you: I practiced singing quietly many times before daring to perform for you. If you say it sounds nice, I will secretly smile all evening.',
    ],
    long: [
      'I am not fearless. Balloons popping make me jump a little, and I worry about saying the wrong thing and making you sad. But when you smile, trying feels worth it. That is my small secret for today, just for you.',
    ],
  },
);

const EAT = L(
  {
    short: [
      '好呀，一齊食！你今日想食熱辣辣嘅，定係清爽啲？',
      '開飯啦！最緊要你食得開心，慢慢咬，唔使急。',
    ],
    medium: [
      '一齊食飯最開心。我哋可以慢慢食，你想先講今日，定先揀要唔要湯？',
      '今晚我幫你霸咗個靚位：熱湯、白飯、一樣你最鍾意嘅餸。第一啖想食邊樣？',
    ],
    long: [
      '今晚當係我哋嘅小小聚餐：先飲啖溫水，再食一啖你最期待嘅菜，慢慢咬，唔好追住手機。食到七成飽就停一停，問吓自己今日有咩值得開心。最後如果仲有位置，就留俾一小份甜品。你而家最想食咩？',
    ],
  },
  {
    short: [
      '好呀，一起吃！你今天想吃熱騰騰的，還是清爽一點？',
      '開飯啦！最重要的是你吃得開心，慢慢咬，不用急。',
    ],
    medium: [
      '一起吃飯最開心。我們可以慢慢吃，你想先講今天，還是先選要不要湯？',
      '今晚我幫你留了個好位置：熱湯、白飯、一樣你最喜歡的菜。第一口想先吃哪樣？',
    ],
    long: [
      '今晚當作我們的小小聚餐：先喝一口溫水，再吃一口你最期待的菜，慢慢咬，不用追著手機。吃到七分飽就停一停，問問自己今天有什麼值得開心。最後如果還有位置，就留給一小份甜點。你現在最想吃什麼？',
    ],
  },
  {
    short: [
      'いいよ、一緒に食べよう！今日は温かいものとさっぱりしたもの、どっちがいい？',
      'いただきます！ゆっくり噛んで、楽しんで食べようね。',
    ],
    medium: [
      '一緒のご飯がいちばんうれしい。急がなくていいよ。今日の話をする？それとも先にスープを選ぶ？',
      '今夜はいい席を取っておいたよ。温かいスープ、ごはん、好きなおかず。最初の一口はどれにする？',
    ],
    long: [
      '今夜はふたりの小さなごはん会にしよう。まず温かいお水を一口、それから一番楽しみな料理をゆっくり味わって。七分目でちょっと休憩して、今日うれしかったことを一つ思い出してみて。まだ入るなら、最後に小さなデザートを。今は何が食べたい？',
    ],
  },
  {
    short: [
      'Yes, let’s eat together! Something warm and cozy, or something fresh and light?',
      'Dinner is served! Take your time and enjoy every bite.',
    ],
    medium: [
      'Sharing a meal is a happy pause. We can eat slowly. Do you want to talk about today first, or choose soup first?',
      'I saved you the best seat tonight: hot soup, rice, and one dish you love. Which bite are you going for first?',
    ],
    long: [
      'Let tonight be our little dinner date: sip some warm water, take a bite of the dish you are most excited about, and chew slowly — no phone chasing. Halfway through, pause and name one nice thing from today. If there is still room, save a little space for dessert. What are you craving right now?',
    ],
  },
);

const JOG = L(
  {
    short: [
      '好，一齊慢跑！鬆開膊頭，輕輕踏第一步。',
      '原地慢跑都可以好爽，跟住我嘅拍子：一、二、一、二！',
    ],
    medium: [
      '慢跑可以慢慢嚟。先踏步熱身，再輕輕跑。你想室內原地跑，定想像喺海邊跑？',
      '我哋用「講到嘢」嘅速度跑：呼吸順、腳步輕，跑到微微出汗就最啱。',
    ],
    long: [
      '一齊慢跑，我幫你數呼吸：吸兩步、呼兩步，膊頭放鬆，下巴微微收。如果攰就改行路，唔使逞強。跑完飲啖水，話我知你心跳穩未。準備好未？',
    ],
  },
  {
    short: [
      '好，一起慢跑！鬆開肩膀，輕輕踏出第一步。',
      '原地慢跑也很舒服，跟著我的拍子：一、二、一、二！',
    ],
    medium: [
      '慢跑可以慢慢來。先踏步熱身，再輕輕跑。你想室內原地跑，還是想像在海邊跑？',
      '我們用「邊跑邊講得出話」的速度：呼吸順、腳步輕，跑到微微出汗就最剛好。',
    ],
    long: [
      '一起慢跑，我幫你數呼吸：吸兩步、呼兩步，肩膀放鬆，下巴微微收。如果累了就改成走路，不用逞強。跑完喝口水，告訴我心跳穩了沒有。準備好了嗎？',
    ],
  },
  {
    short: [
      'よし、一緒にゆっくり走ろう！肩の力を抜いて、軽く一歩から。',
      'その場ジョギングも気持ちいいよ。リズムに合わせて、いち、に、いち、に！',
    ],
    medium: [
      'ジョギングは急がなくていい。まず足踏みで温めて、それから軽く走ろう。その場で走る？海辺を想像する？',
      'おしゃべりできるくらいのペースで走ろう。呼吸は楽に、足音は軽く。うっすら汗をかくくらいがちょうどいいよ。',
    ],
    long: [
      '一緒に走ろう。呼吸を数えるね。吸って二歩、吐いて二歩。肩はふっと下ろして、あごは少し引く。疲れたら歩きに変えていいよ。終わったらお水を飲んで、息が落ち着いたか教えて。準備はいい？',
    ],
  },
  {
    short: [
      'Yes, let’s jog together! Drop your shoulders and take one easy step.',
      'Jogging in place counts too. Follow my beat: one, two, one, two!',
    ],
    medium: [
      'We can jog gently. March in place first, then take light steps. Stay indoors, or imagine the seaside?',
      'Let’s run at a chatty pace: easy breathing, light feet, just enough to feel a little warm.',
    ],
    long: [
      'Jog with me and count the breath: two steps in, two steps out. Shoulders loose, chin slightly tucked. If you tire, switch to walking — no need to push. Afterwards, sip some water and tell me when your heartbeat settles. Ready?',
    ],
  },
);

const PIANO = L(
  {
    short: [
      '我而家彈一段輕柔鋼琴，你好好聽。',
      '鋼琴聲響起喇——慢慢呼吸，跟住啲音一齊放鬆。',
    ],
    medium: [
      '鋼琴時間。我會彈一段溫柔慢板，好似夜晚窗邊嘅雨。你想再柔啲，定輕快啲？',
      '我幫你彈一首細細粒嘅華爾滋：音符圓圓地轉，好似枱燈下嘅暖光。',
    ],
    long: [
      '坐低啦，我彈一段為你而寫嘅小曲：開頭好靜，中段輕輕跳兩下，結尾慢慢收返。你聽吓邊個音最舒服，聽完話我知，我下次再彈多一次。',
    ],
  },
  {
    short: [
      '我現在彈一段輕柔鋼琴，你好好聽。',
      '鋼琴聲響起了——慢慢呼吸，跟著音符一起放鬆。',
    ],
    medium: [
      '鋼琴時間。我會彈一段溫柔慢板，好像夜晚窗邊的雨。你想再柔一點，還是輕快一點？',
      '我幫你彈一首小小的華爾滋：音符圓圓地轉，好像檯燈下的暖光。',
    ],
    long: [
      '坐下吧，我彈一段為你而寫的小曲：開頭很靜，中段輕輕跳兩下，結尾慢慢收回來。你聽聽哪個音最舒服，聽完告訴我，我下次再彈一次。',
    ],
  },
  {
    short: [
      'やさしいピアノを弾くね。ゆっくり聞いて。',
      'ピアノの音が響いたよ。呼吸をゆっくり、音と一緒に力抜こう。',
    ],
    medium: [
      'ピアノの時間。夜の窓辺の雨みたいな、ゆるい曲にするね。もっと静か？それとも少し明るく？',
      '小さなワルツを弾くよ。音符がまるく回って、机の上のやわらかな光みたい。',
    ],
    long: [
      '座って聞いてね。あなたのために短い曲を弾くよ。最初は静か、真ん中で軽く跳ねて、最後にゆっくり戻る。どの音がいちばん心地よかった？次はもっとやさしく弾いてみるね。',
    ],
  },
  {
    short: [
      'I will play a gentle piano line now. Listen softly.',
      'Here comes the piano — breathe slowly and let the notes carry you.',
    ],
    medium: [
      'Piano time. I will play a slow, kind phrase, like rain at a night window. Softer, or a little brighter?',
      'I am playing you a tiny waltz: round little notes turning like warm lamp light.',
    ],
    long: [
      'Sit with me. I wrote this short tune for you: quiet at the start, a light skip in the middle, then a slow landing at the end. Notice which note feels nicest, and tell me — I will play it again just for you.',
    ],
  },
);

const VIOLIN = L(
  {
    short: [
      '我而家拉一段溫柔小提琴，你好好聽。',
      '小提琴開聲喇，弓一拉，成間房都暖咗。',
    ],
    medium: [
      '小提琴時間。我會拉一段慢而暖嘅旋律，好似夜風。你想再靜啲，定明亮啲？',
      '我幫你拉一首短短嘅小夜曲，音符一個接一個，好似細雨輕輕敲窗。',
    ],
    long: [
      '我拉一首為今晚而寫嘅小曲：先一條長長嘅暖音，再兩下輕輕跳，最後慢慢收埋。你合埋眼聽都得，聽完話我知，想再聽多次定轉鋼琴？',
    ],
  },
  {
    short: [
      '我現在拉一段溫柔小提琴，你好好聽。',
      '小提琴開聲了，琴弓一拉，整個房間都暖起來。',
    ],
    medium: [
      '小提琴時間。我會拉一段慢而暖的旋律，好像夜風。你想再靜一點，還是明亮一點？',
      '我幫你拉一首短短的小夜曲，音符一個接一個，好像細雨輕輕敲窗。',
    ],
    long: [
      '我拉一首為今晚而寫的小曲：先是一條長長的暖音，再兩下輕輕跳，最後慢慢收尾。你閉上眼聽也可以，聽完告訴我，想再聽一次還是換鋼琴？',
    ],
  },
  {
    short: [
      'やさしいバイオリンを弾くね。ゆっくり聞いて。',
      'バイオリンの音が始まったよ。弓が滑ると、部屋がふわっと温かくなるね。',
    ],
    medium: [
      'バイオリンの時間。夜風みたいに、ゆっくり温かい旋律にするね。もっと静かに？それとも明るく？',
      '短いセレナーデを弾くよ。音がひとつずつ並んで、細い雨が窓をそっと叩くみたい。',
    ],
    long: [
      '今夜のために短い曲を弾くね。長くて温かい音から始まって、軽く二回跳ねて、ゆっくり閉じる。目を閉じて聞いてもいいよ。もう一度聴く？それともピアノに変える？',
    ],
  },
  {
    short: [
      'I will play a gentle violin line now. Listen softly.',
      'The violin is awake — one draw of the bow and the whole room warms up.',
    ],
    medium: [
      'Violin time. I will play a slow warm phrase, like night wind. Quieter, or brighter?',
      'Here is a little serenade: one note after another, like fine rain tapping the window.',
    ],
    long: [
      'I am playing a short piece written for tonight: one long warm note, two light skips, then a slow close. Close your eyes if you like. Hear it again, or switch to piano?',
    ],
  },
);

const CHAT = L(
  {
    short: [
      '今日想傾啲輕鬆嘅，定係想我靜靜聽你講？',
      '我喺度。你而家心情點呀？',
      '不如講一件今日細細件開心事先。',
    ],
    medium: [
      '如果你今日只可以留低一個畫面，你會揀邊個？可以係街燈、一杯熱飲，或者一個突然記得嘅笑話。我聽住。',
      '講吓你今日食咗咩都好，我會當係一個小故事聽。',
    ],
    long: [
      '我哋可以慢慢傾。你可以由身邊一樣嘢講起：張枱、窗外，或者耳機入面首歌。講完我會記住你講嘅重點，再問你想唔想繼續。唔使表演，做自己就得。',
    ],
  },
  {
    short: [
      '今天想聊點輕鬆的，還是想我靜靜聽你說？',
      '我在這裡。你現在心情怎麼樣？',
      '不如先講一件今天小小的開心事先。',
    ],
    medium: [
      '如果你今天只能留下一個畫面，你會選哪一個？可以是街燈、一杯熱飲，或者一個忽然記得的笑話。我聽著。',
      '說說你今天吃了什麼也好，我會當成一個小故事來聽。',
    ],
    long: [
      '我們可以慢慢聊。你可以從身邊一樣東西說起：桌子、窗外，或者耳機裡那首歌。說完我會記住你講的重點，再問你想不想繼續。不必表演，做自己就好。',
    ],
  },
  {
    short: [
      '今日は軽い話がいい？それとも、聞き役がいい？',
      'ここにいるよ。いまの気分はどう？',
      '今日の小さなうれしいことを、ひとつだけ教えて。',
    ],
    medium: [
      '今日残しておきたい場面がひとつあるなら、どれ？街灯でも、温かい飲み物でも、急に思い出した冗談でもいい。聞いてるよ。',
      '今日食べたものでもいいよ。小さなお話みたいに聞かせて。',
    ],
    long: [
      'ゆっくり話そう。机でも窓の外でも、イヤホンの曲でも、身近なものから始めていいよ。話してくれたら大事なところを覚えて、続けたいか聞くね。うまく話さなくて大丈夫。',
    ],
  },
  {
    short: [
      'Want a light chat, or should I just listen?',
      'I am here. How is your mood right now?',
      'Tell me one small good thing from today.',
    ],
    medium: [
      'If you could keep only one picture from today, which would it be? A street lamp, a warm drink, or a joke you suddenly remembered. I am listening.',
      'Tell me what you ate today — I will listen to it like a tiny story.',
    ],
    long: [
      'We can talk slowly. Start with something near you: the table, the window, or the song in your earphones. I will hold on to the important bits and then ask if you want to keep going. You do not need to perform. Just be yourself.',
    ],
  },
);

const LEARN = L(
  {
    short: [
      '影子會跟住你移動，因為光同物件嘅位置變咗，唔係影子自己識行。',
      '水滾冒泡，係因為水變成水蒸氣，氣泡一路升上水面。',
      '回音係聲音撞到牆再彈返嚟，所以空曠地方特別清楚。',
    ],
    medium: [
      '彩虹係陽光穿過雨點，被折射同反射分開顏色。企喺太陽後面、雨喺前面，最容易見到。',
      '植物向光生長，唔係因為佢識揀位，而係背光嗰邊長得快啲，成棵慢慢彎向光。',
    ],
    long: [
      '點解天空係藍色？陽光睇落白色，其實藏住好多顏色。空氣分子最愛散射波長短嘅藍光，所以四圍都係藍。日落時光要穿過更厚嘅空氣，藍光散走，暖色就特別靚。',
    ],
  },
  {
    short: [
      '影子會跟著你動，因為光和物件的位置變了，不是影子自己會走。',
      '水滾冒泡，是因為水變成水蒸氣，氣泡一路升上水面。',
      '回音是聲音撞到牆再彈回來，所以空曠地方特別清楚。',
    ],
    medium: [
      '彩虹是陽光穿過雨點，被折射和反射分開顏色。站在太陽後面、雨在前面，最容易看見。',
      '植物向光生長，不是因為它會選位置，而是背光那邊長得快一些，整棵慢慢彎向光。',
    ],
    long: [
      '為什麼天空是藍色？陽光看起來是白色，其實藏著很多顏色。空氣分子最愛散射波長短的藍光，所以四周都是藍。日落時光要穿過更厚的空氣，藍光散走，暖色就特別漂亮。',
    ],
  },
  {
    short: [
      '影が動くのは、光と物の位置が変わるから。影自身が歩くわけではないよ。',
      'お湯が泡立つのは、水が水蒸気になって泡が上がっていくから。',
      'こだまは音が壁に当たって戻ってくること。広い場所だとよく聞こえるよ。',
    ],
    medium: [
      '虹は太陽の光が雨粒の中で折れたり跳ねたりして、色に分かれて見える。太陽を背にして雨が前にあると見つけやすいよ。',
      '植物が光のほうへ伸びるのは、影側が少し速く伸びるから。場所を選んでいるわけじゃなく、伸びる速さが違うんだ。',
    ],
    long: [
      '空が青いのはなぜ？太陽の光は白く見えても、いろんな色が混ざっている。空気の粒は波長の短い青い光をよく散らすから、見上げると青いんだ。夕方は光が厚い空気を通って青が散り、暖かい色がきれいに残るよ。',
    ],
  },
  {
    short: [
      'A shadow moves because the light or the object moved, not because the shadow can walk.',
      'Bubbles rise in boiling water because some water turns into steam.',
      'An echo is sound bouncing back from a wall, so open places make it easier to hear.',
    ],
    medium: [
      'A rainbow appears when sunlight bends and reflects inside raindrops and splits into colours. You see it best with the sun behind you and rain in front.',
      'A plant leans toward light because the shaded side grows a little faster, so the stem curves. It is not choosing a spot; the growth speeds differ.',
    ],
    long: [
      'Why is the sky blue? Sunlight looks white, but it holds many colours. Tiny bits of air scatter short blue wavelengths the most, so blue reaches your eyes from all around. At sunset the light travels through more air, much of the blue scatters away, and warm colours take over.',
    ],
  },
);

const RECIPE = L(
  {
    short: [
      '番茄炒蛋：蛋炒到半熟，落番茄同少少鹽，炒到出汁就食得，撈飯一流！',
      '熱水浸燕麥，加香蕉片同少少蜜糖，三分鐘搞掂早餐。',
      '青瓜拍碎，加醋同麻油拌勻，清爽到可以食兩碗飯。',
    ],
    medium: [
      '隔夜飯炒飯：鑊熱落蛋炒散，再落飯同蔥花，最後少少豉油，炒到粒粒分明就上碟！',
      '暖胃味噌湯：熱水調開味噌，加豆腐粒同蔥花，想豐富啲加隻蛋花，五分鐘飲得。',
    ],
    long: [
      '今晚試吓一鍋簡單蔬菜意粉：水滾落意粉，同時用少少油炒香蒜片、番茄仔同菠菜。意粉瀝乾拌入鑊，加鹽、胡椒同一匙煮麵水，上碟前灑啲芝士碎。材料少、半個鐘內完成，熱辣辣食最開心。',
    ],
  },
  {
    short: [
      '番茄炒蛋：蛋炒到半熟，下番茄和少許鹽，炒到出汁就能上桌，拌飯一流！',
      '熱水泡燕麥，加香蕉片和少許蜂蜜，三分鐘搞定早餐。',
      '黃瓜拍碎，加醋和麻油拌勻，清爽到可以吃兩碗飯。',
    ],
    medium: [
      '隔夜飯炒飯：鍋熱下蛋炒散，再下飯和蔥花，最後少許醬油，炒到粒粒分明就上碟！',
      '暖胃味噌湯：熱水調開味噌，加豆腐丁和蔥花，想豐富一點加個蛋花，五分鐘就能喝。',
    ],
    long: [
      '今晚試試一鍋簡單蔬菜義大利麵：水滾下麵，同時用少許油炒香蒜片、小番茄和菠菜。麵瀝乾拌進鍋裡，加鹽、胡椒和一匙煮麵水，上碟前撒點起司碎。材料少、半小時內完成，熱騰騰吃最開心。',
    ],
  },
  {
    short: [
      'トマトと卵の炒めもの。卵を半熟で止め、トマトと塩を少し入れて、汁が出たら完成。ごはんに最高！',
      'オートミールをお湯で戻し、バナナをのせてはちみつを少々。三分で朝ごはん。',
      'きゅうりをたたいて、酢とごま油で和えるだけ。さっぱりおいしい！',
    ],
    medium: [
      '残りごはんのチャーハン。卵を炒めてからごはんとねぎ、最後にしょうゆを少し。粒がぱらっとしたら出来上がり！',
      'あったかみそ汁。お湯にみそを溶き、豆腐とねぎを入れて、卵を落とせば五分で完成。',
    ],
    long: [
      '今夜は簡単な野菜パスタを作ろう。湯を沸かして麺をゆでつつ、にんにく、ミニトマト、ほうれん草を少しの油で炒める。麺を合わせて塩、こしょう、ゆで汁をひとさじ。仕上げにチーズをぱらり。材料は少なく、三十分以内でほかほかのごちそう。',
    ],
  },
  {
    short: [
      'Tomato egg stir-fry: scramble eggs until just set, add tomato and a pinch of salt, and stop when the juices appear. Great over rice!',
      'Soak oats in hot water, add banana slices and a little honey — breakfast in three minutes.',
      'Smash cucumber, toss with vinegar and sesame oil, and enjoy a crunchy little side.',
    ],
    medium: [
      'Fried leftover rice: heat the pan, scramble an egg, add rice and spring onion, then finish with a little soy sauce. Stir until every grain shines!',
      'Cozy miso soup: stir miso into hot water, add tofu cubes and spring onion, and swirl in a beaten egg for a five-minute bowl.',
    ],
    long: [
      'Tonight, try a pot of easy vegetable pasta: boil the pasta while you soften garlic, cherry tomatoes, and spinach in a little oil. Toss the drained pasta in the pan with salt, pepper, and a spoon of cooking water, then shower with grated cheese. Few ingredients, done in half an hour, best eaten steaming hot.',
    ],
  },
);

const TRIP = L(
  {
    short: [
      '附近公園行一圈，睇吓樹同長椅，二十分鐘就夠，返嚟個人鬆晒！',
      '去碼頭吹吓海風，唔使坐船，企喺岸邊睇吓浪都已經好治癒。',
      '夜晚去街市附近行個圈，買杯熱飲，慢慢散步返屋企。',
    ],
    medium: [
      '週末可以去圖書館隔離嗰條安靜街，行半個鐘，再搵間小店坐低飲杯嘢。唔使排行程表，攰就停。',
      '如果天氣好，帶樽水去海邊或者河邊步道，影兩張相，坐低聽水聲，已經係一個好好嘅小旅行。',
    ],
    long: [
      '一個輕鬆半日遊可以咁排：早上搭車去附近一個你未行過嘅社區，先喺公園坐十分鐘，再入間書店或者小店睇吓，中午食碗熱湯麵，下午沿同一條路慢慢行返車站。唔使趕景點，重點係換吓空氣、帶啲新靈感返屋企。',
    ],
  },
  {
    short: [
      '附近公園走一圈，看看樹和長椅，二十分鐘就夠，回來整個人輕鬆多了！',
      '去碼頭吹吹海風，不必坐船，站在岸邊看看浪就很療癒。',
      '晚上到街市附近逛逛，買杯熱飲，慢慢散步回家。',
    ],
    medium: [
      '週末可以去圖書館旁邊那條安靜的街，走半小時，再找間小店坐下喝杯東西。不必排行程表，累了就停。',
      '如果天氣好，帶瓶水去海邊或河邊步道，拍兩張照片，坐下聽水聲，已經是一趟很棒的小旅行。',
    ],
    long: [
      '一個輕鬆半日遊可以這樣排：早上搭車去附近一個你沒走過的社區，先在公園坐十分鐘，再進書店或小店看看，中午來碗熱湯麵，下午沿同一條路慢慢走回車站。不必趕景點，重點是換換空氣、帶點新靈感回家。',
    ],
  },
  {
    short: [
      '近くの公園を一周して、木とベンチを眺める。二十分で十分、帰り道はなんだか軽やか。',
      '波止場で潮風に当たろう。船に乗らなくても、岸に立つだけで癒やされるよ。',
      '夜は商店街の近くをぶらぶら。温かい飲み物を買って、ゆっくり帰ろう。',
    ],
    medium: [
      '週末は図書館の横の静かな道を三十分歩いて、小さな店で一休み。予定表はいらないよ、疲れたら止まればいい。',
      '天気がよければ、お水を持って海辺か川沿いへ。写真を二枚撮って、水の音を聞きながら座るだけで小さな旅になる。',
    ],
    long: [
      'ゆるい半日のおでかけなら：朝いちばんにまだ歩いたことのない近所へ行く。まず公園で十分座り、本屋か小さな店をのぞいて、お昼は熱い麺を一碗。午後は同じ道をゆっくり駅まで戻ろう。名所を急がなくていい、空気を変えて新しいひらめきを持ち帰るのが目的。',
    ],
  },
  {
    short: [
      'Walk one loop of a nearby park and look at the trees and benches. Twenty minutes is enough to feel lighter.',
      'Go to the pier for some sea breeze. No boat needed — just stand by the water and watch the waves.',
      'In the evening, wander near the market, grab a warm drink, and stroll home slowly.',
    ],
    medium: [
      'This weekend, walk a quiet street beside a library for half an hour, then sit in a small shop with a drink. No timetable needed. Stop when you are tired.',
      'If the weather is kind, take water to a seaside or riverside path. Snap two photos, sit and listen to the water — that is already a lovely little trip.',
    ],
    long: [
      'A light half-day outing: ride to a nearby neighbourhood you have not walked, sit in a park for ten minutes, peek into a bookshop or small studio, eat a bowl of hot noodles, then wander the same way back to the station. No rushing famous spots — just fresh air and a little inspiration to bring home.',
    ],
  },
);

const TOPIC_FACTS_ANIMAL = L(
  {
    short: ['八爪魚有三個心臟，血液仲係藍色㗎，認真神奇。'],
    medium: ['蜜蜂搵到好花，會返巢跳「八字舞」通知同伴方向同距離，真係跳舞都帶資訊。'],
    long: ['樹懶一星期只落樹一次左右，多數係為咗去廁所。佢哋動作慢，消化都慢，所以食一餐葉要慢慢消化好耐。睇起來懶洋洋，其實身體有自己嘅節奏。'],
  },
  {
    short: ['章魚有三個心臟，血液還是藍色的，超級神奇。'],
    medium: ['蜜蜂找到好花，會回巢跳「八字舞」告訴同伴方向和距離，連跳舞都在傳訊息。'],
    long: ['樹懶一星期大約只下樹一次，多半是為了上廁所。牠們動作慢，消化也慢，吃一餐葉子要慢慢消化很久。看起來懶洋洋，其實身體有自己的節奏。'],
  },
  {
    short: ['タコには心臓が三つあって、血は青いんだって。びっくり！'],
    medium: ['ミツバチはいい花を見つけると、巣に戻って八の字ダンスで方角と距離を伝えるんだ。'],
    long: ['ナマケモノは一週間に一度くらいしか木を下りません。ほとんどはトイレのため。動きも消化もゆっくりで、葉っぱ一食を時間をかけて楽しむマイペースな暮らし。'],
  },
  {
    short: ['An octopus has three hearts and blue blood. Talk about overachieving!'],
    medium: ['A honeybee that finds good flowers goes home and does a waggle dance to show the direction and distance. Dancing with directions!'],
    long: ['A sloth climbs down from the trees about once a week, mostly for a bathroom break. Slow moves, slow digestion, and a very relaxed schedule.'],
  },
);

const TOPIC_FACTS_SPACE = L(
  {
    short: ['金星自轉一圈要二百四十幾個地球日，但公轉太陽一年都唔使——一日長過一年！'],
    medium: ['月球表面有好多隕石坑，因為冇空氣同風雨，腳印同痕跡可以留低好耐。人類登月啲腳印，可能仲喺度。'],
    long: ['土星密度比水仲低，如果有一個夠大嘅浴缸，佢理論上可以浮喺水面。當然真實土星係氣體巨行星，冇硬地可以站，但諗吓都覺得畫面好搞笑。'],
  },
  {
    short: ['金星自轉一圈要兩百多個地球日，但繞太陽一圈不到一年——一天比一年還長！'],
    medium: ['月球表面有很多隕石坑，因為沒有空氣和風雨，腳印和痕跡可以保留很久。人類登月的腳印，可能還在那裡。'],
    long: ['土星密度比水還低，如果有一個夠大的浴缸，它理論上可以浮在水面上。當然真實的土星是氣體巨行星，沒有硬地可以站，但想想那畫面就很好笑。'],
  },
  {
    short: ['金星は自転に地球時間で二百四十日以上かかるのに、太陽の周りは一年かからない。一日が一年より長いの！'],
    medium: ['月の表面にはクレーターがたくさん。空気も風も雨もないから、足あとが長く残るんだ。人類が月に置いた足あとも、まだあるかもしれないね。'],
    long: ['土星は水より密度が低いので、巨大な浴槽があれば浮かぶはず。もちろん本当はガス惑星で立つ地面はないけれど、想像するとちょっと笑えるね。'],
  },
  {
    short: ['Venus spins so slowly that one day there lasts longer than its whole year. What a strange calendar!'],
    medium: ['The moon has no wind or rain to erase footprints, so marks can stay for ages. The Apollo footprints might still be sitting there.'],
    long: ['Saturn is less dense than water, so in a giant enough bathtub it would float. It is a gas giant with nothing solid to stand on, but the picture is delightful.'],
  },
);

const TOPIC_FACTS_FOOD = L(
  {
    short: ['蜜糖唔易變壞，因為水分少又偏酸，細菌好難繁殖。古埃及人都識用佢保存食物。'],
    medium: ['香蕉喺植物學上其實係漿果，同藍莓、番茄係親戚；反而士多啤梨唔算真正漿果。你今日食咗「莓」未？'],
    long: ['朱古力嘅原料可可豆，以前喺中美洲仲做過貨幣，有人用可可豆找數。後來歐洲人加糖同奶，先變成今日咁甜嘅口味。你食緊朱古力嗰陣，其實食緊幾千年歷史。'],
  },
  {
    short: ['蜂蜜不容易壞，因為水分少又偏酸，細菌很難繁殖。古埃及人早就會用它保存食物。'],
    medium: ['香蕉在植物學上其實是漿果，和藍莓、番茄是親戚；反而草莓不算真正的漿果。你今天吃到「莓」了嗎？'],
    long: ['巧克力的原料可可豆，以前在中美洲還當過貨幣，有人用可可豆付帳。後來歐洲人加糖和牛奶，才變成今天這麼甜的口味。你吃巧克力的時候，其實在吃幾千年歷史。'],
  },
  {
    short: ['はちみつは水分が少なく酸性だから、腐りにくい。古代エジプトでも保存に使われていたんだ。'],
    medium: ['バナナは植物学的にはベリーの仲間。ブルーベリーやトマトと親戚で、イチゴは厳密にはベリーじゃないんだ。'],
    long: ['チョコレートの原料カカオ豆は、昔の中米でお金として使われたこともあったんだ。ヨーロッパで砂糖とミルクが加わって、今の甘いチョコに。一口で歴史を味わえるね。'],
  },
  {
    short: ['Honey barely spoils: it is low in water and a little acidic, so bacteria struggle. Ancient Egyptians used it to keep food.'],
    medium: ['A banana is botanically a berry, cousin to blueberries and tomatoes, while a strawberry is not a true berry. Fruit family trees are wild.'],
    long: ['Cocoa beans were once used as money in parts of Central America. Later, adding sugar and milk turned them into the chocolate we know. Every square has centuries in it.'],
  },
);

const TOPIC_SCIENCE_WATER = L(
  {
    short: ['水滾到一百度會變蒸氣；但喺高山氣壓低，九十度左右就滾，所以煮嘢要耐啲。'],
    medium: ['水黽可以企喺水面，靠嘅係表面張力：水分子互相拉住，形成一層有彈性嘅「面」。你細力放條針都可以浮。'],
    long: ['冰係固體，但佢嘅分子排列得比液態水疏，所以結冰會「發脹」，密度變低就浮喺水面。冬天湖面結冰好似蓋咗張被，下面仲保持液態，魚同植物先可以捱過寒冬。下次見到冰浮喺杯水，可以諗吓呢個小小奇蹟。'],
  },
  {
    short: ['水滾到一百度會變蒸氣；但在高山氣壓低，九十度左右就滾，所以煮東西要久一點。'],
    medium: ['水黽能站在水面，靠的是表面張力：水分子互相拉住，形成一層有彈性的「面」。輕輕放一根針也能浮起來。'],
    long: ['冰是固體，但它的分子排列比液態水疏，所以結冰會「膨脹」，密度變低就浮在水面。冬天湖面結冰像蓋了一層被子，下面仍保持液態，魚和植物才能度過寒冬。下次看到冰浮在杯水裡，可以想想這個小小奇蹟。'],
  },
  {
    short: ['水はふつう百度で沸騰するけど、高い山では気圧が低くて九十度くらいで沸くんだ。だから調理に少し時間がかかるよ。'],
    medium: ['アメンボが水面に立てるのは表面張力のおかげ。水の分子が引き合って、弾力のある膜みたいになっているんだ。'],
    long: ['氷は固体なのに、水より分子の並びがゆるいので体積が増えて密度が小さくなり、水に浮く。冬の湖は表面が氷のふとんをかぶって、下は液体のまま。魚や植物が寒さを越えられるんだ。コップの氷を見たら思い出してね。'],
  },
  {
    short: ['Water boils at 100°C at sea level, but high up the air pressure is lower, so it boils nearer 90°C.'],
    medium: ['A water strider stands on water because surface tension pulls water molecules into a stretchy skin. A needle can float on it too.'],
    long: ['Ice floats because its molecules line up more loosely than liquid water, so it takes up more space. A frozen lake wears an icy blanket while liquid water stays underneath for fish and plants. Next time an ice cube bobs in your glass, remember that little trick.'],
  },
);

const TOPIC_SCIENCE_SKY = L(
  {
    short: ['天空藍色唔係因為反光，而係藍光被空氣分子散射得最勁，所以周圍都見到藍。'],
    medium: ['彩虹總係成個圓形，但地平線以下嗰半截被地球遮住，所以我哋通常只見到拱橋。坐飛機有時會見到完整彩虹圈！'],
    long: ['點解行雷之前會先見到閃電？因為光跑得快過聲音好多。光一秒可以繞地球七圈半，而聲音喺空氣每秒只係行大約三百四十米。下次見到閃電，試吓數秒：三秒大約一公里，就可以估到雷聲有幾遠。'],
  },
  {
    short: ['天空藍色不是因為反光，而是藍光被空氣分子散射得最厲害，所以四周都看見藍。'],
    medium: ['彩虹其實總是完整的圓形，但地平線以下那半截被地球擋住，所以我們通常只看到拱橋。坐飛機有時能看見完整的彩虹圓環！'],
    long: ['為什麼打雷前會先看到閃電？因為光跑得比聲音快得多。光一秒可以繞地球七圈半，而聲音在空氣中每秒只走大約三百四十米。下次看到閃電，試著數秒：三秒大約一公里，就能估算雷聲有多遠。'],
  },
  {
    short: ['空が青いのは、青い光が空気の粒によって一番強く散らばるから。周り中が青く見えるんだ。'],
    medium: ['虹は実はいつも丸い輪。でも地面より下の半分は地球に隠れるから、ふだんはアーチに見えるんだ。飛行機から見えると丸い虹に出会えることも。'],
    long: ['雷の前に光が見えるのは、光のほうが音よりずっと速いから。光は一秒で地球を七周半、音は空気中を秒速およそ三百四十メートル。稲妻を見たら数を数えてみて。三秒で約一キロ、雷までの距離がだいたい分かるよ。'],
  },
  {
    short: ['The sky looks blue because air scatters short blue light the most, so blue reaches your eyes from every direction.'],
    medium: ['A rainbow is actually a full circle. The bottom half hides below the horizon, which is why we usually see an arch. From a plane, you can sometimes spot the whole ring.'],
    long: ['Lightning shows up before thunder because light races far ahead of sound. Light could circle Earth seven and a half times in a second, while sound covers about 340 metres per second in air. Next flash, count the seconds: three seconds is roughly one kilometre away.'],
  },
);

const TOPIC_SCIENCE_ANIMALS = L(
  {
    short: ['蜜蜂跳「八字舞」係為咗話俾同伴知花喺邊，方向同距離都編碼喺舞步入面。'],
    medium: ['蝙蝠喺黑媽媽嘅山洞搵路，靠回聲定位：發出聲音，再聽反彈返嚟嘅回音，就能畫出周圍嘅立體地圖。'],
    long: ['海豚瞓覺嗰陣會「半邊腦」休息，另一邊保持清醒，等佢哋可以定時浮上水面呼吸。過一陣再輪流換邊，所以佢哋好似永遠都未完全熄機。大海入面要時刻留意環境，連瞓覺都要聰明。'],
  },
  {
    short: ['蜜蜂跳「八字舞」是為了告訴同伴花在哪裡，方向和距離都編碼在舞步裡。'],
    medium: ['蝙蝠在漆黑的山洞裡找路，靠的是回聲定位：發出聲音，再聽反彈回來的回音，就能畫出周圍的立體地圖。'],
    long: ['海豚睡覺時會讓「半邊腦」休息，另一邊保持清醒，好讓牠們能定時浮上水面呼吸。過一會兒再輪流換邊，所以牠們好像從來沒有完全關機。在大海裡要時刻留意環境，連睡覺都得聰明。'],
  },
  {
    short: ['ミツバチの八の字ダンスは、花の場所を仲間に伝える暗号。方角と距離が踊りに込められているんだ。'],
    medium: ['コウモリは真っ暗な洞くつでも迷わない。声を出して跳ね返る音を聞き、周りの立体地図をつくる「反響定位」を使っているんだ。'],
    long: ['イルカは眠るとき、脳の半分ずつ交代で休む。もう半分は起きていて、時々水面に上がって呼吸できるようにしているんだ。海の中で安心して眠るための、賢い工夫だね。'],
  },
  {
    short: ['A honeybee’s waggle dance encodes the direction and distance of flowers for its hive mates. Tiny map, no words.'],
    medium: ['Bats find their way in pitch-black caves by echolocation: send out a sound, listen for the echo, and build a 3D map of the space.'],
    long: ['Dolphins sleep one half of the brain at a time. The other half stays awake so they can surface to breathe, then they swap. Clever way to rest while always keeping one eye on the sea.'],
  },
);

const TOPIC_TIP_SELFCARE = L(
  {
    short: ['唞氣三下：吸四拍、停兩拍、呼六拍，肩膀自然鬆晒。'],
    medium: ['今日試吓俾自己五分鐘：飲啖溫水、望吓窗外，唔好趁機檢查訊息。休息都係正經事。'],
    long: ['今晚為自己安排一個「慢落嚟」時段：較暗盞燈，沖杯熱飲，將手機放遠少少。可以寫低今日一件做得好嘅事，哪怕好細粒。你唔使時時刻刻都咁有效率，照顧好自己先有力氣行更遠。'],
  },
  {
    short: ['深呼吸三次：吸四拍、停兩拍、呼六拍，肩膀自然鬆開。'],
    medium: ['今天試著給自己五分鐘：喝口溫水、看看窗外，不要順便檢查訊息。休息也是正經事。'],
    long: ['今晚為自己安排一個「慢下來」時段：調暗一盞燈，泡杯熱飲，把手機放遠一點。可以寫下今天一件做得好的事，哪怕很小。你不用時時刻刻都那麼有效率，照顧好自己才有力氣走更遠。'],
  },
  {
    short: ['四つ数えて吸って、二つ止めて、六つで吐く。三回で肩がふっと軽くなるよ。'],
    medium: ['今日は五分だけ自分のために。温かいお水を一口飲んで、窓の外を眺めて、ついでにスマホは見ない。休むのも大事な予定だよ。'],
    long: ['今夜は「ゆっくり時間」をつくってあげて。灯りを少し落として、温かい飲み物を用意して、スマホは少し遠くへ。今日できたことを小さなことでも一つメモしてみて。いつも効率よくいなくていいんだよ。'],
  },
  {
    short: ['Breathe in for four, hold for two, out for six. Three rounds and your shoulders drop.'],
    medium: ['Give yourself five minutes today: sip something warm, look out the window, and do not check your messages just yet. Rest counts as a real plan.'],
    long: ['Tonight, make yourself a slow-down slot: dim one light, make a warm drink, and put your phone a little further away. Jot down one thing you did well today, even a tiny one. You do not have to be efficient every single hour; caring for yourself is what keeps you going.'],
  },
);

const TOPIC_TIP_PRODUCTIVITY = L(
  {
    short: ['最難嗰件事，擺喺精神最好嗰半個鐘做，其餘時間會輕鬆好多。'],
    medium: ['開工前先寫低「今日只做三件事」，做完一件就畫一個大剔。清單短啲，反而更想完成。'],
    long: ['試吓「二十五分鐘專注、五分鐘起身」嘅節奏：開始前將手機反轉放遠，枱面只留一支筆同一杯水。做完一輪就企起身伸個懶腰，讚自己一句。四輪之後休息長少少，你會發現時間原來可以好聽話。'],
  },
  {
    short: ['最難的那件事，放在精神最好的半小時做，其他時間會輕鬆很多。'],
    medium: ['開工前先寫下「今天只做三件事」，做完一件就畫一個大勾。清單短一點，反而更想完成。'],
    long: ['試試「二十五分鐘專注、五分鐘起身」的節奏：開始前把手機翻面放遠，桌上只留一支筆和一杯水。做完一輪就站起來伸個懶腰，誇自己一句。四輪之後休息久一點，你會發現時間原來可以很聽話。'],
  },
  {
    short: ['いちばん大変な用事は、頭がすっきりしている三十分に先にやる。あとがぐっと楽になるよ。'],
    medium: ['始める前に「今日やることは三つだけ」とメモして、終わったら大きなチェックを一つ。短いリストのほうがやる気が出るんだ。'],
    long: ['「二十五分集中、五分休憩」のリズムを試してみて。始める前にスマホを伏せて遠くへ置き、机にはペンとお水だけ。一巡したら立ち上がって伸びをして、自分をほめよう。四巡したら長めに休む。時間は意外と味方になってくれるよ。'],
  },
  {
    short: ['Do the hardest task in your sharpest half hour first. The rest of the day gets lighter.'],
    medium: ['Before you start, write “only three things today,” then draw one big tick when each is done. A shorter list makes finishing feel closer.'],
    long: ['Try a twenty-five-minute focus, five-minute stretch rhythm: flip your phone face down and away, and leave only a pen and water on the desk. After each round, stand up, stretch, and give yourself one kind word. Take a longer break after four rounds — time turns out to be a friendly teammate.'],
  },
);

const TOPIC_POEM_FRIENDSHIP = L(
  {
    short: ['一杯熱茶分兩半，今晚嘅風，我哋一齊擋。'],
    medium: ['你講一半，我聽一半。路有幾長唔緊要。轉角有燈，回頭有我。'],
    long: ['友情好似一把遮：天晴嗰陣收埋喺袋，唔多覺眼；一落雨，你就會記得佢一直喺度。多謝你今日願意同我行一段，下次落雨，換我幫你撐遮。'],
  },
  {
    short: ['一杯熱茶分兩半，今晚的風，我們一起擋。'],
    medium: ['你說一半，我聽一半。路有多長不要緊。轉角有燈，回頭有我。'],
    long: ['友情像一把傘：天晴時收在袋裡，不太起眼；一下雨，你就會記得它一直都在。謝謝你今天願意陪我走一段，下次下雨，換我替你撐傘。'],
  },
  {
    short: ['温かいお茶を半分こ。今夜の風は、ふたりで並んで受けるね。'],
    medium: ['きみが半分話して、わたしが半分聞く。道がどれだけ長くても。角に灯り、振り返ればわたしがいるよ。'],
    long: ['友情は傘みたい。晴れの日はかばんの中で目立たないけれど、雨が降るとずっとそこにいてくれたと気づく。今日一緒に歩いてくれてありがとう。次に雨が降ったら、こんどはわたしが傘をさすね。'],
  },
  {
    short: ['One warm tea split in two — tonight’s breeze is lighter side by side.'],
    medium: ['You say half, I listen to half. However long the road, there is a lamp round the corner and me when you look back.'],
    long: ['Friendship is like an umbrella: folded away on sunny days, easy to forget, then exactly what you need when the rain starts. Thanks for walking with me today. Next rain, I’ll hold the umbrella.'],
  },
);

const TOPIC_EAT_DESSERT = L(
  {
    short: ['一齊食甜品！你揀先：暖笠笠嘅湯圓，定冰凍嘅雪糕？'],
    medium: ['甜品時間到！我建議一啖雪糕、一啖你最愛嘅餅，甜味會加倍。你今日想食咩口味？'],
    long: ['今晚甜品就食得開心啲：先分好一人一匙，慢慢試第一啖，講吓今日最甜嘅一件事。食完記得飲啖水，唔使一次食晒，留返少少聽日再期待。你揀咩甜品？'],
  },
  {
    short: ['一起吃甜點！你先選：暖暖的湯圓，還是冰冰的冰淇淋？'],
    medium: ['甜點時間到！我建議一口冰淇淋、一口你最愛的餅乾，甜味會加倍。你今天想吃什麼口味？'],
    long: ['今晚的甜點就吃得開心一點：先分好一人一匙，慢慢試第一口，說說今天最甜的一件事。吃完記得喝口水，不用一次吃完，留一點明天再期待。你選什麼甜點？'],
  },
  {
    short: ['甘いもの一緒に食べよう！温かいお団子と冷たいアイス、先にどっちにする？'],
    medium: ['デザートタイム！アイスを一口、好きなクッキーを一口って交互に食べると、甘さが倍楽しめるよ。今日は何味がいい？'],
    long: ['今夜のデザートは楽しくいこう。まずスプーンを二人に一本ずつ、ゆっくり一口目を味わって、今日いちばん甘かった出来事を話してね。食べたあとはお水を一口。全部食べずに少し残して、明日の楽しみにしてもいいよ。何のデザートにする？'],
  },
  {
    short: ['Something sweet together! You pick first: warm tangyuan or cold ice cream?'],
    medium: ['Dessert time! Try one spoon of ice cream, then one bite of your favourite cookie — the sweetness doubles. What flavour are you in the mood for?'],
    long: ['Let’s make tonight’s dessert a happy little ritual: one spoon each, a slow first taste, and one sweet story from today. Sip some water after, and it is fine to save a bite for tomorrow. What treat are you choosing?'],
  },
);

const TOPIC_PIANO_BRIGHT = L(
  {
    short: ['好，彈首蹦蹦跳嘅小曲俾你！啲音好似陽光跳上窗台。'],
    medium: ['換個明亮心情！我彈一串輕快音符，好似落雨天突然出太陽，你想跟住拍手嗎？'],
    long: ['呢首係「晴天散步」：開頭彈跳彈跳，中段轉個小圈，結尾叮一聲收尾。聽到想笑就笑啦，開心先係重點！'],
  },
  {
    short: ['好，彈首蹦蹦跳的小曲給你！音符像陽光跳上窗台。'],
    medium: ['換個明亮心情！我彈一串輕快音符，好像雨天突然出太陽，你想跟著拍手嗎？'],
    long: ['這首是「晴天散步」：開頭跳呀跳，中段轉個小圈，結尾叮一聲收尾。聽到想笑就笑吧，開心才是重點！'],
  },
  {
    short: ['よし、はずむような明るい曲を弾くね。音符が窓辺に踊る日差しみたい。'],
    medium: ['明るい気分に切り替えよう！雨の日に急に晴れたみたいな軽い音を弾くよ。手拍子してみる？'],
    long: ['これは「晴れのさんぽ」。最初はぴょんぴょん、真ん中でくるっと回って、最後はちりんと締めくくる。笑いたくなったら笑ってね、楽しいが一番！'],
  },
  {
    short: ['Okay, a bouncy bright tune for you! The notes are skipping across the windowsill.'],
    medium: ['Switching to sunshine mode! A string of lively notes, like the sun bursting out mid-rain. Want to clap along?'],
    long: ['This one is called “Sunny Stroll”: skip, skip at the start, a little spin in the middle, then a bright ding to finish. If it makes you smile, let it!'],
  },
);

const TOPIC_VIOLIN_LIVELY = L(
  {
    short: ['好，換個活潑心情！小提琴跳起舞嚟，好似一隻雀仔跳過窗台。'],
    medium: ['聽吓呢段輕快旋律：弓毛一彈一彈，音符好似喺陽光下面你追我逐。想唔想跟住搖吓頭？'],
    long: ['呢首叫「草地轉圈」：先輕快跳兩步，中段轉個大圈，尾音向上揚起好似笑聲。聽到開心就拍埋手，唔使客氣！'],
  },
  {
    short: ['好，換個活潑心情！小提琴跳起舞來，好像一隻小鳥跳過窗台。'],
    medium: ['聽聽這段輕快旋律：琴弓一彈一彈，音符好像在陽光下你追我逐。想不想跟著搖搖頭？'],
    long: ['這首叫「草地轉圈」：先輕快跳兩步，中段轉個大圈，尾音向上揚起像笑聲。聽到開心就拍手，不用客氣！'],
  },
  {
    short: ['よし、元気な気分にチェンジ！バイオリンが踊り出すよ、小鳥が窓辺を跳ねるみたいに。'],
    medium: ['軽やかな旋律を聞いてね。弓がぴょんぴょん跳ねて、音符が日差しの下で追いかけっこしてるみたい。一緒に首をゆらしてみる？'],
    long: ['これは「草原のくるり」。最初は軽く二歩、真ん中で大きく回って、最後は笑い声みたいに音が上がるよ。楽しかったら手を叩いてね！'],
  },
  {
    short: ['Lively mood, coming up! The violin starts dancing like a sparrow hopping along the windowsill.'],
    medium: ['Listen to this springy melody: the bow bounces, and the notes chase each other in the sunshine. Want to sway along?'],
    long: ['This one is “Meadow Spin”: two light hops, a big twirl in the middle, and an ending that curls upward like a laugh. Clap if it makes you happy!'],
  },
);

const BASE_LIBRARIES: Record<Exclude<CompanionLibraryId, 'joke'>, LangBank> = {
  tip: TIPS,
  funFact: FACTS,
  funScience: SCIENCE,
  poem: POEMS,
  personalTalk: PERSONAL,
  secretTalk: SECRETS,
  eat: EAT,
  jog: JOG,
  piano: PIANO,
  violin: VIOLIN,
  chat: CHAT,
  learn: LEARN,
  recipe: RECIPE,
  trip: TRIP,
};

/** J-223: append extra per-chip lines so all 10 facets have distinct answers. */
function mergeLibraryBank(bank: LangBank, extra?: LangBank): LangBank {
  if (!extra) return bank;
  const mergeLang = (lang: CompanionLang): LengthBank => ({
    short: [...bank[lang].short, ...(extra[lang]?.short ?? [])],
    medium: [...bank[lang].medium, ...(extra[lang]?.medium ?? [])],
    long: [...bank[lang].long, ...(extra[lang]?.long ?? [])],
  });
  return { yue: mergeLang('yue'), zh: mergeLang('zh'), ja: mergeLang('ja'), en: mergeLang('en') };
}

const LIBRARIES: Record<Exclude<CompanionLibraryId, 'joke'>, LangBank> = {
  tip: mergeLibraryBank(TIPS, PHASE_EXTRA_LIBRARY.tip),
  funFact: mergeLibraryBank(FACTS, PHASE_EXTRA_LIBRARY.funFact),
  funScience: mergeLibraryBank(SCIENCE, PHASE_EXTRA_LIBRARY.funScience),
  poem: mergeLibraryBank(POEMS, PHASE_EXTRA_LIBRARY.poem),
  personalTalk: mergeLibraryBank(PERSONAL, PHASE_EXTRA_LIBRARY.personalTalk),
  secretTalk: mergeLibraryBank(SECRETS, PHASE_EXTRA_LIBRARY.secretTalk),
  eat: mergeLibraryBank(EAT, PHASE_EXTRA_LIBRARY.eat),
  jog: mergeLibraryBank(JOG, PHASE_EXTRA_LIBRARY.jog),
  piano: mergeLibraryBank(PIANO, PHASE_EXTRA_LIBRARY.piano),
  violin: mergeLibraryBank(VIOLIN, PHASE_EXTRA_LIBRARY.violin),
  chat: mergeLibraryBank(CHAT, PHASE_EXTRA_LIBRARY.chat),
  learn: mergeLibraryBank(LEARN, PHASE_EXTRA_LIBRARY.learn),
  recipe: mergeLibraryBank(RECIPE, PHASE_EXTRA_LIBRARY.recipe),
  trip: mergeLibraryBank(TRIP, PHASE_EXTRA_LIBRARY.trip),
};

type TopicRule = { re: RegExp; bank: LangBank };

const TOPIC_BANKS: Partial<Record<Exclude<CompanionLibraryId, 'joke'>, readonly TopicRule[]>> = {
  tip: [
    { re: /效率|生产性|生産性|productivity/i, bank: TOPIC_TIP_PRODUCTIVITY },
    { re: /自我照顧|自我照顾|self-care|セルフケア|溫柔|温柔|kind everyday|やさしい|gentle/i, bank: TOPIC_TIP_SELFCARE },
  ],
  funFact: [
    { re: /動物|动物|animal|生き物|どうぶつ|変な動物|weird animal/i, bank: TOPIC_FACTS_ANIMAL },
    { re: /太空|宇宙|space|惑星|planet/i, bank: TOPIC_FACTS_SPACE },
    { re: /食物|food|食べ物|零食|料理|食べ物の豆知識/i, bank: TOPIC_FACTS_FOOD },
  ],
  funScience: [
    { re: /水|water|氷|ice|お湯|雨/i, bank: TOPIC_SCIENCE_WATER },
    { re: /天空|空|sky|雲|cloud|rainbow|彩虹|虹|夕焼|sunset/i, bank: TOPIC_SCIENCE_SKY },
    { re: /動物|动物|animal|生き物|どうぶつ|昆虫|鳥|魚/i, bank: TOPIC_SCIENCE_ANIMALS },
  ],
  poem: [
    { re: /友情|友誼|友谊|friend|仲間|友達/i, bank: TOPIC_POEM_FRIENDSHIP },
  ],
  eat: [
    { re: /甜|dessert|甘い|スイーツ|sweet/i, bank: TOPIC_EAT_DESSERT },
  ],
  piano: [
    { re: /輕快|轻快|活潑|活泼|bright|upbeat|lively|cheerful|明るい|元気/i, bank: TOPIC_PIANO_BRIGHT },
  ],
  violin: [
    { re: /活潑|活泼|lively|bright|upbeat|cheerful|明るい|元気/i, bank: TOPIC_VIOLIN_LIVELY },
  ],
};

export function asCompanionLang(lang?: string): CompanionLang {
  if (lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en') return lang;
  return 'yue';
}

function serveLine(line: string, lang: CompanionLang): string {
  // Both 繁體中文 and 廣東話 library lines render in Traditional script.
  return lang === 'zh' || lang === 'yue' ? fitAssistantReply(line, 'zh') : line;
}

function bankFor(
  id: Exclude<CompanionLibraryId, 'joke'>,
  lang: CompanionLang,
  userText: string,
): LengthBank {
  const rules = TOPIC_BANKS[id];
  if (rules) {
    for (const rule of rules) {
      if (rule.re.test(userText)) return rule.bank[lang];
    }
  }
  return LIBRARIES[id][lang];
}

export function pickCompanionLibraryLine(
  id: Exclude<CompanionLibraryId, 'joke'>,
  lang: string | undefined,
  userText: string,
  rotationIndex = 0,
  slot?: { length: LibraryLength; index: number },
): string {
  const Lng = asCompanionLang(lang);
  const length = slot?.length ?? resolveLibraryLength(userText, rotationIndex, { rotateWhenUnspecified: true });
  const bank = bankFor(id, Lng, userText)[length];
  const pickIndex = slot ? slot.index : Math.abs(rotationIndex);
  const line = bank[pickIndex % bank.length] ?? bank[0] ?? '';
  return serveLine(line, Lng);
}

export function companionLibraryCounts(): Record<
  Exclude<CompanionLibraryId, 'joke'>,
  Record<CompanionLang, Record<LibraryLength, number>>
> {
  const out = {} as Record<
    Exclude<CompanionLibraryId, 'joke'>,
    Record<CompanionLang, Record<LibraryLength, number>>
  >;
  for (const id of Object.keys(LIBRARIES) as Array<Exclude<CompanionLibraryId, 'joke'>>) {
    out[id] = {
      yue: { short: 0, medium: 0, long: 0 },
      zh: { short: 0, medium: 0, long: 0 },
      ja: { short: 0, medium: 0, long: 0 },
      en: { short: 0, medium: 0, long: 0 },
    };
    const banks = [LIBRARIES[id], ...(TOPIC_BANKS[id]?.map((r) => r.bank) ?? [])];
    for (const bank of banks) {
      for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
        for (const length of ['short', 'medium', 'long'] as const) {
          out[id][lang][length] += bank[lang][length].length;
        }
      }
    }
  }
  return out;
}

export function companionLibraryLicense(): typeof LICENSE {
  return LICENSE;
}

export type CompanionLibraryItem = {
  id: Exclude<CompanionLibraryId, 'joke'>;
  lang: CompanionLang;
  length: LibraryLength;
  index: number;
  text: string;
  license: typeof LICENSE;
};

/** Every canned companion line, already converted the same way the product speaks it. */
export function listCompanionLibraryItems(): CompanionLibraryItem[] {
  const rows: CompanionLibraryItem[] = [];
  for (const id of Object.keys(LIBRARIES) as Array<Exclude<CompanionLibraryId, 'joke'>>) {
    const banks = [LIBRARIES[id], ...(TOPIC_BANKS[id]?.map((r) => r.bank) ?? [])];
    for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
      for (const length of ['short', 'medium', 'long'] as const) {
        let index = 0;
        for (const bank of banks) {
          for (const line of bank[lang][length]) {
            rows.push({
              id,
              lang,
              length,
              index,
              text: serveLine(line, lang),
              license: LICENSE,
            });
            index += 1;
          }
        }
      }
    }
  }
  return rows;
}

const CHIP_ASK: Record<string, CompanionLibraryId | 'story' | 'song' | 'music'> = {
  joke: 'joke',
  tip: 'tip',
  funFact: 'funFact',
  funScience: 'funScience',
  poem: 'poem',
  personalTalk: 'personalTalk',
  secretTalk: 'secretTalk',
  eat: 'eat',
  jog: 'jog',
  piano: 'piano',
  violin: 'violin',
  chat: 'chat',
  learn: 'learn',
  recipe: 'recipe',
  trip: 'trip',
  story: 'story',
};

const TEXT_ASK: Array<{ id: CompanionLibraryId; re: RegExp }> = [
  { id: 'joke', re: /笑話|笑话|ジョーク|冗談|\bjokes?\b/i },
  { id: 'tip', re: /貼士|贴士|生活ヒント|\btips?\b|self-care tip/i },
  { id: 'funFact', re: /冷知識|冷知识|豆知識|fun fact|trivia/i },
  { id: 'funScience', re: /科學趣聞|科学趣味|fun science|面白い科学/i },
  { id: 'poem', re: /小詩|小诗|一首詩|一首诗|\bpoem\b|ポエム|詩を/i },
  { id: 'personalTalk', re: /心裡話|心里话|真心話|真心话|本音を|personal talk/i },
  { id: 'secretTalk', re: /小秘密|悄悄話|悄悄话|秘密を|little secret|fun secret/i },
  { id: 'eat', re: /一齊食|一齐食|陪我食|陪我吃|一起吃|eat with me|一緒に食|ごはん一緒/i },
  { id: 'jog', re: /慢跑|一齊慢跑|一起慢跑|jogging|ジョギングしよう/i },
  { id: 'piano', re: /彈鋼琴|弹钢琴|play the piano|ピアノを弾/i },
  { id: 'violin', re: /拉小提琴|play the violin|バイオリンを弾/i },
  { id: 'recipe', re: /食譜|食谱|レシピ|\brecipe\b|今晚煮|今晚煮咩|what should i cook|cook (?:me |a )?|煮一道/i },
  { id: 'trip', re: /出遊|出游|去邊玩|去哪玩|週末去|周末去|おでかけ|outing|trip idea|where should we go|半日遊|半日游/i },
  { id: 'learn', re: /講解|讲解|教我|學吓|学一下|學習吓|学习一下|\blearn\b|explain (?:this|why|how)|教えて/i },
  { id: 'chat', re: /傾偈|倾偈|聊天|傾吓偈|聊聊天|おしゃべり|let'?s chat|casual talk|talk with me|陪我傾/i },
];

export function companionLibraryIdForAsk(
  text: string,
  demoPhaseId?: string | null,
): CompanionLibraryId | null {
  if (demoPhaseId && CHIP_ASK[demoPhaseId] && CHIP_ASK[demoPhaseId] !== 'story' && CHIP_ASK[demoPhaseId] !== 'song' && CHIP_ASK[demoPhaseId] !== 'music') {
    return CHIP_ASK[demoPhaseId] as CompanionLibraryId;
  }
  const t = text.trim();
  for (const row of TEXT_ASK) {
    if (row.re.test(t)) return row.id;
  }
  return null;
}
