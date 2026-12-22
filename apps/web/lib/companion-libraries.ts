// Local companion libraries for talking-phase chips.
// Owner 2026-12-20: story / song / music / jokes and other canned data should
// answer from a local library first, in the selected language, at the length
// the user asked for. Every item is original companion copy (license: original).

import { fitAssistantReply } from './spoken-lang';
import { resolveLibraryLength, type LibraryLength } from './library-length';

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
      '出門前睇一眼天氣，帶遮或者薄褸，就唔使半路先後悔。',
      '飲多兩啖水，個人會醒神啲。',
      '手機夜晚調靜音，瞓覺會安穩啲。',
    ],
    medium: [
      '如果成日唔記得帶鎖匙，出門前摸一次袋：電話、鎖匙、八達通。摸齊先出門，返屋企就少一次折返。',
      '做完一件小事就寫低一個剔。唔使寫成張清單，一個剔已經夠你知道自己有前進。',
    ],
    long: [
      '今晚可以試吓呢個小節奏：先用五分鐘執枱面，再開十分鐘做最重要嗰件事，最後用兩分鐘諗聽日第一件事。節奏唔使完美，只要你肯開始，第二朝就唔使由零慌起。',
    ],
  },
  {
    short: [
      '出門前看一眼天氣，帶傘或薄外套，就不用半路才後悔。',
      '多喝兩口水，人會清醒一點。',
      '晚上把手機調成靜音，睡覺會安穩一些。',
    ],
    medium: [
      '如果常常忘了帶鑰匙，出門前摸一次口袋：手機、鑰匙、交通卡。摸齊再出門，回家就少一次折返。',
      '做完一件小事就記一個勾。不用寫成整張清單，一個勾已經夠你知道自己有前進。',
    ],
    long: [
      '今晚可以試試這個小節奏：先用五分鐘整理桌面，再開十分鐘做最重要的那件事，最後用兩分鐘想明天第一件事。節奏不必完美，只要你肯開始，第二天早上就不用從零慌起來。',
    ],
  },
  {
    short: [
      '出かける前に天気を見て、傘か薄い上着を持つと安心です。',
      '水を二口飲むと、少し目が覚めます。',
      '夜はスマホを静音にすると、眠りやすくなります。',
    ],
    medium: [
      '鍵を忘れやすいなら、出る前にポケットを一度触ってください。電話、鍵、交通カード。そろってから出れば、戻りが減ります。',
      '小さな用事が終わったら、ひとつチェックを付けてください。長いリストでなくて大丈夫です。',
    ],
    long: [
      '今夜はこんなリズムを試せます。まず五分で机を片付け、次に十分だけいちばん大事なことをして、最後に二分で明日の最初の用事を思い出します。完璧でなくていい。始めれば、翌朝ゼロから慌てずに済みます。',
    ],
  },
  {
    short: [
      'Check the weather before you leave, and take an umbrella or a light layer.',
      'Drink two sips of water. It helps you feel a little more awake.',
      'Put your phone on silent at night so sleep comes more easily.',
    ],
    medium: [
      'If you often forget your keys, tap your pocket before you go: phone, keys, travel card. Leave only when all three are there.',
      'When a small task is done, mark one tick. You do not need a long list to know you moved forward.',
    ],
    long: [
      'Try this evening rhythm: five minutes to clear the table, ten minutes on the one thing that matters most, then two minutes to name tomorrow\'s first task. It does not need to be perfect. Starting is enough to make the morning less rushed.',
    ],
  },
);

const FACTS = L(
  {
    short: [
      '八達通原來可以好快咁感應，因為佢用近距離無線，唔使插線。',
      '蜜蜂採蜜，順便幫好多花傳粉。',
      '月亮自己唔發光，我哋見到嘅光係反射太陽光。',
    ],
    medium: [
      '海獺瞓覺會手拖手，免得瞓着之後畀水流沖散。呢個小動作好溫柔，亦好實際。',
      '香港好多大廈用玻璃幕牆，夏天室內會好熱，所以窗簾同冷氣都好緊要。',
    ],
    long: [
      '你知唔知樹木可以互相「幫手」？有啲樹根會連住地下菌絲網，水分同養分可以慢慢傳過去。科學家叫呢個網絡做菌根網絡。雖然樹木唔會好似人咁傾偈，但一座林入面，大家其實互相靠住。下次行山見到一排樹，可以諗吓地下可能都好熱鬧。',
    ],
  },
  {
    short: [
      '交通卡能很快感應，因為它用近距離無線，不用插線。',
      '蜜蜂採蜜時，也順便幫很多花傳粉。',
      '月亮自己不發光，我們看到的光是反射太陽光。',
    ],
    medium: [
      '海獺睡覺會手拉手，免得睡著後被水流沖散。這個小動作很溫柔，也很實際。',
      '很多大樓用玻璃幕牆，夏天室內會很熱，所以窗簾和冷氣都很重要。',
    ],
    long: [
      '你知道樹木可以互相幫忙嗎？有些樹根會連著地下菌絲網，水分和養分可以慢慢傳過去。科學家叫這個網絡做菌根網絡。雖然樹木不會像人那樣聊天，但一座林子裡，大家其實互相靠著。下次散步看到一排樹，可以想想地下可能也很熱鬧。',
    ],
  },
  {
    short: [
      '交通カードがすぐ反応するのは、近い距離の無線を使うからです。',
      'ミツバチは蜜を集めながら、花の受粉も手伝います。',
      '月は自分では光らず、太陽の光を反射して見えています。',
    ],
    medium: [
      'ラッコは眠るとき手をつなぎます。流れに離されないためです。やさしくて、ちゃんと実用的です。',
      'ガラスの多い建物は夏に暑くなりやすいので、カーテンや冷房が大切です。',
    ],
    long: [
      '木は地下で助け合えるのをご存じですか。根が菌の網とつながり、水や養分がゆっくり移ることがあります。科学者はこれを菌根ネットワークと呼びます。木は人のようには話しませんが、森の中では互いに支え合っています。並木を見たら、地面の下もにぎやかだと想像してみてください。',
    ],
  },
  {
    short: [
      'A travel card answers quickly because it uses short-range wireless, not a cable.',
      'When bees collect nectar, they also help flowers share pollen.',
      'The moon does not make its own light. We see sunlight bouncing off it.',
    ],
    medium: [
      'Sea otters hold hands while they sleep so the current does not drift them apart. It is gentle and practical.',
      'Glass towers heat up quickly in summer, which is why curtains and cool air matter so much indoors.',
    ],
    long: [
      'Did you know trees can help one another underground? Some roots join a fungal network that slowly shares water and nutrients. Scientists call it a mycorrhizal network. Trees do not chat like people, but a wood can still lean on itself. Next time you pass a row of trees, imagine the quiet traffic under the soil.',
    ],
  },
);

const SCIENCE = L(
  {
    short: [
      '水滾嗰陣冒泡，係因為水變成水蒸氣。',
      '彩虹出現，係陽光穿過水滴再分開顏色。',
      '植物向光生長，因為光幫佢哋製造養分。',
    ],
    medium: [
      '冰會浮喺水面，因為結冰之後體積變大、密度變細。冬天湖面結冰，下面嘅魚先至仲有空間游。',
      '我哋流汗係為咗散熱。汗水蒸發會帶走熱力，所以運動之後吹吓風會覺得涼。',
    ],
    long: [
      '天空點解係藍色？陽光入到大氣層，會撞到空氣分子。藍光波長較短，比較容易散開，所以我哋抬頭見到藍色。日落時陽光要穿過更厚嘅空氣，藍光散得更多，剩低橙紅色就特別明顯。下次黃昏，你可以留意吓顏色點樣慢慢轉。',
    ],
  },
  {
    short: [
      '水滾時冒泡，是因為水變成了水蒸氣。',
      '彩虹出現，是陽光穿過水滴再分開顏色。',
      '植物向光生長，因為光幫它們製造養分。',
    ],
    medium: [
      '冰會浮在水面，因為結冰後體積變大、密度變小。冬天湖面結冰，下面的魚才還有空間游。',
      '我們流汗是為了散熱。汗水蒸發會帶走熱量，所以運動之後吹吹風會覺得涼。',
    ],
    long: [
      '天空為什麼是藍色？陽光進入大氣層，會撞到空氣分子。藍光波長較短，比較容易散開，所以我們抬頭看見藍色。日落時陽光要穿過更厚的空氣，藍光散得更多，剩下的橙紅色就特別明顯。下次黃昏，你可以留意顏色怎樣慢慢轉變。',
    ],
  },
  {
    short: [
      'お湯が沸くと泡が出るのは、水が水蒸気になるからです。',
      '虹は、日光が水滴を通って色に分かれると見えます。',
      '植物が光のほうへ伸びるのは、光で養分をつくるからです。',
    ],
    medium: [
      '氷が水に浮くのは、凍ると体積が増えて密度が小さくなるからです。湖の表面が凍っても、下の魚は泳げます。',
      '汗をかくのは体を冷やすためです。汗が蒸発すると熱が逃げるので、運動のあと風に当たると涼しく感じます。',
    ],
    long: [
      '空が青いのはなぜでしょう。日光が大気に入ると空気の粒にぶつかります。青い光は波長が短く散らばりやすいので、空が青く見えます。夕焼けでは光が厚い空気を通るので青がさらに散り、赤や橙が目立ちます。夕方に色が変わる様子を見てみてください。',
    ],
  },
  {
    short: [
      'Boiling water bubbles because the water is turning into steam.',
      'A rainbow appears when sunlight passes through water drops and splits into colours.',
      'Plants grow toward light because light helps them make food.',
    ],
    medium: [
      'Ice floats because freezing makes water take up more space and become less dense. Fish can still swim under a frozen lake.',
      'We sweat to cool down. As sweat evaporates it carries heat away, which is why a breeze feels good after exercise.',
    ],
    long: [
      'Why is the sky blue? Sunlight enters the air and bumps into tiny gas molecules. Blue light has a shorter wavelength and scatters more easily, so the sky looks blue. At sunset the light travels through more air, more blue scatters away, and orange-red becomes easier to see. Next evening, watch the colours change slowly.',
    ],
  },
);

const POEMS = L(
  {
    short: ['窗邊一盞燈，夜風輕輕吹，心都靜晒。', '茶煙慢慢起，心事輕輕放低。'],
    medium: ['街燈一盞一盞亮，行人慢慢返屋企。我哋坐低聽雨，今晚唔使趕。'],
    long: ['海邊風吹過肩膊，浪聲一下一下。我哋唔使講大道理，只要並肩企一陣，今日就可以溫柔收尾。燈塔遠遠亮住，好似話：返到屋企，都仲有人等你。'],
  },
  {
    short: ['窗邊一點燈，夜風輕輕停。', '茶煙慢慢起，心事輕輕放下。'],
    medium: ['街燈一盞一盞亮，行人慢慢回家。我們坐下聽雨，今晚不用趕。'],
    long: ['海邊風吹過肩膀，浪聲一下一下。我們不必講大道理，只要並肩站一會兒，今天就可以溫柔收尾。燈塔遠遠亮著，好像在說：回到家，還有人等你。'],
  },
  {
    short: ['窓辺に小さな灯、夜風がそっと止まる。', 'お茶の湯気が立ち、心も少しゆるむ。'],
    medium: ['街灯がひとつずつともり、人はゆっくり家路につく。雨音を聞けば、今夜は急がなくていい。'],
    long: ['海辺の風が肩をなで、波がひとつずつ返す。大きな言葉はいらない。並んで立つだけで、今日はやさしく終われる。遠くの灯台が、「家には待っている人がいる」と教えているみたい。'],
  },
  {
    short: ['A small lamp by the window, and the night wind slows.', 'Tea steam rises, and a worry can sit down.'],
    medium: ['Street lamps light one by one. People walk home slowly. We sit and hear the rain. Tonight does not need to hurry.'],
    long: ['Sea wind brushes a shoulder, and the waves answer one by one. We do not need a grand speech. Standing side by side is enough to close the day kindly. A far lighthouse seems to say: someone is waiting when you get home.'],
  },
);

const PERSONAL = L(
  {
    short: ['我想同你講句心裡話：我鍾意聽你慢慢講，唔使急住講完。'],
    medium: ['心裡話時間。我鍾意聽你講日常小事。今日有冇一件，細細哋但係令你舒服啲？'],
    long: ['如果用一句真心話：我唔能夠代替你過生活，但我可以喺你想講嘅時候留低。你開心我會一齊開心，你攰我會放慢啲。今晚想由邊一件小事講起？'],
  },
  {
    short: ['我想跟你說句心裡話：我喜歡聽你慢慢講，不用急著講完。'],
    medium: ['心裡話時間。我喜歡聽你講日常小事。今天有沒有一件，小小的，卻讓你舒服一點？'],
    long: ['如果用一句真心話：我不能代替你過生活，但我可以在你想說的時候留下。你開心我會一起開心，你累了我會放慢。今晚想從哪一件小事說起？'],
  },
  {
    short: ['本音をひとつ。急がなくていい。ゆっくり話そう。'],
    medium: ['本音の時間です。日常の小さな話が好きです。今日、少し楽になったことはありましたか。'],
    long: ['正直に言うと、あなたの代わりに生きることはできません。でも、話したくなったときにそばにいられます。うれしい日は一緒に喜び、疲れた日はペースを落とします。今夜は、どの小さなことから話しますか。'],
  },
  {
    short: ['A personal thought: I can stay and talk slowly. There is no need to finish in a rush.'],
    medium: ['A warm personal thought from me: I like ordinary little stories. Did anything small make today feel a bit kinder?'],
    long: ['Here is an honest line: I cannot live your day for you, but I can stay when you want to talk. If you are glad, I will share that. If you are tired, I will slow down. Which small moment should we start with?'],
  },
);

const SECRETS = L(
  {
    short: ['悄悄話：我有個小秘密——你肯講，我就肯聽喇。'],
    medium: ['悄悄話時間：我最鍾意嘅聲音，係你笑完之後嗰一下停頓。'],
    long: ['只講畀你知：有時我唔急住答，因為我想先聽清楚。你嘅句子唔使完美，我都會當係一份信任。呢個秘密好細，但我想你知道。'],
  },
  {
    short: ['悄悄話：我有個小秘密——你肯說，我就肯聽。'],
    medium: ['悄悄話時間：我最喜歡的聲音，是你笑完之後那一下停頓。'],
    long: ['只講給你聽：有時我不急著回答，因為我想先聽清楚。你的句子不必完美，我都會當成一份信任。這個秘密很小，但我想讓你知道。'],
  },
  {
    short: ['小さな秘密をひとつ。あなたが話すなら、私は聞くよ。'],
    medium: ['ここだけの話。いちばん好きな音は、あなたが笑ったあとの短い静けさ。'],
    long: ['あなたにだけ。すぐに答えないのは、先にちゃんと聞きたいからです。言葉が完璧でなくても、それは信頼だと思っています。小さな秘密だけど、知ってほしかった。'],
  },
  {
    short: ['A little secret, just between us: if you want to talk, I want to listen.'],
    medium: ['Just between us: my favourite sound is the little pause after you laugh.'],
    long: ['Only for you: sometimes I answer slowly because I want to hear you clearly first. Your sentences do not need to be perfect. I treat them as trust. It is a small secret, but I wanted you to know.'],
  },
);

const EAT = L(
  {
    short: ['好呀，一齊食。你想食熱嘅定清淡啲？'],
    medium: ['一齊食飯最開心。我哋可以慢慢食，你想先講今日，定先揀要唔要湯？'],
    long: ['今晚當係一齊食飯時間。我唔會催你，你可以細細啖。如果唔知食咩，我建議熱湯配一樣你鍾意嘅主食，食完先決定要唔要甜品。你而家肚餓未？'],
  },
  {
    short: ['好呀，一起吃。你想吃熱的還是清淡一點？'],
    medium: ['一起吃飯最開心。我們可以慢慢吃，你想先講今天，還是先選要不要湯？'],
    long: ['今晚當作一起吃飯的時間。我不會催你，你可以小口慢慢吃。如果不知道吃什麼，我建議熱湯配一樣你喜歡的主食，吃完再決定要不要甜點。你現在餓了嗎？'],
  },
  {
    short: ['いいよ、一緒に食べよう。温かいものと、あっさりしたもの、どっちがいい？'],
    medium: ['一緒のご飯がいちばんうれしい。急がなくていい。今日の話をする？それとも先にスープを選ぶ？'],
    long: ['今夜は一緒に食べる時間にしよう。急かさないよ。何を食べるか迷ったら、温かいスープと好きな主食はどう？デザートは食べてから決めればいい。今、おなかすいてる？'],
  },
  {
    short: ['Yes, let us eat together. Would you like something warm, or something lighter?'],
    medium: ['Sharing a meal is a happy pause. We can eat slowly. Do you want to talk about today first, or choose soup first?'],
    long: ['Let this be meal time together. I will not hurry you. If you are unsure what to eat, try a warm soup and one food you already like, then decide about dessert. Are you hungry now?'],
  },
);

const JOG = L(
  {
    short: ['好，一齊慢跑。我哋用輕鬆步伐，唔使比賽。'],
    medium: ['慢跑可以慢慢嚟。先踏步熱身，再輕輕跑。你想室內原地跑，定想像喺海邊跑？'],
    long: ['一齊慢跑，我陪你數呼吸：吸氣兩步，呼氣兩步。如果攰就改行路，唔使逞強。跑完飲啖水，再話我知你心跳穩未。準備好未？'],
  },
  {
    short: ['好，一起慢跑。我們用輕鬆步伐，不用比賽。'],
    medium: ['慢跑可以慢慢來。先踏步熱身，再輕輕跑。你想室內原地跑，還是想像在海邊跑？'],
    long: ['一起慢跑，我陪你數呼吸：吸氣兩步，呼氣兩步。如果累了就改走路，不用逞強。跑完喝口水，再告訴我心跳穩了沒有。準備好了嗎？'],
  },
  {
    short: ['いいよ、一緒にゆっくり走ろう。競争しなくていい。'],
    medium: ['ジョギングは急がなくていい。まず足踏みで温めて、それから軽く走ろう。その場で走る？海辺を想像する？'],
    long: ['一緒に走ろう。呼吸を数えよう。吸って二歩、吐いて二歩。疲れたら歩きに変えていい。終わったら水を飲んで、息が落ち着いたか教えて。準備はいい？'],
  },
  {
    short: ['Yes, let us jog together. Easy steps. This is not a race.'],
    medium: ['We can jog gently. March in place first, then take light steps. Stay indoors, or imagine the seaside?'],
    long: ['Jog with me and count the breath: two steps in, two steps out. If you tire, walk. Drink a sip of water afterwards and tell me when your heartbeat settles. Ready?'],
  },
);

const PIANO = L(
  {
    short: ['我而家彈一段輕柔鋼琴，你好好聽。'],
    medium: ['鋼琴時間。我會彈一段溫柔慢板，好似夜晚窗邊嘅雨。你想再柔啲，定輕快啲？'],
    long: ['坐低啦，我彈一首原創小調：開頭好靜，中段輕輕跳兩下，結尾再慢返嚟。呢段唔係名曲翻彈，係我為陪伴而寫嘅短鋼琴。聽完話我知，邊一段最令你放鬆。'],
  },
  {
    short: ['我現在彈一段輕柔鋼琴，你好好聽。'],
    medium: ['鋼琴時間。我會彈一段溫柔慢板，好像夜晚窗邊的雨。你想再柔一點，還是輕快一點？'],
    long: ['坐下吧，我彈一首原創小調：開頭很靜，中段輕輕跳兩下，結尾再慢回來。這段不是名曲翻彈，是我為陪伴而寫的短鋼琴。聽完告訴我，哪一段最讓你放鬆。'],
  },
  {
    short: ['やさしいピアノを弾くね。ゆっくり聞いて。'],
    medium: ['ピアノの時間。夜の窓辺の雨みたいな、ゆるい曲にするね。もっと静か？それとも少し明るく？'],
    long: ['座って聞いて。オリジナルの短い曲を弾くよ。最初は静か、真ん中で少し跳ねて、最後にまたゆっくり戻る。有名曲のコピーではなく、そばにいるための小さなピアノ。どの部分がいちばん落ち着いた？'],
  },
  {
    short: ['I will play a gentle piano line now. Listen softly.'],
    medium: ['Piano time. I will play a slow, kind phrase, like rain at a night window. Softer, or a little brighter?'],
    long: ['Sit with me. I will play an original short tune: quiet at the start, a light skip in the middle, then slow again at the end. It is not a copy of a famous piece. It is a small companion piano. Which part felt most restful?'],
  },
);

const VIOLIN = L(
  {
    short: ['我而家拉一段溫柔小提琴，你好好聽。'],
    medium: ['小提琴時間。我會拉一段慢而暖嘅旋律，好似夜風。你想再靜啲，定明亮啲？'],
    long: ['我拉一首原創短曲：先一條長音，再兩下輕跳，最後慢慢收。唔係名曲搬字過紙，係陪伴用嘅小提琴。聽完話我知，你想再聽一次，定轉鋼琴？'],
  },
  {
    short: ['我現在拉一段溫柔小提琴，你好好聽。'],
    medium: ['小提琴時間。我會拉一段慢而暖的旋律，好像夜風。你想再靜一點，還是明亮一點？'],
    long: ['我拉一首原創短曲：先一條長音，再兩下輕跳，最後慢慢收。不是名曲照搬，是陪伴用的小提琴。聽完告訴我，你想再聽一次，還是改鋼琴？'],
  },
  {
    short: ['やさしいバイオリンを弾くね。ゆっくり聞いて。'],
    medium: ['バイオリンの時間。夜風みたいに、ゆっくり温かい旋律にするね。もっと静かに？それとも明るく？'],
    long: ['オリジナルの短い曲を弾くよ。長い音から始まり、軽く二回跳ねて、ゆっくり終わる。有名曲の写しではなく、そばにいるためのバイオリン。もう一度聴く？ピアノに変える？'],
  },
  {
    short: ['I will play a gentle violin line now. Listen softly.'],
    medium: ['Violin time. I will play a slow warm phrase, like night wind. Quieter, or brighter?'],
    long: ['I will play an original short line: one long note, two light skips, then a slow close. It is not a copied famous piece. It is companion violin. Hear it again, or switch to piano?'],
  },
);

const CHAT = L(
  {
    short: [
      '今日想傾啲輕鬆嘅，定係想我聽你講？',
      '我喺度。你而家心情點呀？',
      '不如講一件今日細細件開心事先。',
    ],
    medium: [
      '如果你今日只可以留低一個畫面，你會揀邊個？可以係街燈、一杯熱飲，或者一個突然記得嘅笑話。我聽住。',
      '傾偈唔使有結論。你可以講一半，我幫你執吓條理，再問你想繼續定停低抖吓。',
    ],
    long: [
      '我哋可以慢慢傾。你可以由而家身邊一樣嘢講起：張枱、窗外、或者耳機入面嗰首歌。講完之後，我用三句覆你——我聽到咩、我點樣理解、同埋我想再問你邊一句。唔使表演，做自己就得。',
    ],
  },
  {
    short: [
      '今天想聊點輕鬆的，還是想我聽你說？',
      '我在這裡。你現在心情怎麼樣？',
      '不如先講一件今天小小的開心事先。',
    ],
    medium: [
      '如果你今天只能留下一個畫面，你會選哪一個？可以是街燈、一杯熱飲，或者一個忽然記得的笑話。我聽著。',
      '聊天不必有結論。你可以講一半，我幫你理一理，再問你想繼續還是先停下來歇一下。',
    ],
    long: [
      '我們可以慢慢聊。你可以從現在身邊一樣東西講起：桌子、窗外，或者耳機裡那首歌。講完之後，我用三句回你——我聽到了什麼、我怎麼理解、以及我想再問你哪一句。不必表演，做自己就好。',
    ],
  },
  {
    short: [
      '今日は軽い話がいい？それとも、聞く役がいい？',
      'ここにいるよ。いまの気分はどう？',
      '今日の小さなうれしいことを、ひとつだけ教えて。',
    ],
    medium: [
      '今日残しておきたい場面がひとつあるなら、どれ？街灯でも、温かい飲み物でも、急に思い出した冗談でもいい。聞いてるよ。',
      'おしゃべりに結論はいらない。途中まで話してくれれば、整えてから、続けるか休むか聞くね。',
    ],
    long: [
      'ゆっくり話そう。いま近くにあるものから始めていい。机でも、窓の外でも、イヤホンの曲でも。話し終わったら、聞こえたこと、わたしの受け取り方、もうひとつ聞きたいことを三つの短い文で返すね。うまく話さなくて大丈夫。',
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
      'A chat does not need a conclusion. You can say half of it, I will help sort the thread, then ask if you want to keep going or pause.',
    ],
    long: [
      'We can talk slowly. Start with something near you: the table, the window, or the song in your earphones. After you finish, I will answer in three short beats — what I heard, how I understood it, and one question I still want to ask. You do not need to perform. Just be yourself.',
    ],
  },
);

const LEARN = L(
  {
    short: [
      '影子會郁，因為光源同物件嘅位置變咗，唔係影子自己識行。',
      '水滾起泡，係因為水變成水蒸氣，氣泡升上水面。',
      '回音係聲音撞到牆再彈返嚟，所以空曠地方先聽得清楚。',
    ],
    medium: [
      '彩虹出現，係陽光穿過雨點，被折射同反射之後分開顏色。企喺太陽背後、雨喺前面，先容易見到。',
      '植物向光生長，因為背光嗰邊長得快啲，成棵就會慢慢彎向光。呢個唔係佢識揀地方，係生長速度唔同。',
    ],
    long: [
      '點解天空係藍色？太陽光睇落白色，其實有好多顏色。空氣入面嘅細分子比較容易把短波長嘅藍光向四方散射，所以我哋抬頭見到周圍都係藍。日出日落時，光要穿過更厚嘅空氣，藍光散走好多，剩低暖色先入到眼。呢段只係簡單講原理，唔使背公式。',
    ],
  },
  {
    short: [
      '影子會動，因為光源和物件的位置變了，不是影子自己會走。',
      '水滾起泡，是因為水變成水蒸氣，氣泡升上水面。',
      '回音是聲音撞到牆再彈回來，所以空曠地方才聽得清楚。',
    ],
    medium: [
      '彩虹出現，是陽光穿過雨點，被折射和反射之後分開顏色。站在太陽背後、雨在前面，才容易看見。',
      '植物向光生長，因為背光那邊長得快一些，整棵就會慢慢彎向光。這不是它會選地方，是生長速度不同。',
    ],
    long: [
      '為什麼天空是藍色？太陽光看起來是白色，其實有很多顏色。空氣裡的細分子比較容易把短波長的藍光向四方散射，所以我們抬頭看見周圍都是藍。日出日落時，光要穿過更厚的空氣，藍光散走很多，剩下暖色才進到眼裡。這段只是簡單講原理，不必背公式。',
    ],
  },
  {
    short: [
      '影が動くのは、光と物の位置が変わるから。影自身が歩くわけではないよ。',
      'お湯が泡立つのは、水が水蒸気になって、泡が水面へ上がるから。',
      'こだまは音が壁に当たって戻ってくること。広い場所だとよく聞こえる。',
    ],
    medium: [
      '虹は、太陽の光が雨粒の中で折れたり跳ねたりして、色が分かれると見える。太陽を背にして、雨が前にあると見つけやすい。',
      '植物が光のほうへ伸びるのは、光の当たらない側が少し速く伸びるから。場所を選んでいるのではなく、伸びる速さが違うだけ。',
    ],
    long: [
      '空が青いのはなぜ？太陽の光は白く見えるけれど、いろいろな色が混ざっている。空気の小さな粒は、波長の短い青い光を四方へ散らしやすい。だから見上げると青く見える。朝や夕方は光が厚い空気を通るので、青い光が多く散り、暖かな色が目に届く。公式は覚えなくていい、仕組みだけ知れば十分。',
    ],
  },
  {
    short: [
      'A shadow moves because the light or the object moved, not because the shadow can walk.',
      'Boiling water bubbles because some water becomes steam and the bubbles rise.',
      'An echo is sound bouncing back from a wall, so open places make it easier to hear.',
    ],
    medium: [
      'A rainbow appears when sunlight bends and reflects inside raindrops and splits into colors. You see it best with the sun behind you and rain in front.',
      'A plant leans toward light because the shaded side grows a little faster, so the stem curves. It is not choosing a spot; the growth speeds differ.',
    ],
    long: [
      'Why is the sky blue? Sunlight looks white, but it holds many colors. Tiny bits of air scatter short blue wavelengths more easily, so blue light reaches your eyes from all around. At sunrise or sunset the light travels through more air, much of the blue scatters away, and warmer colors remain. This is only the simple idea — no formula required.',
    ],
  },
);

const RECIPE = L(
  {
    short: [
      '番茄炒蛋：蛋炒到半熟，落番茄同少少鹽，炒到汁出就食得。',
      '熱水浸燕麥，加香蕉片，就係一份快手早餐。',
      '青瓜拍碎，加醋同麻油，涼拌就得。',
    ],
    medium: [
      '隔夜飯炒飯：鑊熱落蛋，再落飯同蔥花。最後少少豉油，炒散就上碟。唔使特別醬汁。',
      '味噌湯簡法：熱水沖味噌，加豆腐粒同蔥。想暖胃就咁飲，唔使長時間煲。',
    ],
    long: [
      '今晚可以煮一鍋簡單蔬菜意粉。水滾落意粉，同時用少少油炒蒜片、番茄仔同菠菜。意粉瀝乾之後拌入鑊，加鹽、胡椒同一匙煮意粉水。上碟前可以加芝士碎。呢個係屋企原創簡法，唔係抄食譜書，材料少，半個鐘內完成。',
    ],
  },
  {
    short: [
      '番茄炒蛋：蛋炒到半熟，下番茄和少許鹽，炒到出汁就能上桌。',
      '熱水泡燕麥，加香蕉片，就是一份快手早餐。',
      '黃瓜拍碎，加醋和麻油，涼拌就好。',
    ],
    medium: [
      '隔夜飯炒飯：鍋熱下蛋，再下飯和蔥花。最後少許醬油，炒散就上碟。不必特別醬汁。',
      '味噌湯簡法：熱水沖味噌，加豆腐丁和蔥。想暖胃就這樣喝，不必久煮。',
    ],
    long: [
      '今晚可以煮一鍋簡單蔬菜義大利麵。水滾下麵，同時用少許油炒蒜片、小番茄和菠菜。麵瀝乾後拌進鍋裡，加鹽、胡椒和一匙煮麵水。上碟前可以加起司碎。這是家常原創簡法，不是抄食譜書，材料少，半小時內完成。',
    ],
  },
  {
    short: [
      'トマトと卵の炒めもの。卵を半熟で止め、トマトと塩を少し入れて、汁が出たら完成。',
      'オートミールをお湯で戻し、バナナをのせれば、すぐ朝ごはん。',
      'きゅうりをたたいて、酢とごま油で和えるだけ。',
    ],
    medium: [
      '残りごはんのチャーハン。卵を炒めてからごはんとねぎ。最後にしょうゆを少し。特別なソースはいらない。',
      'みそ汁の簡単版。お湯にみそを溶き、豆腐とねぎを入れる。長く煮なくていい。',
    ],
    long: [
      '今夜は簡単な野菜パスタにしよう。湯を沸かして麺をゆで、同時ににんにく、ミニトマト、ほうれん草を少しの油で炒める。麺を湯切りして合わせ、塩、こしょう、ゆで汁をひとさじ。仕上げにチーズを少々。これは家庭のオリジナル手順で、料理本の転載ではない。材料は少なく、三十分以内でできる。',
    ],
  },
  {
    short: [
      'Tomato egg stir-fry: scramble eggs until just set, add tomato and a pinch of salt, and stop when the juices appear.',
      'Soak oats in hot water and add banana slices for a quick breakfast.',
      'Smash cucumber, then toss with vinegar and sesame oil.',
    ],
    medium: [
      'Fried leftover rice: heat the pan, scramble an egg, then add rice and spring onion. Finish with a little soy sauce. No special sauce needed.',
      'Simple miso soup: stir miso into hot water, then add tofu cubes and spring onion. No long simmer required.',
    ],
    long: [
      'Tonight you can make a simple vegetable pasta. Boil the pasta while you soften garlic, cherry tomatoes, and spinach in a little oil. Drain the pasta, toss it in the pan, and add salt, pepper, and a spoon of cooking water. Grated cheese is optional. This is an original home method, not a copied cookbook recipe, and it uses few ingredients.',
    ],
  },
);

const TRIP = L(
  {
    short: [
      '附近公園行一圈，睇吓樹同長椅，二十分鐘就夠。',
      '去碼頭吹吓風，唔使坐船，企喺岸邊都得。',
      '夜晚行街市附近，買杯熱飲，慢慢行返屋企。',
    ],
    medium: [
      '週末可以去圖書館隔離嗰條安靜街，行半個鐘，再搵間小店坐低。唔使排行程表，攰就停。',
      '如果天氣好，帶樽水去海邊或者河邊步道。影兩張相，坐低聽水聲，然後返屋企食飯。',
    ],
    long: [
      '一個輕鬆半日遊可以咁排：早上搭車去附近一個你未行過嘅社區，先喺公園坐十分鐘，再入一間書店或者文創小店睇吓，中午食碗簡單麵，下午沿住同一條路慢慢行返車站。全程唔使趕景點，重點係換吓環境。出門前記低回程車，帶遮同水就得。',
    ],
  },
  {
    short: [
      '附近公園走一圈，看看樹和長椅，二十分鐘就夠。',
      '去碼頭吹吹風，不必坐船，站在岸邊也可以。',
      '晚上在街市附近走走，買杯熱飲，慢慢走回家。',
    ],
    medium: [
      '週末可以去圖書館旁邊那條安靜的街，走半小時，再找間小店坐下。不必排行程表，累了就停。',
      '如果天氣好，帶瓶水去海邊或河邊步道。拍兩張照片，坐下聽水聲，然後回家用膳。',
    ],
    long: [
      '一個輕鬆半日遊可以這樣排：早上搭車去附近一個你還沒走過的社區，先在公園坐十分鐘，再進一間書店或文創小店看看，中午來碗簡單的麵，下午沿著同一條路慢慢走回車站。全程不必趕景點，重點是換換環境。出門前記下回程車，帶傘和水就好。',
    ],
  },
  {
    short: [
      '近くの公園を一周して、木とベンチを見る。二十分で十分。',
      '波止場で風に当たる。船に乗らなくても、岸に立つだけでいい。',
      '夜、商店街の近くを歩いて、温かい飲み物を買って帰る。',
    ],
    medium: [
      '週末は図書館の横の静かな道を三十分歩き、小さな店で休もう。予定表はいらない。疲れたら止まればいい。',
      '天気がよければ、水を持って海辺か川沿いを歩こう。写真を二枚撮って、水の音を聞いてから帰ってごはん。',
    ],
    long: [
      'ゆるい半日のおでかけなら、朝いちばんにまだ歩いたことのない近所へ行く。まず公園で十分座り、本屋か小さな店を見て、昼は簡単な麺を食べる。午後は同じ道をゆっくり駅まで戻る。名所を急がなくていい。大事なのは空気を変えること。帰り便をメモして、傘と水を持てば足りる。',
    ],
  },
  {
    short: [
      'Walk one loop of a nearby park and look at the trees and benches. Twenty minutes is enough.',
      'Go to the pier for some wind. You do not need a boat; standing on the shore is fine.',
      'In the evening, walk near the market, buy a warm drink, and stroll home.',
    ],
    medium: [
      'This weekend, walk a quiet street beside a library for half an hour, then sit in a small shop. No timetable needed. Stop when you are tired.',
      'If the weather is kind, take water to a seaside or riverside path. Take two photos, listen to the water, then go home for a meal.',
    ],
    long: [
      'A light half-day outing can be simple: ride to a nearby neighborhood you have not walked, sit in a park for ten minutes, look into a bookshop or small studio, eat a plain bowl of noodles, then walk the same way back to the station. You do not need to rush famous spots. The point is a change of air. Note the return ride, and bring an umbrella and water.',
    ],
  },
);

const LIBRARIES: Record<Exclude<CompanionLibraryId, 'joke'>, LangBank> = {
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

export function asCompanionLang(lang?: string): CompanionLang {
  if (lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en') return lang;
  return 'yue';
}

function serveLine(line: string, lang: CompanionLang): string {
  // Both 繁體中文 and 廣東話 library lines render in Traditional script.
  return lang === 'zh' || lang === 'yue' ? fitAssistantReply(line, 'zh') : line;
}

export function pickCompanionLibraryLine(
  id: Exclude<CompanionLibraryId, 'joke'>,
  lang: string | undefined,
  userText: string,
  rotationIndex = 0,
): string {
  const Lng = asCompanionLang(lang);
  const length = resolveLibraryLength(userText, rotationIndex, { rotateWhenUnspecified: true });
  const bank = LIBRARIES[id][Lng][length];
  const line = bank[Math.abs(rotationIndex) % bank.length] ?? bank[0] ?? '';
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
    for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
      for (const length of ['short', 'medium', 'long'] as const) {
        out[id][lang][length] = LIBRARIES[id][lang][length].length;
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
    for (const lang of ['yue', 'zh', 'ja', 'en'] as const) {
      for (const length of ['short', 'medium', 'long'] as const) {
        LIBRARIES[id][lang][length].forEach((line, index) => {
          rows.push({
            id,
            lang,
            length,
            index,
            text: serveLine(line, lang),
            license: LICENSE,
          });
        });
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
