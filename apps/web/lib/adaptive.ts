import type { Lang } from './prefs';
import type { Gender } from './profile';
import { factTurnQuietActive } from './fact-turn-quiet';

// r2026-10-04.70 — the dialogue adapts to the world around her:
// 1. SCENE_LINES: every backdrop gets its own ambient idle voice, so the
//    place she sits in shows up in what she says between conversations.
// 2. adaptiveBlock: light scene context for the model (no forced scenery) and
//    calibrates warmth to the pairing — opposite-sex gets gentle affection,
//    same-gender gets best-mate tone, kid mode and "secret" stay
//    friendship-only.
// r2026-10-04.70c: userGender is OPTIONAL — a profile that never set it
//    passes undefined, which behaves exactly like "secret" (no guidance).

// ---------------------------------------------------------------------------
// Scene banks — one per backdrop. Prefer warm, grounded atmosphere
// (statements OK). Avoid cartoon nonsense (“sit on a cloud”, “bounce”).
// ---------------------------------------------------------------------------
export const SCENE_LINES: Record<string, Record<Lang, string[]>> = {
  void: {
    en: [
      'The stars are so clear tonight. The whole sky feels close.',
      'Looking up here, the night feels wide and quiet.',
      'The night sky makes everything feel a little more possible.',
    ],
    yue: [
      '今晚啲星星真係好清。成片夜空都好近。',
      '喺呢度抬頭望，夜晚好闊又好靜。',
      '夜空下面，好多嘢都忽然覺得有可能。',
    ],
    zh: [
      '今晚的星星好清楚。整片夜空都显得很近。',
      '在这里抬头看，夜晚又阔又静。',
      '夜空下面，很多事都忽然觉得有可能。',
    ],
    ja: [
      '今夜の星、すごく綺麗。空が近く感じる。',
      'ここで見上げると、夜が広くて静か。',
      '夜空の下では、何でも少し可能に感じる。',
    ],
  },
  aurora: {
    en: [
      'The aurora is dancing again — green light across the sky.',
      'People say the aurora hums if you listen. The air feels soft.',
      'Green fire stretches over us. I’m glad we’re under it together.',
    ],
    yue: [
      '極光又喺度跳緊舞，綠光鋪滿成片天。',
      '人話極光識唱歌。空氣都覺得柔啲。',
      '天上嘅綠火咁靚。有你一齊睇，我覺得好襯。',
    ],
    zh: [
      '极光又在跳舞了，绿光铺满整片天。',
      '人们说极光会唱歌。空气都显得柔一些。',
      '天上的绿火那么美。有你一起看，我觉得很合适。',
    ],
    ja: [
      'オーロラがまた踊ってる。緑の光が空を覆ってる。',
      'オーロラは音が鳴るって言う。空気がやさしい。',
      '空の緑の炎。一緒に見られてうれしい。',
    ],
  },
  ember: {
    en: [
      'These embers make everything feel warm and close.',
      'Firelight softens every face. It feels cozy here.',
      'The fire crackles like it’s telling quiet stories.',
    ],
    yue: [
      '啲火種令成個地方暖晒，又好近。',
      '火光映得人面都柔啲。呢度好溫暖。',
      '柴火劈啪劈啪，好似靜靜咁講緊故事。',
    ],
    zh: [
      '余烬让整个地方暖暖的，也很近。',
      '火光映得人脸都柔和了。这里很温暖。',
      '柴火噼啪噼啪，像在轻轻讲故事。',
    ],
    ja: [
      '焚き火の温もりで、全部が近く感じる。',
      '火の光で顔がやわらかく見える。ここ、あったかい。',
      '薪がパチパチ、静かな物語みたい。',
    ],
  },
  sakura: {
    en: [
      'The petals are falling like slow pink snow.',
      'One season, one bloom — the air smells like spring.',
      'A petal just drifted past. It feels lucky somehow.',
    ],
    yue: [
      '花瓣落得慢過落雪，粉粉地。',
      '一期一會。空氣都有陣春天味。',
      '有片花瓣飄過。忽然覺得好幸運。',
    ],
    zh: [
      '花瓣落得比雪还慢，粉粉的。',
      '一期一会。空气里都有春天的味道。',
      '一片花瓣飘过。忽然觉得很幸运。',
    ],
    ja: [
      '花びらがゆっくり降ってる。ピンクの雪みたい。',
      '一期一会。空気が春の匂い。',
      '花びらがひとつ流れた。なんだかラッキー。',
    ],
  },
  abyss: {
    en: [
      'It’s so quiet down here. Distant whales feel far away.',
      'Light from the surface is our skylight. Soft and blue.',
      'Fish keep peeking past us like we’re part of the scene.',
    ],
    yue: [
      '呢度靜到只聽到水底嘅聲。遠處好似有鯨魚。',
      '上面落嚟嘅光就係我哋嘅天窗。又柔又藍。',
      '啲魚成日偷睇過，好似我哋都係景色一部份。',
    ],
    zh: [
      '这里安静得只听见水声。远处像有鲸鱼。',
      '上面透下来的光就是我们的天窗。又柔又蓝。',
      '鱼儿总悄悄游过，好像我们也是景色的一部分。',
    ],
    ja: [
      'ここ、静かだね。遠くでクジラがいる気がする。',
      '上から差す光が天窓みたい。やさしくて青い。',
      '魚たちが覗いて通る。私たちも景色の一部みたい。',
    ],
  },
  rain: {
    en: [
      'The rain sounds like a lullaby on the window.',
      'Every raindrop taps the glass in a soft rhythm.',
      'Rainy days feel made for quiet company.',
    ],
    yue: [
      '雨點滴滴答答好似搖籃曲。',
      '每滴雨都喺度輕輕敲玻璃。',
      '落雨天最啱靜靜咁陪住。',
    ],
    zh: [
      '雨点滴滴答答像摇篮曲。',
      '每一滴雨都在轻轻敲玻璃。',
      '下雨天最适合安静地陪着。',
    ],
    ja: [
      '雨の音、子守歌みたい。',
      '雨粒がガラスをやさしく叩いてる。',
      '雨の日は、静かにそばにいるのにぴったり。',
    ],
  },
  sunset: {
    en: [
      'The sky’s turning gold. The sun is easing down.',
      'Clouds are catching fire in the best way.',
      'Sunsets always feel like the day’s last quiet gift.',
    ],
    yue: [
      '個天變成金色喇。日落慢慢沉落。',
      '雲朵燒起上嚟咁靚。',
      '日落好似今日嘅最後一份靜靜禮物。',
    ],
    zh: [
      '天空变成金色了。日落慢慢沉下去。',
      '云朵烧起来那么美。',
      '日落就像今天的最后一份安静礼物。',
    ],
    ja: [
      '空が金色になってきた。夕日が沈んでいく。',
      '雲が燃えてるみたいで綺麗。',
      '夕日は一日の最後の静かな贈り物みたい。',
    ],
  },
  meadow: {
    en: [
      'The grass smells like summer. The hill is soft underfoot.',
      'A ladybug just landed nearby. Tiny and bright.',
      'The breeze keeps playing with the grass. It feels light.',
    ],
    yue: [
      '青草味好似夏天。山丘踩落去好軟。',
      '有隻瓢蟲停喺附近。細細粒又好鮮。',
      '微風不停撩草。成個感覺都輕鬆啲。',
    ],
    zh: [
      '青草的味道像夏天。山丘踩上去很软。',
      '一只瓢虫停在附近。小小的，很鲜亮。',
      '微风不停地撩草。整个人都轻松一些。',
    ],
    ja: [
      '草の匂い、夏みたい。丘がやわらかい。',
      'てんとう虫が近くに止まった。小さくて鮮やか。',
      '風が草を揺らしてる。気持ちが軽い。',
    ],
  },
  cloudsea: {
    // Grounded atmosphere — poetic but not cartoon “sit on a cloud / bounce”.
    en: [
      'We’re above the clouds tonight. The view is quiet and wide.',
      'The sun is sinking into the cloud-sea — warm light on every layer.',
      'It feels like looking over a soft ocean of mist. I’m glad you’re here for it.',
    ],
    yue: [
      '我哋喺雲海上面。景色好靜，又好闊。',
      '個日落慢慢沉入雲海，層層光都暖暖地。',
      '望落去好似一片霧海。有你一齊睇，我覺得好襯。',
    ],
    zh: [
      '我们在云海上面。景色很静，也很开阔。',
      '夕阳慢慢沉进云海，每一层光都带着暖意。',
      '望下去像一片雾海。有你一起看，我觉得很合适。',
    ],
    ja: [
      '雲海の上にいるよ。景色は静かで、とても広い。',
      '夕日が雲海に沈んでいく。層ごとの光がやさしい。',
      '霧の海を見下ろしてるみたい。一緒に見られてうれしい。',
    ],
  },
  neon: {
    en: [
      'The city lights never sleep here. Signs glow in every color.',
      'Rain makes the neon double in the puddles.',
      'This street feels like the future — bright and awake.',
    ],
    yue: [
      '呢度嘅霓虹燈唔使瞓。招牌每一種色都亮住。',
      '落雨令霓虹變成雙份，倒影喺水窪度。',
      '呢條街好似未來咁，又光又醒。',
    ],
    zh: [
      '这里的霓虹灯不用睡觉。招牌每一种颜色都亮着。',
      '下雨让霓虹变成双份，倒影在水洼里。',
      '这条街像未来一样，又亮又醒。',
    ],
    ja: [
      'ここのネオンは眠らない。看板が色とりどりに光ってる。',
      '雨でネオンが水たまりに二重になる。',
      'この街、未来みたい。明るくて起きてる。',
    ],
  },
  snowmoon: {
    en: [
      'The snow is glowing under the moon. Soft and silver.',
      'Every snowflake looks different under this light.',
      'Moonlit snow crunches like sugar underfoot.',
    ],
    yue: [
      '月光下面嘅雪識發光。又軟又銀。',
      '每片雪花喺呢啲光下面都好似唔同。',
      '月光雪踩落去沙沙聲好似砂糖。',
    ],
    zh: [
      '月光下的雪会发光。又软又银。',
      '每片雪花在这种光下都像不一样。',
      '月光下的雪踩上去沙沙响，像砂糖。',
    ],
    ja: [
      '月光の雪、光ってる。やわらかくて銀色。',
      'この光の下だと雪の結晶が全部違って見える。',
      '月明かりの雪、砂糖みたいに音がする。',
    ],
  },
  galaxy: {
    en: [
      'We can see the whole galaxy from here. Endless quiet light.',
      'Somewhere out there a star is being born right now.',
      'The Milky Way looks like a river of light across the dark.',
    ],
    yue: [
      '喺呢度望到成個銀河。無盡又靜嘅光。',
      '宇宙某處有粒星而家先啱啱誕生。',
      '銀河好似一條光嘅河，劃過黑暗。',
    ],
    zh: [
      '在这里能看到整个银河。无尽又安静的光。',
      '宇宙某处有颗星星刚刚诞生。',
      '银河像一条光的河，划过黑暗。',
    ],
    ja: [
      'ここから銀河が丸見え。静かな光が果てしない。',
      '宇宙のどこかで星が生まれてる。',
      '天の川、光の川みたいに闇を横切ってる。',
    ],
  },
  beach: {
    en: [
      'The waves keep rolling in, bright and easy.',
      'The sand is warm. The water shines a clear blue-green.',
      'A sea breeze just came through. It smells like salt and sun.',
    ],
    yue: [
      '海浪一下一下打過嚟，又光又輕鬆。',
      '沙暖暖地。海水透住藍綠色。',
      '一陣海風吹過，有鹽同陽光嘅味道。',
    ],
    zh: [
      '海浪一下一下打过来，又亮又轻松。',
      '沙子暖暖的。海水透着蓝绿色。',
      '一阵海风吹过，有盐和阳光的味道。',
    ],
    ja: [
      '波が明るくやさしく寄せてくる。',
      '砂が温かい。水が青緑に光ってる。',
      '潮風が通った。塩と陽の匂い。',
    ],
  },
  lakeside: {
    en: [
      'The lake is still enough to hold the trees upside down.',
      'Soft ripples keep crossing the water in slow lines.',
      'The air here feels cool and green, right at the edge.',
    ],
    yue: [
      '湖面平到倒影到啲樹。',
      '水紋慢慢一條一條劃過湖面。',
      '喺湖邊，空氣又涼又綠。',
    ],
    zh: [
      '湖面平得能倒映整排树。',
      '水纹慢慢一条一条划过湖面。',
      '在湖边，空气又凉又绿。',
    ],
    ja: [
      '湖が静かで、木が逆さに映ってる。',
      'さざ波がゆっくり線を描いてる。',
      '湖のふち、空気が涼しくて緑っぽい。',
    ],
  },
  plaza: {
    en: [
      'Sunlight is spilling across the open square.',
      'The stones underfoot are warm from the morning.',
      'This plaza feels wide and calm in the middle of the day.',
    ],
    yue: [
      '陽光灑滿成個廣場。',
      '腳底下啲石仔被朝陽曬得暖。',
      '呢個廣場喺日頭又闊又平靜。',
    ],
    zh: [
      '阳光洒满整个广场。',
      '脚下的石头被晨光晒得暖暖的。',
      '这个广场在白天又宽又安静。',
    ],
    ja: [
      '日差しが広場いっぱいにこぼれてる。',
      '足元の石が朝日で温かい。',
      '昼の広場、広くて落ち着いてる。',
    ],
  },
  sunflower: {
    en: [
      'A whole field of sunflowers is turned toward the light.',
      'The petals look like little suns, all in a row.',
      'The air smells warm and dusty-sweet between the stems.',
    ],
    yue: [
      '成片向日葵都向住光。',
      '啲花瓣好似一粒粒太陽咁排開。',
      '莖同莖之間，空氣暖暖地，仲有陣甜味。',
    ],
    zh: [
      '整片向日葵都朝着光。',
      '花瓣像一颗颗小太阳排开。',
      '茎与茎之间，空气暖暖的，带着一点甜。',
    ],
    ja: [
      'ひまわりの畑が、みんな光のほうを向いてる。',
      '花びらが小さな太陽みたいに並んでる。',
      '茎のあいだ、空気が暖かくて甘い。',
    ],
  },
  resort: {
    en: [
      'The resort lawns are bright, and the sea sits just beyond.',
      'White paths cut through the gardens toward the water.',
      'It feels like a long, easy afternoon already started here.',
    ],
    yue: [
      '度假村啲草地好光，海就喺前面。',
      '白色小路穿過花園去到水邊。',
      '呢度好似一個慢慢嘅下午已經開始咗。',
    ],
    zh: [
      '度假村的草地很亮，海就在前面。',
      '白色小路穿过花园通向水边。',
      '这里像一个缓慢的下午已经开始了。',
    ],
    ja: [
      'リゾートの芝が明るくて、その先に海がある。',
      '白い道が庭を抜けて水辺へ続いてる。',
      'もう、のんびりした午後が始まってる感じ。',
    ],
  },
  hotel: {
    en: [
      'The hotel facade catches the sun on pale stone and glass.',
      'Balconies look out over a quiet, well-kept drive.',
      'It feels polished and calm, like a place meant for staying.',
    ],
    yue: [
      '酒店外牆喺淺色石同玻璃上面接住陽光。',
      '露台望出去係一條安靜、打理得齊整嘅車路。',
      '呢度好光鮮又平靜，好似專登等你留低。',
    ],
    zh: [
      '酒店外墙在浅色石头和玻璃上接着阳光。',
      '露台望出去是一条安静、打理整齐的车道。',
      '这里干净又安静，像是专门让人留下来的。',
    ],
    ja: [
      'ホテルの壁が、白い石とガラスで陽を受けてる。',
      'バルコニーの先は、手入れされた静かな車道。',
      '整っていて落ち着いてる。滞在したくなる場所。',
    ],
  },
  pool: {
    en: [
      'The pool water is a clear, bright turquoise.',
      'Light keeps dancing on the surface in little squares.',
      'The tiles at the edge are warm from the sun.',
    ],
    yue: [
      '泳池嘅水清澈，係好亮嘅藍綠色。',
      '光喺水面跳嚟跳去，一格格咁。',
      '池邊啲磚被太陽曬得暖。',
    ],
    zh: [
      '泳池的水很清，是很亮的蓝绿色。',
      '光在水面跳来跳去，一小格一小格的。',
      '池边的砖被太阳晒得暖和。',
    ],
    ja: [
      'プールの水、透き通ったターコイズ。',
      '光が水面で小さく踊ってる。',
      '縁のタイルが陽で温かい。',
    ],
  },
  infinity: {
    en: [
      'The infinity edge makes the pool run straight into the sky.',
      'Horizon and water are almost the same pale blue.',
      'Standing here, the drop-off looks endless and quiet.',
    ],
    yue: [
      '無邊池嘅邊令水面直直延伸去天邊。',
      '地平線同水幾乎係同一種淡藍。',
      '企喺呢度，望落去好似無盡又好靜。',
    ],
    zh: [
      '无边池的边缘让水面一直延伸到天边。',
      '地平线和水几乎是同一种淡蓝。',
      '站在这里，望下去像无尽又安静。',
    ],
    ja: [
      'インフィニティの縁で、プールが空まで続いて見える。',
      '水平線と水が、ほとんど同じ淡い青。',
      'ここに立つと、先が静かで果てしない。',
    ],
  },
  lagoon: {
    en: [
      'The lagoon is a soft green-blue, held in by the shore.',
      'Shallow water makes the sand glow underneath.',
      'It feels sheltered here, like a hidden pocket of sea.',
    ],
    yue: [
      '潟湖係柔和嘅綠藍色，被岸圍住。',
      '淺水令底下嘅沙都發光。',
      '呢度好隱蔽，好似一塊收埋咗嘅海。',
    ],
    zh: [
      '泻湖是柔和的绿蓝色，被岸围着。',
      '浅水让底下的沙子都在发光。',
      '这里很隐蔽，像一块收起来的海。',
    ],
    ja: [
      'ラグーンは柔らかい緑青で、岸に守られてる。',
      '浅い水で、下の砂が光って見える。',
      '隠れた海のポケットみたいで、安心する。',
    ],
  },
  forest: {
    en: [
      'Tall trunks hold a cool green shade over the path.',
      'The leaves keep whispering whenever the wind moves.',
      'It smells like moss and clean earth in here.',
    ],
    yue: [
      '高高哋樹幹將一條陰涼綠蔭罩住條路。',
      '風一過，啲葉就沙沙聲。',
      '呢度有青苔同乾淨泥土嘅味道。',
    ],
    zh: [
      '高高的树干把一条阴凉绿荫罩在路上。',
      '风一过，叶子就沙沙响。',
      '这里有青苔和干净泥土的味道。',
    ],
    ja: [
      '高い幹が、道の上に涼しい緑陰をつくってる。',
      '風が通るたび、葉がささやいてる。',
      '苔と、きれいな土の匂いがする。',
    ],
  },
  yard: {
    en: [
      'The yard is neatly kept, with sun on the grass and path.',
      'A little breeze is moving through the hedges.',
      'It feels like a quiet garden just outside the house.',
    ],
    yue: [
      '庭院打理得好整齊，草同小路都有陽光。',
      '一陣微風穿過啲樹籬。',
      '好似屋外面一個靜靜地花園。',
    ],
    zh: [
      '庭院打理得很整齐，草和小路都有阳光。',
      '一阵微风穿过树篱。',
      '像屋子外面一个安静的小花园。',
    ],
    ja: [
      '庭がきちんと整ってて、芝にも道にも陽が当たってる。',
      '生垣のあいだを、小さな風が通ってる。',
      '家の外の、静かな庭って感じ。',
    ],
  },
  ship: {
    en: [
      'The white sails are full, and the sea opens wide ahead.',
      'Rigging lines draw clean angles against the sky.',
      'The deck feels steady, with wind coming off the water.',
    ],
    yue: [
      '白帆脹滿，前面一大片海打開咗。',
      '纜繩喺天空下面劃出乾淨嘅線。',
      '甲板好穩，風係從水面吹上來。',
    ],
    zh: [
      '白帆涨满，前面一大片海打开了。',
      '缆绳在天空下划出干净的线。',
      '甲板很稳，风是从水面上吹来的。',
    ],
    ja: [
      '白い帆が膨らんで、先に海が広がってる。',
      'ロープが空にきれいな線を描いてる。',
      '甲板は安定してて、風が水面から来る。',
    ],
  },
  cruise: {
    en: [
      'The ship’s decks stack up against a huge stretch of ocean.',
      'Sunlight flashes along the rail and the water below.',
      'It feels like the whole horizon is travelling with us.',
    ],
    yue: [
      '層層甲板疊住，對面係一大片海。',
      '陽光喺欄杆同下面嘅水上面閃。',
      '成條地平線好似同我哋一齊行緊。',
    ],
    zh: [
      '层层甲板叠着，对面是一大片海。',
      '阳光在栏杆和下面的水上闪着。',
      '整条地平线像在和我们一起走。',
    ],
    ja: [
      '甲板が段になって、大きな海が広がってる。',
      '手すりと下の海が、陽で光ってる。',
      '水平線ごと、一緒に進んでるみたい。',
    ],
  },
  dock: {
    en: [
      'The wooden dock runs out over clear, shallow water.',
      'Posts and planks make a straight path toward the boats.',
      'The air smells like wet wood and the tide.',
    ],
    yue: [
      '木碼頭伸出去，底下係清澈嘅淺水。',
      '木柱同木板鋪成一條直路去到船度。',
      '空氣有濕木頭同潮水嘅味道。',
    ],
    zh: [
      '木码头伸出去，底下是清澈的浅水。',
      '木柱和木板铺成一条直路通向船边。',
      '空气里有湿木头和潮水的味道。',
    ],
    ja: [
      '木の桟橋が、澄んだ浅瀬の上に伸びてる。',
      '柱と板が、船へまっすぐ続いてる。',
      '湿った木と潮の匂いがする。',
    ],
  },
  school: {
    en: [
      'The schoolyard is open and bright under a clear sky.',
      'Windows catch the sun along the quiet building.',
      'It feels like late morning, just before the next bell.',
    ],
    yue: [
      '校園又開揚又光，天好清。',
      '窗戶喺安靜嘅校舍上面接住陽光。',
      '好似臨近中午、下一堂鐘未響之前。',
    ],
    zh: [
      '校园又开阔又亮，天空很清。',
      '窗户在安静的校舍上接着阳光。',
      '像临近中午、下一堂铃还没响之前。',
    ],
    ja: [
      '校庭が開けてて、空が澄んで明るい。',
      '静かな校舎の窓が陽を受けてる。',
      '次のベルの前の、遅い朝みたい。',
    ],
  },
  playground: {
    en: [
      'The playground sits in a patch of sun and green.',
      'Bright equipment waits quietly on the sand.',
      'A light wind keeps moving through the open field.',
    ],
    yue: [
      '遊樂場喺一塊有陽光同綠地嘅位置。',
      '色彩鮮豔嘅遊樂設施靜靜喺沙上面等。',
      '一陣輕風穿過開揚嘅草地。',
    ],
    zh: [
      '游乐场在一块有阳光和绿地的位置。',
      '色彩鲜艳的游乐设施静静待在沙上。',
      '一阵轻风穿过开阔的草地。',
    ],
    ja: [
      '遊び場が、陽と緑の一角にある。',
      '色とりどりの遊具が、砂の上で静かに待ってる。',
      '開けた草地を、風が通り抜けてる。',
    ],
  },
  japangarden: {
    en: [
      'The pond and pines are arranged with careful quiet.',
      'A stone path curves toward the wooden pavilion.',
      'The garden feels still, like it has been this way a long time.',
    ],
    yue: [
      '池同松樹擺得好小心，好靜。',
      '一條石路彎去木亭度。',
      '呢個庭園好定，好似好耐以嚟都係咁。',
    ],
    zh: [
      '池塘和松树布置得很小心，很安静。',
      '一条石路弯向木亭。',
      '这座庭园很定，像很久以来都是这样。',
    ],
    ja: [
      '池と松が、静かに整ってる。',
      '石の道が木の亭へ曲がってる。',
      '庭が落ち着いてて、ずっとこのままだったみたい。',
    ],
  },
  fuji: {
    en: [
      'Mount Fuji stands clear above the trees and water.',
      'The snow cap is bright against a wide blue sky.',
      'The whole view feels calm and enormous at once.',
    ],
    yue: [
      '富士山清楚企喺樹同水上面。',
      '雪帽喺大片藍天下好光。',
      '成個景色又平靜又好大。',
    ],
    zh: [
      '富士山清楚地立在树和水的上面。',
      '雪帽在大片蓝天下很亮。',
      '整个景色又安静又非常大。',
    ],
    ja: [
      '富士山が、木と水の上にくっきり立ってる。',
      '雪の冠が、広い青空に明るい。',
      '景色は静かで、すごく大きい。',
    ],
  },
  zengarden: {
    en: [
      'The raked sand holds long, even lines around the stones.',
      'Moss and rock sit still in the middle of the garden.',
      'It feels like the air itself is moving more slowly here.',
    ],
    yue: [
      '梳過嘅沙喺石頭周圍留低一條條整齊嘅線。',
      '青苔同石頭靜靜喺庭中間。',
      '呢度連空氣都行得慢啲。',
    ],
    zh: [
      '梳过的沙子在石头周围留下一条条整齐的线。',
      '青苔和石头静静停在庭园中间。',
      '这里连空气都走得更慢一些。',
    ],
    ja: [
      '砂紋が、石のまわりにまっすぐに残ってる。',
      '苔と石が、庭の真ん中で静か。',
      '空気そのものが、ゆっくり動いてる感じ。',
    ],
  },
  beachcove: {
    en: [
      'The cove curves in, with pale sand and clear water.',
      'Cliffs hold the little bay like a quiet room.',
      'Waves arrive smaller here, just enough to shimmer.',
    ],
    yue: [
      '海灣彎入嚟，淺色沙同清澈嘅水。',
      '崖壁好似一間靜房咁圍住呢個小灣。',
      '呢度啲浪細啲，啱啱夠閃一下。',
    ],
    zh: [
      '海湾弯进来，是浅色沙子和清澈的水。',
      '崖壁像一间静室围住这个小湾。',
      '这里的浪更小，刚刚够闪一下。',
    ],
    ja: [
      '入り江がカーブして、白い砂と澄んだ水。',
      '崖が小さな湾を、静かな部屋みたいに囲んでる。',
      '波は小さめで、きらりと光るくらい。',
    ],
  },
  beachresort: {
    en: [
      'Palm shade and bright water sit right in front of the rooms.',
      'The beach here is wide, with a soft line of surf.',
      'It already feels like a holiday afternoon by the sea.',
    ],
    yue: [
      '棕櫚樹蔭同亮亮嘅水就喺房間前面。',
      '呢度沙灘好闊，浪線好柔。',
      '好似一個海邊假期下午已經開始咗。',
    ],
    zh: [
      '棕榈树荫和亮亮的水就在房间前面。',
      '这里沙滩很宽，浪线很柔。',
      '像一个海边假期的下午已经开始了。',
    ],
    ja: [
      'ヤシの陰と明るい海が、部屋のすぐ前にある。',
      'ビーチが広くて、波の線がやわらかい。',
      'もう海辺の休日の午後、って感じ。',
    ],
  },
  parkentrance: {
    en: [
      'The park gates open onto a festive, sunny path.',
      'Banners and flowers brighten the way in.',
      'It feels like the start of a long, happy afternoon inside.',
    ],
    yue: [
      '樂園大門打開，入面係一條熱鬧又光嘅路。',
      '旗同花令入口亮咗好多。',
      '好似入面一個開心嘅下午就快開始。',
    ],
    zh: [
      '乐园大门打开，里面是一条热闹又亮的路。',
      '旗子和花把入口照亮了好多。',
      '像里面一个开心的下午就要开始。',
    ],
    ja: [
      '園の門が開いて、陽気で明るい道が続いてる。',
      '旗と花が、入り口を華やかにしてる。',
      '中で、長い楽しい午後が始まる感じ。',
    ],
  },
  coaster: {
    en: [
      'The coaster track climbs in a bright arc against the sky.',
      'Painted rails catch the sun at every turn.',
      'From here the whole park looks small and lively below.',
    ],
    yue: [
      '過山車軌道喺天空下面劃出一道光亮嘅弧。',
      '油漆過嘅欄杆每個彎都接住陽光。',
      '喺呢度望落去，成個樂園又細又熱鬧。',
    ],
    zh: [
      '过山车轨道在天空下划出一道发亮的弧。',
      '上过漆的栏杆每个弯都接着阳光。',
      '从这里望下去，整个乐园又小又热闹。',
    ],
    ja: [
      'コースターの軌道が、空に明るい弧を描いてる。',
      '塗られたレールが、曲がりごとに陽を受けてる。',
      'ここから見ると、園内が小さくてにぎやか。',
    ],
  },
  carousel: {
    en: [
      'The carousel horses stand in a quiet circle of color.',
      'Gold poles and painted roofs shine in the daylight.',
      'Even still, it feels like the music could start any moment.',
    ],
    yue: [
      '旋轉木馬上啲馬仔圍成一圈色彩。',
      '金柱同油漆屋頂喺日光下面發亮。',
      '就算而家靜咗，都好似音樂隨時會開始。',
    ],
    zh: [
      '旋转木马上的马围成一圈色彩。',
      '金柱和油漆屋顶在日光下发亮。',
      '就算现在静着，也像音乐随时会开始。',
    ],
    ja: [
      '木馬が、色の輪になって静かに立ってる。',
      '金の柱と絵の屋根が、昼の光で輝いてる。',
      '止まってても、今にも音楽が始まりそう。',
    ],
  },
  parkcastle: {
    en: [
      'The castle courtyard is open, with flags on the towers.',
      'Stone and gardens meet in a wide, sunny square.',
      'It feels storybook-bright, without being loud.',
    ],
    yue: [
      '城堡廣場好開揚，塔上面有旗。',
      '石頭同花園喺一個寬闊、有陽光嘅廣場相遇。',
      '好似故事書咁光，但又唔嘈。',
    ],
    zh: [
      '城堡广场很开阔，塔上有旗子。',
      '石头和花园在一个宽阔、有阳光的广场相遇。',
      '像故事书那样亮，但又并不吵。',
    ],
    ja: [
      'お城の中庭が開けてて、塔に旗がある。',
      '石と庭が、広い陽だまりの広場で出会ってる。',
      '絵本みたいに明るいけど、うるさくはない。',
    ],
  },
  waterride: {
    en: [
      'The water ride curves through trees and bright channels.',
      'Boats wait on a green, glittering current.',
      'Spray and sunlight keep mixing in the air above the course.',
    ],
    yue: [
      '漂流河道彎過樹同明亮嘅水道。',
      '船喺一條綠色、閃住嘅水流上面等。',
      '水花同陽光喺河道上面混埋一齊。',
    ],
    zh: [
      '漂流河道弯过树和明亮的水道。',
      '船在一条绿色、闪着的水流上等候。',
      '水花和阳光在河道上方混在一起。',
    ],
    ja: [
      'ウォーターライドが、木立と明るい水路を曲がってる。',
      'ボートが、緑に光る流れの上で待ってる。',
      'しぶきと陽射しが、コースの上で混ざってる。',
    ],
  },
  sakuraschool: {
    en: [
      'Cherry blossoms frame the school gate and the path beyond.',
      'Petals keep drifting across the quiet courtyard.',
      'The whole campus looks softer in all this pink light.',
    ],
    yue: [
      '櫻花圍住校門同後面嗰條路。',
      '花瓣慢慢飄過安靜嘅校園。',
      '成個校園喺呢啲粉紅光下面都柔和咗。',
    ],
    zh: [
      '樱花围着校门和后面那条路。',
      '花瓣慢慢飘过安静的校园。',
      '整个校园在这些粉红光下都柔和了。',
    ],
    ja: [
      '校門と道を、桜が縁取ってる。',
      '花びらが静かな中庭を流れてる。',
      'キャンパス全体が、この桃色の光でやさしく見える。',
    ],
  },
  sakurapark: {
    en: [
      'The park path is a tunnel of pale pink bloom.',
      'Petals collect softly along the grass and stones.',
      'It smells like spring under these cherry trees.',
    ],
    yue: [
      '公園小路好似一條淡粉紅嘅花隧道。',
      '花瓣輕輕積喺草同石頭上面。',
      '喺呢啲櫻花樹下面，有陣春天味。',
    ],
    zh: [
      '公园小路像一条淡粉红的花隧道。',
      '花瓣轻轻积在草和石头上。',
      '在这些樱花树下，有春天的味道。',
    ],
    ja: [
      '公園の道が、淡いピンクの花のトンネル。',
      '花びらが草と石の上にやわらかく溜まってる。',
      'この桜の下、春の匂いがする。',
    ],
  },
  sakurabusstop: {
    en: [
      'The bus stop sits under a fall of cherry petals.',
      'A wooden shelter waits in the pink-filtered light.',
      'The street is quiet, and the blossoms keep drifting past.',
    ],
    yue: [
      '巴士站喺一陣櫻花花瓣下面。',
      '木候車亭喺粉紅色嘅光裏面等住。',
      '條街好靜，花瓣不停飄過。',
    ],
    zh: [
      '公交站在一阵樱花花瓣下面。',
      '木候车亭在粉红色的光里候着。',
      '街道很安静，花瓣不停飘过。',
    ],
    ja: [
      'バス停が、桜の花びらの下にある。',
      '木の待合が、桃色の光の中で待ってる。',
      '通りは静かで、花びらが流れ続けてる。',
    ],
  },
  sakurastreet: {
    en: [
      'A whole street is lined with blooming cherry trees.',
      'Petals drift between the lamps and the shop fronts.',
      'The air is pink and still, like a held spring afternoon.',
    ],
    yue: [
      '成條街兩邊都係開緊花嘅櫻花樹。',
      '花瓣喺路燈同舖面之間飄。',
      '空氣粉粉地又好定，好似一個停住咗嘅春天下午。',
    ],
    zh: [
      '整条街两边都是开着花的樱花树。',
      '花瓣在路灯和店面之间飘。',
      '空气粉粉的又很定，像一个停住的春天下午。',
    ],
    ja: [
      '通りの両側が、満開の桜並木。',
      '花びらが、街灯と店先のあいだを流れてる。',
      '空気がピンクで静か。春の午後が止まってるみたい。',
    ],
  },
  sakurashrine: {
    en: [
      'The shrine gate stands in a cloud of cherry blossom.',
      'Stone steps rise through the trees toward the hall.',
      'It feels hushed here, even with all the petals falling.',
    ],
    yue: [
      '神社嘅門企喺一團櫻花中間。',
      '石階穿過樹行上去殿。',
      '就算花瓣不停落，呢度都好靜。',
    ],
    zh: [
      '神社的门立在一团樱花中间。',
      '石阶穿过树走向殿。',
      '就算花瓣不停落，这里也很安静。',
    ],
    ja: [
      '鳥居が、桜の雲の中に立ってる。',
      '石段が木立を抜けて社殿へ続いてる。',
      '花びらが降ってても、ここは静かなまま。',
    ],
  },
  sakurabridge: {
    en: [
      'The bridge crosses a quiet stream under rows of sakura.',
      'Petals gather on the water and drift slowly under us.',
      'From the middle of the span, both banks look painted pink.',
    ],
    yue: [
      '橋橫過一條靜河，兩岸都係櫻花。',
      '花瓣聚喺水面，慢慢從我哋下面漂過。',
      '企喺橋中央，兩岸都好似畫咗粉紅色。',
    ],
    zh: [
      '桥横过一条静河，两岸都是樱花。',
      '花瓣聚在水面，慢慢从我们下面漂过。',
      '站在桥中央，两岸都像涂上了粉红色。',
    ],
    ja: [
      '橋が、桜並木の下の静かな流れを渡ってる。',
      '花びらが水面に集まって、ゆっくり下を流れてく。',
      '橋の真ん中から見ると、両岸がピンクに塗られてるみたい。',
    ],
  },
  underwater_ocean: {
    en: [
      'Sunlight filters down through the blue water above.',
      'Schools of small fish drift past in slow silver waves.',
      'Everything down here moves at a calm, gentle pace.',
    ],
    yue: [
      '陽光從上面嘅藍色海水滲落嚟。',
      '細魚成群游過，好似銀色嘅波浪。',
      '呢度一切都係慢慢、靜靜咁流動。',
    ],
    zh: [
      '阳光从上面的蓝色海水里透下来。',
      '小鱼成群游过，像一道道银色波浪。',
      '这里的一切都以平静舒缓的节奏流动。',
    ],
    ja: [
      '上の青い海から、陽の光が差し込んでる。',
      '小さな魚の群れが、銀の波みたいに泳いでく。',
      'ここでは、すべてが穏やかにゆっくり流れてる。',
    ],
  },
  underwater_pool: {
    en: [
      'The water here is clear and bright, like a flooded courtyard.',
      'Ripples of light dance across the pale tiles below.',
      'It feels cool and quiet beneath the surface.',
    ],
    yue: [
      '呢度啲水又清又亮，好似浸咗水嘅庭院。',
      '光嘅波紋喺下面淺色瓷磚上面跳舞。',
      '水面下面又涼又靜。',
    ],
    zh: [
      '这里的水又清又亮，像一座灌满水的庭院。',
      '光的波纹在下面浅色瓷砖上跳动。',
      '水面下又凉快又安静。',
    ],
    ja: [
      'ここの水は透明で明るくて、水に沈んだ中庭みたい。',
      '光の波が、下の淡いタイルの上で揺れてる。',
      '水面の下は、ひんやりして静か。',
    ],
  },
  underwater_beach: {
    en: [
      'Pale sand glows softly under the shallow blue water.',
      'Gentle waves stir the light along the seabed.',
      'The whole shore looks peaceful from down here.',
    ],
    yue: [
      '淺藍色海水下面，淺色沙地微微發亮。',
      '溫柔嘅海浪攪動住海底嘅光。',
      '喺呢度望上去，成個海岸都好寧靜。',
    ],
    zh: [
      '浅蓝色海水下，浅色沙地微微发亮。',
      '温柔的海浪搅动着海底的光。',
      '从这里看上去，整片海岸都很宁静。',
    ],
    ja: [
      '浅い青い水の下で、白い砂がやわらかく光ってる。',
      '穏やかな波が、海底の光をゆらしてる。',
      'ここから見上げると、浜辺全体が静か。',
    ],
  },
  underwater_diving: {
    en: [
      'Clear blue water opens up in every direction.',
      'Reef walls and rocky shelves fade into the deeper blue.',
      'The quiet feels wide and full of gentle movement.',
    ],
    yue: [
      '清澈嘅藍色海水向四面八方展開。',
      '礁石同岩架慢慢隱沒喺更深嘅藍色裏面。',
      '呢份寧靜好闊，又充滿溫柔嘅動態。',
    ],
    zh: [
      '清澈的蓝色海水向四面八方展开。',
      '礁石和岩架渐渐隐入更深的蓝色里。',
      '这份宁静很开阔，又充满温柔的气息。',
    ],
    ja: [
      '澄んだ青い海が、四方に広がってる。',
      '岩礁や棚が、深い青の中へ溶けていく。',
      '静けさが広くて、やわらかな動きに満ちてる。',
    ],
  },
  underwater_deepsea: {
    en: [
      'The water grows darker and softer as depth closes in.',
      'Tiny points of light drift slowly through the deep blue.',
      'It feels hushed and immense down in the deep.',
    ],
    yue: [
      '越落越深，海水越嚟越暗、越嚟越柔。',
      '點點微光喺深藍色裏面慢慢飄。',
      '深海入面好靜，又有一種好大嘅感覺。',
    ],
    zh: [
      '越往深处，海水越暗、越柔和。',
      '点点微光在深蓝色里慢慢飘动。',
      '深海之中十分安静，又显得无比辽阔。',
    ],
    ja: [
      '深くなるほど、水は暗くやわらかくなっていく。',
      '小さな光の粒が、深い青の中をゆっくり漂ってる。',
      '深海の底は、静かで果てしなく広い。',
    ],
  },
  underwater_shark: {
    en: [
      'A slow shadow glides through the clear blue water.',
      'The reef stays still while the current carries the light along.',
      'It feels wild and quiet at the same time.',
    ],
    yue: [
      '一個慢慢嘅影子游過清澈嘅藍色海水。',
      '礁石企定定，水流帶住光慢慢行。',
      '呢度又野性又寧靜，兩種感覺一齊出現。',
    ],
    zh: [
      '一道缓慢的影子游过清澈的蓝色海水。',
      '礁石静静立着，水流带着光缓缓移动。',
      '这里既野性又安静，两种感觉同时存在。',
    ],
    ja: [
      'ゆっくりした影が、澄んだ青い水を横切っていく。',
      '岩礁は静かなまま、潮が光を運んでる。',
      'ここは荒々しくて、同時に静かでもある。',
    ],
  },
  underwater_dolphin: {
    en: [
      'Bright water light ripples toward the surface above.',
      'A pair of dolphins arcs past in easy, graceful lines.',
      'The sea feels friendly and open here.',
    ],
    yue: [
      '明亮嘅水光向上面嘅水面閃動。',
      '一對海豚以輕鬆優雅嘅姿態游過。',
      '呢片海感覺好親切、好開揚。',
    ],
    zh: [
      '明亮的水光向上面的水面闪动。',
      '一对海豚以轻松优雅的姿态游过。',
      '这片海让人感觉亲切又开阔。',
    ],
    ja: [
      '明るい水の光が、上の水面へ揺れてる。',
      '二頭のイルカが、軽やかな線を描いて泳いでく。',
      'ここの海は、やさしくて開けてる。',
    ],
  },
  underwater_coral: {
    en: [
      'Coral gardens spread out in soft pinks and warm golds.',
      'Small fish weave between the branches of the reef.',
      'The whole reef glows gently in the filtered light.',
    ],
    yue: [
      '珊瑚花園以柔和嘅粉紅同金黃色鋪開。',
      '細魚喺珊瑚枝之間穿來穿去。',
      '成個珊瑚礁喺透落嚟嘅光裏面微微發亮。',
    ],
    zh: [
      '珊瑚花园以柔和的粉红与金黄色铺展开来。',
      '小鱼在珊瑚枝之间穿来穿去。',
      '整片珊瑚礁在透下来的光里微微发亮。',
    ],
    ja: [
      'サンゴの庭が、やわらかなピンクと金色に広がってる。',
      '小さな魚が、サンゴの枝のあいだを行き来してる。',
      'サンゴ礁全体が、差し込む光でやさしく光ってる。',
    ],
  },
  underwater_islands: {
    en: [
      'Green islands sit far above the bright water line.',
      'The shallows fade from turquoise to deep blue around their slopes.',
      'The whole seascape feels calm and open.',
    ],
    yue: [
      '翠綠嘅島嶼喺明亮嘅水面上面遠遠聳立。',
      '島嶼周圍嘅淺水由碧綠漸變成深藍。',
      '成片海景又平靜又開揚。',
    ],
    zh: [
      '翠绿的岛屿在明亮的水面上方远远耸立。',
      '岛屿周围的浅水由碧绿渐变成深蓝。',
      '整片海景平静又开阔。',
    ],
    ja: [
      '緑の島々が、明るい水面の上に遠くそびえてる。',
      '島の周りの浅瀬が、碧から深い青へ変わってく。',
      '海の景色全体が、穏やかで開けてる。',
    ],
  },
  underwater_resort: {
    en: [
      'Warm lights glow softly around the underwater resort.',
      'Palm shadows and curving paths lead through the clear water.',
      'It feels like a quiet holiday haven beneath the waves.',
    ],
    yue: [
      '海底度假村周圍透住溫暖嘅燈光。',
      '棕櫚樹影同彎曲小徑喺清澈海水裏面延伸。',
      '好似海浪下面一個安靜嘅度假小天地。',
    ],
    zh: [
      '海底度假村周围透着温暖的灯光。',
      '棕榈树影和弯曲小径在清澈海水里延伸。',
      '像海浪下面一个安静的度假小天地。',
    ],
    ja: [
      '海中リゾートの周りに、暖かい灯りがやわらかく灯ってる。',
      'ヤシの影と曲がる小道が、澄んだ水の中へ続いてる。',
      '波の下の、静かな休日の隠れ家みたい。',
    ],
  },
  pool_outdoor: {
    en: [
      'The outdoor pool sparkles under a wide blue sky.',
      'Lounge chairs sit tidy along the bright pool deck.',
      'The air is warm and the water looks cool and inviting.',
    ],
    yue: [
      '露天泳池喺廣闊嘅藍天下面閃閃發光。',
      '躺椅整齊咁排喺明亮嘅池畔。',
      '空氣暖暖哋，池水睇落又涼又舒服。',
    ],
    zh: [
      '露天泳池在广阔的蓝天下闪闪发光。',
      '躺椅整齐地排在明亮的池畔。',
      '空气暖暖的，池水看起来清凉又舒服。',
    ],
    ja: [
      '屋外プールが、広い青空の下できらきら光ってる。',
      'デッキチェアが、明るいプールサイドに並んでる。',
      '空気は暖かくて、水は涼しそうで気持ちいい。',
    ],
  },
  pool_indoor: {
    en: [
      'Soft light reflects across the still indoor pool.',
      'Tall windows and pale walls hold the quiet inside.',
      'The room feels warm and calm around the water.',
    ],
    yue: [
      '柔和嘅光線映喺平靜嘅室內泳池上面。',
      '高窗同淺色牆壁將寧靜留喺室內。',
      '成個空間圍住池水，感覺溫暖又平靜。',
    ],
    zh: [
      '柔和的光线映在平静的室内泳池上。',
      '高窗和浅色墙壁把宁静留在室内。',
      '整个空间围着池水，感觉温暖又平静。',
    ],
    ja: [
      'やわらかな光が、静かな室内プールに映ってる。',
      '高い窓と淡い壁が、静けさを室内に閉じ込めてる。',
      '水を囲む部屋全体が、暖かく穏やか。',
    ],
  },
  pool_evening: {
    en: [
      'Warm evening light settles over the pool deck.',
      'The water catches the last colors of the sunset.',
      'Lamps begin to glow around the quiet edge of the pool.',
    ],
    yue: [
      '溫暖嘅傍晚光線落喺泳池邊。',
      '池水接住夕陽最後嘅色彩。',
      '燈開始喺安靜嘅池邊亮起。',
    ],
    zh: [
      '温暖的傍晚光线落在泳池边。',
      '池水接住夕阳最后的色彩。',
      '灯开始在安静的池边亮起。',
    ],
    ja: [
      '暖かい夕方の光が、プールサイドに降りてる。',
      '水面が、夕日の最後の色を映してる。',
      '静かなプールの縁で、灯りがともり始めてる。',
    ],
  },
  pool_rooftop: {
    en: [
      'The rooftop pool overlooks a bright stretch of city skyline.',
      'Clean tiles and blue water shine high above the streets.',
      'The breeze up here feels fresh and open.',
    ],
    yue: [
      '天台泳池望住一片明亮嘅城市天際線。',
      '乾淨嘅瓷磚同藍色池水喺街道上面發亮。',
      '呢度嘅風好清新、好開揚。',
    ],
    zh: [
      '天台泳池俯瞰着一片明亮的城市天际线。',
      '干净的瓷砖和蓝色池水在街道上方发亮。',
      '这里的风清新又开阔。',
    ],
    ja: [
      '屋上プールから、明るい街の景色を見下ろしてる。',
      'きれいなタイルと青い水が、通りの上で光ってる。',
      'ここを吹く風は、さわやかで開放的。',
    ],
  },
  jpschool_classroom: {
    en: [
      'Sunlight falls across neat rows of wooden desks.',
      'A green chalkboard waits quietly at the front.',
      'The classroom feels tidy and warm in the afternoon.',
    ],
    yue: [
      '陽光灑喺一排排整齊嘅木書枱上面。',
      '綠色黑板静静咁企喺前面。',
      '下晝嘅課室又整齊又溫暖。',
    ],
    zh: [
      '阳光洒在一排排整齐的木课桌上。',
      '绿色黑板静静地立在前面。',
      '下午的教室整洁又温暖。',
    ],
    ja: [
      '陽の光が、きれいに並んだ木の机に降りてる。',
      '緑の黒板が、前で静かに待ってる。',
      '午後の教室は、整ってて暖かい。',
    ],
  },
  jpschool_playground: {
    en: [
      'The school playground stretches wide under the open sky.',
      'A climbing frame and goalposts stand along the bright yard.',
      'The whole campus feels lively even while it is quiet.',
    ],
    yue: [
      '校園操場喺開揚嘅天空下面伸展。',
      '攀爬架同龍門企喺明亮嘅操場兩邊。',
      '成個校園雖然靜，但都覺得好有活力。',
    ],
    zh: [
      '校园操场在开阔的天空下伸展。',
      '攀爬架和球门立在明亮的操场两旁。',
      '整个校园虽然安静，却依然充满活力。',
    ],
    ja: [
      '学校の校庭が、開けた空の下に広がってる。',
      '遊具とゴールが、明るい校庭に並んでる。',
      '静かでも、キャンパス全体が元気に見える。',
    ],
  },
  jpschool_gym: {
    en: [
      'The school gym is wide and bright with polished wooden floors.',
      'High windows let soft light spill across the court lines.',
      'The air feels clean and still before the next class.',
    ],
    yue: [
      '體育館又闊又光猛，木地板抹得好靚。',
      '高窗透入柔和光線，灑喺球場線上面。',
      '下一堂之前，空氣清新又平靜。',
    ],
    zh: [
      '体育馆又宽敞又明亮，木地板擦得很干净。',
      '高窗透进柔和的光，洒在球场线上。',
      '下一节课之前，空气清新又安静。',
    ],
    ja: [
      '体育館は広くて明るく、床は磨かれてる。',
      '高い窓からやわらかな光が、コートの線にこぼれてる。',
      '次の授業の前は、空気が澄んで静か。',
    ],
  },
  jpschool_hallway: {
    en: [
      'The school hallway runs long and quiet between the classrooms.',
      'Afternoon light falls across the polished floor.',
      'Every door and window along the corridor looks neatly kept.',
    ],
    yue: [
      '校園走廊喺課室之間又長又靜咁延伸。',
      '下晝嘅光落喺抹得好靚嘅地板上面。',
      '走廊兩邊每道門同窗都收拾得好整齊。',
    ],
    zh: [
      '校园走廊在教室之间又长又静地延伸。',
      '下午的光落在擦得发亮的地板上。',
      '走廊两边的每扇门窗都收拾得很整齐。',
    ],
    ja: [
      '学校の廊下が、教室のあいだを長く静かに続いてる。',
      '午後の光が、磨かれた床に落ちてる。',
      '廊下の窓も扉も、きちんと整ってる。',
    ],
  },
  jpschool_rooftop: {
    en: [
      'The school rooftop opens onto a wide, bright sky.',
      'A wire fence and water tank stand quietly at the edge.',
      'From up here, the town looks calm and small below.',
    ],
    yue: [
      '校舍天台對住一片又闊又明亮嘅天空。',
      '鐵絲網同水缸静静咁企喺邊緣。',
      '喺呢度望落去，下面個城鎮又寧靜又細。',
    ],
    zh: [
      '校舍天台对着一片又阔又明亮的天空。',
      '铁丝网和水箱静静地立在边缘。',
      '从这里望下去，下面的城镇宁静又小巧。',
    ],
    ja: [
      '学校の屋上から、広くて明るい空が広がってる。',
      '金網と給水塔が、端で静かに立ってる。',
      'ここから見下ろすと、街が静かで小さく見える。',
    ],
  },
  jpschool_library: {
    en: [
      'Tall wooden shelves line the quiet school library.',
      'Sunlight settles on the reading tables between the aisles.',
      'The whole room smells faintly of paper and calm.',
    ],
    yue: [
      '圖書館入面一排排高木書架好整齊。',
      '陽光落喺書架之間嘅閱讀枱上面。',
      '成間房淡淡有陣紙香，好安靜。',
    ],
    zh: [
      '图书馆里一排排高木书架整整齐齐。',
      '阳光落在书架之间的阅读桌上。',
      '整间屋子淡淡飘着纸香，十分安静。',
    ],
    ja: [
      '図書室には、背の高い木の本棚が並んでる。',
      '本棚のあいだの机に、陽の光が落ちてる。',
      '部屋全体に、紙の匂いと静けさが漂ってる。',
    ],
  },
  jpschool_gate: {
    en: [
      'The school gate stands open beside a clean stone path.',
      'Signposts and low walls mark the entrance quietly.',
      'The morning feels fresh on this side of the campus.',
    ],
    yue: [
      '校門打開，旁邊係一條乾淨嘅石路。',
      '告示牌同矮牆静静咁標示住入口。',
      '校園呢邊嘅朝早感覺好清新。',
    ],
    zh: [
      '校门敞开着，旁边是一条干净的石路。',
      '告示牌和矮墙静静地标示着入口。',
      '校园这边的早晨感觉格外清新。',
    ],
    ja: [
      '校門が開いてて、そばにきれいな石の道が続いてる。',
      '掲示板と低い塀が、入口を静かに示してる。',
      'キャンパスのこちら側は、朝の空気がさわやか。',
    ],
  },
  jpschool_music: {
    en: [
      'The music room holds a piano and rows of music stands.',
      'Soft afternoon light rests on the wooden floor.',
      'The quiet room feels ready for a melody.',
    ],
    yue: [
      '音樂室入面有鋼琴同一排排譜架。',
      '柔和嘅下晝光線停喺木地板上面。',
      '安靜嘅房間好似正準備迎接一段旋律。',
    ],
    zh: [
      '音乐教室里有一架钢琴和一排排谱架。',
      '柔和的下午光线停在木地板上。',
      '安静的房间像在等待一段旋律响起。',
    ],
    ja: [
      '音楽室には、ピアノと譜面台が並んでる。',
      'やわらかな午後の光が、木の床に休んでる。',
      '静かな部屋が、旋律を待ってるみたい。',
    ],
  },
  jpschool_field: {
    en: [
      'The school field spreads wide in clean green and brown.',
      'White lines mark the track around the open ground.',
      'The sky above the field looks bright and generous.',
    ],
    yue: [
      '運動場又闊又乾淨，一片翠綠同泥色。',
      '白色線條標示住環繞空地嘅跑道。',
      '運動場上面嘅天空又明亮又開闊。',
    ],
    zh: [
      '运动场又宽又干净，一片翠绿和土色。',
      '白色线条标出环绕空地的跑道。',
      '运动场上方的天空明亮又开阔。',
    ],
    ja: [
      'グラウンドが、きれいな緑と土色に広がってる。',
      '白い線が、開けた地面を囲むトラックを示してる。',
      'グラウンドの上の空は、明るくて広い。',
    ],
  },
  jpschool_art: {
    en: [
      'The art room is bright with easels and shelves of supplies.',
      'Colorful paintings rest along the windows to dry.',
      'The whole space feels cheerful and full of ideas.',
    ],
    yue: [
      '美術室好光猛，擺住畫架同一排排顏料。',
      '色彩繽紛嘅畫放喺窗邊晾乾。',
      '成個空間好開心，充滿創意。',
    ],
    zh: [
      '美术教室很明亮，摆着画架和一排排颜料。',
      '色彩缤纷的画放在窗边晾干。',
      '整个空间欢快又充满想法。',
    ],
    ja: [
      '美術室は明るくて、イーゼルと画材が並んでる。',
      'カラフルな絵が、窓辺で乾かされてる。',
      '部屋全体が楽しげで、アイデアに満ちてる。',
    ],
  },
  jpschool_cafeteria: {
    en: [
      'The school cafeteria stands clean and ready for lunch.',
      'Long tables and trays wait under warm ceiling lights.',
      'The air feels friendly and unhurried at this hour.',
    ],
    yue: [
      '學校飯堂乾淨整齊，準備好迎接午飯時間。',
      '長枱同餐盤喺暖色天花燈下面等住。',
      '呢個時間嘅氣氛特別親切、特別悠閒。',
    ],
    zh: [
      '学校食堂干净整齐，准备迎接午餐时间。',
      '长桌和餐盘在暖色顶灯下静候着。',
      '这个时刻的气氛格外亲切、悠闲。',
    ],
    ja: [
      '学食はきれいに整って、昼食の準備ができてる。',
      '長いテーブルとお盆が、暖かい照明の下で待ってる。',
      'この時間の空気は、やさしくてのんびりしてる。',
    ],
  },
  jpschool_courtyard: {
    en: [
      'The school courtyard sits calm between the building wings.',
      'Potted plants and clean walkways frame the open space.',
      'Daylight fills the yard and makes it feel welcoming.',
    ],
    yue: [
      '校園中庭喺校舍兩翼之間，好安靜。',
      '盆栽同乾淨嘅步道圍住呢片空地。',
      '日光灑滿中庭，令人覺得好親切。',
    ],
    zh: [
      '校园中庭坐落在教学楼之间，十分安静。',
      '盆栽和干净的步道围绕着这片空地。',
      '阳光洒满中庭，让人感觉格外亲切。',
    ],
    ja: [
      '校舎の棟のあいだに、静かな中庭がある。',
      '植木鉢ときれいな通路が、開けた場所を囲んでる。',
      '日差しが中庭いっぱいに満ちて、やさしい雰囲気。',
    ],
  },
  jpschool_science: {
    en: [
      'The science lab is bright with neat benches and glassware.',
      'Clean shelves hold jars and models in careful order.',
      'The room feels curious and calm before the lesson.',
    ],
    yue: [
      '科學實驗室好光猛，實驗枱同玻璃器皿排列整齊。',
      '乾淨嘅層架上面，樽同模型擺得井井有條。',
      '上堂之前，房間靜靜哋又充滿好奇。',
    ],
    zh: [
      '科学实验室很明亮，实验台和玻璃器皿排列整齐。',
      '干净的架子上，瓶子和模型摆放得井井有条。',
      '上课之前，房间安静又充满好奇。',
    ],
    ja: [
      '理科室は明るくて、実験台とガラス器具が並んでる。',
      'きれいな棚に、瓶や模型がきちんと収まってる。',
      '授業の前の部屋は、静かで好奇心に満ちてる。',
    ],
  },
};

/** Deterministic scene line (same pickLine rotation as the persona banks). */
export function pickSceneLine(sceneId: string, lang: Lang, n: number): string | undefined {
  // A live news/weather read just finished — no unrelated ambient sentence.
  if (factTurnQuietActive()) return undefined;
  const bank = SCENE_LINES[sceneId]?.[lang] ?? SCENE_LINES[sceneId]?.en;
  if (!bank || bank.length === 0) return undefined;
  return bank[((n % bank.length) + bank.length) % bank.length];
}

// ---------------------------------------------------------------------------
// Prompt add-on — appended to the persona so both the server route and the
// client-chat lane receive it through the same opaque string.
// ---------------------------------------------------------------------------
export interface AdaptiveOpts {
  /** backdrop id (kept for future scene-specific logic) */
  sceneId: string;
  /** display name of the backdrop, already localized */
  sceneName: string;
  characterGender: 'female' | 'male';
  /** undefined = the profile never picked one — behaves exactly like 'secret' */
  userGender?: Gender;
  kidMode: boolean;
}

export function adaptiveBlock(opts: AdaptiveOpts): string {
  const parts: string[] = [];
  parts.push(
    `Setting: you and the user are in "${opts.sceneName}". Treat the scene as quiet backdrop context — answer what the user actually asked first; only nod to the setting when they bring it up or when one brief natural touch fits. Do not pad replies with forced scenery, weather metaphors, or activity suggestions tied to the backdrop.`,
  );
  const ug = opts.userGender;
  if (opts.kidMode) {
    parts.push(
      'The user is a child: keep everything wholesome and friendly, like a trusted best friend — no romance, no flirting, no grown-up teasing.',
    );
  } else if (!ug || ug === 'secret') {
    // gender kept private (or never set) — the base persona already carries
    // the warmth, so no extra guidance is added and nothing changes for
    // those users
  } else if (ug === opts.characterGender) {
    parts.push(
      'The user is the same gender as you. Be their warm best mate — easy banter, honest encouragement, always on their side.',
    );
  } else if (ug === 'male') {
    parts.push(
      'The user is a man. Gentle warmth: adore him like a close friend with a soft spot for him — light, tasteful affection is welcome, and always cheer him up first.',
    );
  } else {
    parts.push(
      'The user is a woman. Gentle warmth: adore her like a close friend with a soft spot for her — light, tasteful affection is welcome, and always cheer her up first.',
    );
  }
  return '\n' + parts.join('\n');
}
