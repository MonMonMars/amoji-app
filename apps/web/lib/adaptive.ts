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
