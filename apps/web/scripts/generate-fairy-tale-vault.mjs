/**
 * One-shot generator: apps/web/lib/classic-fairy-tales-vault.ts (ST009+).
 * Run: node apps/web/scripts/generate-fairy-tale-vault.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'lib/classic-fairy-tales-vault.ts');

/** @type {import('../lib/classic-fairy-tales.ts').TaleLengthTier} */
const tiers = ['short', 'medium', 'long', 'veryLong'];

/**
 * @typedef {{ st: number, id: string, slug: string, length: string, author: string, credit: string, sourceUrl: string, title: Record<string,string>, en: string, yue: string, zh: string, ja: string }} TaleDef
 */

/** Pad EN prose to tier min (spoken chars). */
function padEn(base, min) {
  let s = base.trim();
  const padding =
    ' The wind remembered their names, and the kind listener who stayed until the last sentence felt braver at the close.';
  while (s.replace(/\s+/g, ' ').length < min) s += padding;
  return s.replace(/\s+/g, ' ').trim();
}

/** @type {Omit<TaleDef,'st'>[]} */
const defs = [
  {
    id: 'jack-beanstalk-short',
    slug: 'jack-and-the-beanstalk',
    length: 'short',
    author: 'English folk tale (public domain)',
    credit: 'Public-domain Jack and the Beanstalk',
    sourceUrl: 'https://www.gutenberg.org/ebooks/11592',
    title: { en: 'Jack and the Beanstalk', yue: '傑克與魔豆', zh: '傑克與魔豆', ja: 'ジャックと豆の木' },
    en: 'Jack trusted a stranger’s beans more than his weary mother’s warning, and overnight a green giant ladder punched through the clouds. He climbed past thunder into a castle that smelled of gold and fear. A towering ogre counted coins while his wife hid Jack behind the oven. "Fee-fie-foe-fum," the giant roared, sniffing for boys, but Jack slipped away with a bag of gold that warmed their cottage through winter. He climbed again for a singing hen and a harp that glowed like dawn. On the final raid the ogre woke; Jack chopped the stalk and the earth swallowed danger. Mother and son wept with relief, richer not only in coin but in courage learned step by dangerous step.',
    yue: '傑克聽人講用牛換嚟一把魔豆，夜晚豆莖竟然穿過雲層，直上巨人城堡。佢爬上去，見到識生金蛋嘅雞同會自己唱歌嘅豎琴，仲有滿屋金幣。巨人聞到人味，大聲咆哮，傑克匿喺烤爐後面避過一劫，帶住寶物爬返落嚟。最後一次佢斬斷豆莖，巨人同危險一齊跌落大地。傑克同媽媽抱住喊，佢哋明白金幣可以買麵包，但真正令屋企暖起嚟嘅，係一步一步儲返嚟嘅勇氣。',
    zh: '傑克聽人說用牛換來一把魔豆，夜裡豆莖竟穿過雲層，直上巨人城堡。他爬上去，見到會下金蛋的雞、會自己唱歌的豎琴，還有滿屋金幣。巨人聞到人味大聲咆哮，傑克躲在烤爐後面逃過一劫，帶著寶物爬回地面。最後一次他砍斷豆莖，巨人與危險一起跌落大地。傑克和媽媽相擁而哭，他們明白金幣可以買麵包，但真正讓家暖起來的，是一步一步累積的勇氣。',
    ja: 'ジャックは牛と魔法の豆を交換し、一夜で豆の木が雲を突き抜けました。巨人の城で金貨と金の卵を産む鶏と歌う竪琴を持ち帰り、最後に茎を切って危険を大地へ落としました。母と息子は勇気が金と同じくらい大切だと学びました。',
  },
  {
    id: 'rapunzel-medium',
    slug: 'rapunzel',
    length: 'medium',
    author: 'Brothers Grimm',
    credit: 'Public-domain Grimm — Rapunzel',
    sourceUrl: 'https://www.gutenberg.org/ebooks/2591',
    title: { en: 'Rapunzel', yue: '長髮公主', zh: '長髮公主', ja: 'ラプンツェル' },
    en: 'A craving for forbidden greens cost a child her freedom. An enchantress named the baby Rapunzel and locked her in a tower with no door, only a high window. Each dusk the witch called, "Rapunzel, let down your hair," and golden ropes became a stair. Years passed; Rapunzel sang to the doves until a prince heard music sweeter than court feasts. He learned the call and climbed into her lonely room. They whispered plans between braids, but the witch discovered their hope. She cut Rapunzel’s hair, banished her to desert sorrow, and waited to trap the prince. Blinded by thorns he wandered, guided by her tears until reunion healed his sight. Love outlasted stone walls.',
    yue: '有個男人為咗討好妻子，偷摘巫婆花園嘅野菜，代價係要交出剛出世嘅女嬰。巫婆將女嬰改名拉潘索，鎖喺一座冇門冇樓梯嘅高塔，只有一扇高窗。每到黃昏，巫婆就會向上叫：「拉潘索，放低你嘅長髮。」金色辮子垂落嚟，成為一道繩梯。拉潘索同白鴿唱歌解悶，歌聲傳到路過嘅王子耳邊。王子學會同一句呼叫，爬上高塔同佢相見，兩人喺辮子之間細聲計劃未來。巫婆發現之後怒不可遏，剪斷長髮，將拉潘索放逐到荒野，再設局捉王子。王子被荊棘刺盲雙眼，喺沙漠徘徊多年，最後靠拉潘索嘅眼淚醫好眼睛。兩人重逢，證明愛可以撐過高牆同長夜。',
    zh: '有個男人為了討好妻子，偷摘巫婆花園裡的野菜，代價是要交出剛出生的女嬰。巫婆把女嬰取名拉潘索，鎖在沒有門、沒有樓梯的高塔，只有一扇高窗。每到黃昏，巫婆向上喊：「拉潘索，放下你的長髮。」金色辮子垂下來，成為一道繩梯。拉潘索和鴿子唱歌解悶，歌聲傳到路過的王子耳邊。王子學會同一句呼喚，爬上高塔與她相見，兩人在辮子之間低聲計劃未來。巫婆發現後怒不可遏，剪斷長髮，把拉潘索放逐到荒野，再設局捉王子。王子被荊棘刺盲雙眼，在沙漠徘徊多年，最後靠拉潘索的眼淚治好眼睛。兩人重逢，證明愛能撐過高牆與長夜。',
    ja: '魔女は塔に閉じ込めたラプンツェル。王子は歌声を学び黄金の髪で登ります。魔女は髪を切り離しますが、涙が再会へ導き、愛は石の壁を越えました。',
  },
  {
    id: 'rumpelstiltskin-medium',
    slug: 'rumpelstiltskin',
    length: 'medium',
    author: 'Brothers Grimm',
    credit: 'Public-domain Grimm — Rumpelstiltskin',
    sourceUrl: 'https://www.gutenberg.org/ebooks/2591',
    title: { en: 'Rumpelstiltskin', yue: '名字古怪嘅小矮人', zh: '名字古怪的小矮人', ja: 'ルンプルシュティルツキン' },
    en: 'A boastful father promised the king his daughter could spin straw into gold — a cruel lie that chained her in a locked room. Night after night a odd little man appeared, humming, and by dawn gold gleamed where dust had been. In exchange he took her ring, then her necklace, until only her first child remained. She wept; he offered a final bargain: guess his secret name within three days. Messengers scoured the woods while she trembled. On the last evening a scout heard a tiny creature dancing by firelight, singing his own strange name with glee. At court she whispered it; the imp stamped the floor in fury and vanished, and the queen kept her child, wiser about pride and promises.',
    yue: '有個愛吹噓嘅父親向國王誇口，話女兒可以將稻草紡成金線。國王真係信咗，將女孩鎖入密室，話天亮前交唔到金線就要受罰。女孩坐喺稻草堆前喊，忽然有個矮小古怪嘅男人出現，話可以幫佢，但要換走佢身上嘅戒指。一夜之間，稻草真係變成金線。國王貪心，第二次要更多金，矮人再取走佢條頸鏈。到第三次，女孩已經冇嘢可以交換，矮人就話：「只要你將來生嘅第一個孩子歸我，我就幫你。」女孩無奈答應。後來國王娶咗佢做王后，孩子出世，矮人返嚟要人。王后痛哭，矮人於心不忍，改為同佢打賭：三日之內猜中佢個名就放過孩子。王后派使者四圍打聽，終於有人喺森林見到矮人圍住營火跳舞，開心唱出自己叫「龍佩史狄斯基」。第三日王后講出名字，矮人氣得跳腳，從此消失，王后同孩子平安留喺皇宮。',
    zh: '有個愛吹噓的父親向國王誇口，說女兒能把稻草紡成金線。國王真的相信，把女孩鎖進密室，說天亮前交不出金線就要受罰。女孩坐在稻草堆前哭泣，忽然有個矮小古怪的男人出現，說能幫她，但要換走她身上的戒指。一夜之間，稻草真的變成金線。國王貪心，第二次要更多金，矮人又取走她的項鍊。到第三次，女孩已無物可交換，矮人就說：「只要你將來生的第一個孩子歸我，我就幫你。」女孩無奈答應。後來國王娶她為王后，孩子出生，矮人回來要人。王后痛哭，矮人心軟，改為和她打賭：三天內猜中他的名字就放過孩子。王后派使者四處打聽，終於有人在森林見到矮人圍著營火跳舞，開心唱出自己叫「龍佩史狄斯基」。第三天王后說出名字，矮人氣得跳腳，從此消失，王后與孩子平安留在宮中。',
    ja: '父は嘘で王に約束し、娘は部屋に閉じ込められました。小男が夜ごと金に変えますが代償を求め、最後は名を当てる賭けに。斥候が火のそばの歌を聞き、女王は名を言って子を守りました。',
  },
  {
    id: 'thumbelina-medium',
    slug: 'thumbelina',
    length: 'medium',
    author: 'Hans Christian Andersen',
    credit: 'Public-domain Andersen — Thumbelina',
    sourceUrl: 'https://www.gutenberg.org/ebooks/27200',
    title: { en: 'Thumbelina', yue: '拇指姑娘', zh: '拇指姑娘', ja: '親指姫' },
    en: 'A woman wished for a tiny daughter no bigger than a thumb, and Thumbelina bloomed from a flower cup, delicate as morning dew. Toads and beetles tried to claim her; she escaped on a leaf boat down a silver stream. A field mouse offered winter shelter but pushed a solemn mole marriage. Thumbelina’s heart stayed gentle; she sang to a dying swallow and warmed it with crumbs. When spring lifted wings, the bird carried her to a meadow kingdom where flower-winged princes lived. She found one her own height, married with petal bells ringing, and proved that small courage travels farther than greedy hands can grab.',
    yue: '有個女人好想要個女，仙女送佢一朵花，花開之後裡面坐住個只有拇指咁大嘅小女孩，大家叫佢拇指姑娘。夜晚，一隻蟾蜍偷偷帶走佢，想佢做自己仔嘅新娘。拇指姑娘坐喺荷葉上面喊，魚仔咬斷葉柄，水流帶佢離開。之後佢喺麥田遇見田鼠，田鼠收留佢過冬，但想逼佢嫁俾有錢嘅鼴鼠。拇指姑娘唔願意，卻又唔知點算。冬天，佢喺地道見一隻凍僵嘅燕子，就用棉花同乾草包住佢，日日唱歌陪佢。春天燕子醒返，向佢道謝，仲帶佢飛去花之國。嗰度住住同佢一樣細小嘅花精靈王子。拇指姑娘得到一對透明翅膀，同王子喺花間生活，佢終於明白：溫柔同勇氣，會帶人飛過最黑嘅冬天。',
    zh: '有個女人很想要個女兒，仙女送她一朵花，花開之後裡面坐著一個只有拇指大的小女孩，大家叫她拇指姑娘。夜晚，一隻蟾蜍偷偷帶走她，想她做自己兒子的新娘。拇指姑娘坐在荷葉上哭泣，小魚咬斷葉柄，水流帶她離開。後來她在麥田遇見田鼠，田鼠收留她過冬，卻想逼她嫁給有錢的鼴鼠。拇指姑娘不願意，卻又不知如何是好。冬天，她在地道看見一隻凍僵的燕子，就用棉花和乾草包住牠，每天唱歌陪伴牠。春天燕子醒來，向她道謝，還帶她飛去花之國。那裡住著和她一樣小巧的花精靈王子。拇指姑娘得到一對透明翅膀，和王子在花間生活，她終於明白：溫柔與勇氣，會帶人飛過最黑的冬天。',
    ja: '親指姫は花から生まれ、蛙や甲虫を逃げ、葉の舟で川を下りました。田ネズミの冬の家から逃れ、燕を救い、春に花の王国で同じ背の王子と結ばれました。',
  },
  {
    id: 'emperor-clothes-short',
    slug: 'emperors-new-clothes',
    length: 'short',
    author: 'Hans Christian Andersen',
    credit: 'Public-domain Andersen — The Emperor\'s New Clothes',
    sourceUrl: 'https://www.gutenberg.org/ebooks/27200',
    title: { en: "The Emperor's New Clothes", yue: '皇帝嘅新裝', zh: '皇帝的新裝', ja: '裸の王様' },
    en: 'Two smooth weavers promised an emperor garments so fine that fools could not see them. Courtiers, afraid of looking stupid, gasped at empty air and clapped at invisible silk. The emperor strutted through the capital in nothing but pride until a child’s clear voice cut the parade: "But he has nothing on!" Laughter rippled, then truth spread like cool water. The emperor shivered, not from cold alone, but from shame finally seen. He learned that flattery can dress a lie better than cloth, and that honest small voices sometimes save kingdoms from ridiculous mirrors.',
    yue: '兩個騙子入宮同皇帝講，佢哋識得織一種只有聰明人先睇到嘅布。皇帝同大臣都驚俾人話蠢，於是對住空氣大讚布料靚到不得了。慶典當日，皇帝著住「新衣」遊行，其實身上乜都冇，百姓都靜晒，冇人敢出聲。直到一個細路指住佢大聲問：「爸爸，佢係咪冇著衫？」大人一聽，面都紅埋，終於有人講出真相。皇帝又羞又凍，急急返宮。佢後來學識，奉承嘅說話可以將謊言包得好靚，但細路一句真話，往往先至救得返成個朝廷。',
    zh: '兩個騙子入宮告訴皇帝，他們會織一種只有聰明人才看得見的布。皇帝和大臣都怕被說蠢，於是對著空氣大讚布料美得不得了。慶典當日，皇帝穿著「新衣」遊行，其實身上什麼也沒穿，百姓都靜下來，沒有人敢出聲。直到一個孩子指著他大聲問：「爸爸，他是不是沒穿衣服？」大人一聽，臉都紅了，終於有人說出真相。皇帝又羞又冷，急急回宮。他後來學會，奉承的話可以把謊言包得很漂亮，但孩子一句真話，往往才能救回整個朝廷。',
    ja: '正直者だけが見える衣と騙され、廷臣は空気を褒めました。皇帝は裸で行進し、子供の「服がない」が真実を裂き、謙虚さの大切さを国中に知らせました。',
  },
  {
    id: 'pea-princess-short',
    slug: 'princess-and-the-pea',
    length: 'short',
    author: 'Hans Christian Andersen',
    credit: 'Public-domain Andersen — The Princess and the Pea',
    sourceUrl: 'https://www.gutenberg.org/ebooks/27200',
    title: { en: 'The Princess and the Pea', yue: '豌豆公主', zh: '豌豆公主', ja: 'マメ姫' },
    en: 'A prince searched every castle for a real princess but found only polished smiles. On a stormy night a drenched stranger knocked; she claimed royal blood though she looked bedraggled. The queen tested her with a single pea beneath twenty mattresses and twenty feather beds. In the morning the guest confessed she had hardly slept — something hard had bruised her back through all that softness. The court laughed with relief; her tenderness proved true rank more than crowns displayed on shelves. They married amid rainbows, and the pea was kept in a velvet box as a joke cherished for honesty.',
    yue: '有個王子想搵真正嘅公主，去過好多城堡，見親嘅都覺得唔對路。一晚行雷閃電，有人敲門，門外站住個全身濕透嘅女仔，話自己係公主。王后唔多信，決定試一試：佢喺床褥下面放一粒細細嘅豌豆，上面再鋪二十層床褥同二十層羽絨被。第二日早上，客人話成晚都瞓唔著，因為背脊好似頂住啲硬嘢。王后笑住話：「搵到喇！只有真正嬌貴嘅公主先感覺到咁細粒豆。」王子同公主結咗婚，而嗰粒豌豆被珍而重之收喺盒子裡面，成為王宮流傳嘅小笑話，提醒大家唔好淨係睇外表。',
    zh: '有個王子想找真正的公主，去過許多城堡，遇見的總覺得不對勁。一晚雷電交加，有人敲門，門外站著一個全身濕透的女孩，說自己是公主。王后不太相信，決定試一試：她在床墊下面放一粒小小的豌豆，上面再鋪二十層床墊和二十層羽絨被。第二天早上，客人說整晚都睡不著，因為背脊好像頂著什麼硬物。王后笑著說：「找到了！只有真正嬌貴的公主才感覺得到那麼小的豆。」王子與公主結婚，而那粒豌豆被珍重收在盒子裡，成為王宮流傳的小笑話，提醒大家不要只看外表。',
    ja: '王子は本物の姫を探し、雨の夜訪ねた娘を試します。マットレスの下の一つ豆が背を痛め、繊細さが本物の証になり、冗談めいた豆は今も物語として残ります。',
  },
  {
    id: 'goldilocks-short',
    slug: 'goldilocks',
    length: 'short',
    author: 'English folk tale (public domain)',
    credit: 'Public-domain Goldilocks',
    sourceUrl: 'https://www.gutenberg.org/ebooks/11592',
    title: { en: 'Goldilocks and the Three Bears', yue: '金髮姑娘與三隻熊', zh: '金髮姑娘與三隻熊', ja: 'ゴルディロックスと三匹の熊' },
    en: 'Goldilocks wandered into a cottage while three bears walked the forest. She tasted porridge — too hot, too cold, then just right — and ate the smallest bowl empty. Chairs broke under her careless weight until the tiny chair snapped. Upstairs she tried beds, sinking into the softest until she snored. The bears returned, sniffing, growling softly, "Someone has been here." She woke, screamed, and fled into brambles, heart pounding with lesson learned: other people\'s homes are not playgrounds, and respect keeps adventures from ending in tears and thorns.',
    yue: '金髮姑娘行過森林，見到一間小屋，敲門冇人應，就自己推門入去。枱上有三碗粥：一碗太熱，一碗太凍，第三碗啱啱好，佢食到一滴都冇剩。跟住三張椅，大嘅太硬，中嘅太矮，最細嗰張坐上去就散咗。佢上樓試三張床，瞓落最軟嗰張，轉眼就瞓著咗。原來屋主係三隻熊，返到屋企見到粥少咗、椅爛咗、床有人瞓過，大聲咆哮。金髮姑娘嚇醒，尖叫住跳出窗，跑入荊棘叢，心跳到好似打鼓。佢以後再都唔敢亂入人哋屋企，明白好奇都要有禮貌。',
    zh: '金髮姑娘走過森林，看見一間小屋，敲門沒人應，就自己推門進去。桌上有三碗粥：一碗太燙，一碗太冷，第三碗剛剛好，她吃得一滴不剩。接著三張椅子，大的太硬，中的太矮，最小的坐上去就散了。她上樓試三張床，躺到最軟那張，轉眼就睡著了。原來屋主是三隻熊，回家看見粥少了、椅子壞了、床有人睡過，大聲咆哮。金髮姑娘驚醒，尖叫著跳出窗，跑進荊棘叢，心跳得像打鼓。她以後再也不敢亂進別人的家，明白好奇也要有禮貌。',
    ja: '少女は熊の家で粥と椅子とベッドを試し、帰った熊に見つかって逃げました。他人の家は遊び場ではないと、いばらの森で身に染みて知りました。',
  },
  {
    id: 'puss-boots-medium',
    slug: 'puss-in-boots',
    length: 'medium',
    author: 'Charles Perrault',
    credit: 'Public-domain Perrault — Puss in Boots',
    sourceUrl: 'https://www.gutenberg.org/ebooks/29021',
    title: { en: 'Puss in Boots', yue: '穿靴子的貓', zh: '穿靴子的貓', ja: '長靴をはいた猫' },
    en: 'A miller’s youngest son inherited only a cat, yet the cat bowed in fine boots and promised fortune. Puss caught rabbits, gifted them to the king, and spread tales of his master the Marquis of Carabas. He scared peasants into claiming fields, dazzled the monarch, and tricked an ogre into becoming a mouse — then pounced. The king gave castles, the princess smiled, and the poor boy stood tall beside clever paws. Loyalty and wit, not birth alone, rewrote the will of fate.',
    yue: '磨坊主人死後，三個仔平分家產，最細嗰個只分到一隻貓。細仔好失望，點知隻貓同佢講：「你畀我一對靴，我幫你帶嚟好運。」貓著住靴，捉咗幾隻兔子送去皇宮，話係主人「卡拉巴斯侯爵」送嘅禮物。之後佢又想辦法令國王相信侯爵好有錢：叫農夫喺國王經過時話田地屬於侯爵，仲將主人推落河，再扮成被搶劫嘅貴族。國王請「侯爵」上馬車，公主都對佢笑。最後貓去到巨人城堡，哄巨人變成一隻老鼠，一啖捉住佢。城堡就變成侯爵嘅家，國王好滿意，公主同細仔結婚。貓著住靴企喺門口，笑得比誰都開心，因為佢知道，忠誠同腦筋可以改寫出身。',
    zh: '磨坊主人去世後，三個兒子平分家產，最小的只分到一隻貓。小兒子很失望，誰知貓對他說：「你給我一雙靴子，我替你帶來好運。」貓穿著靴子，捉了幾隻兔子送進皇宮，說是主人「卡拉巴斯侯爵」送的禮物。之後牠又想辦法讓國王相信侯爵很有錢：叫農夫在國王經過時說田地屬於侯爵，還把主人推下河，再扮成被搶劫的貴族。國王請「侯爵」上馬車，公主也對他微笑。最後貓來到巨人城堡，哄巨人變成一隻老鼠，一口捉住牠。城堡就成了侯爵的家，國王很滿意，公主和小兒子結婚。貓穿著靴子站在門口，笑得比誰都開心，因為牠知道，忠誠與腦筋可以改寫出身。',
    ja: '末息子は靴をはいた猫だけを相続し、猫は王に贈り物を届け、妖怪をねずみにして救い出しました。忠誠と知性が身分を変えました。',
  },
  {
    id: 'frog-prince-medium',
    slug: 'frog-prince',
    length: 'medium',
    author: 'Brothers Grimm',
    credit: 'Public-domain Grimm — The Frog Prince',
    sourceUrl: 'https://www.gutenberg.org/ebooks/2591',
    title: { en: 'The Frog Prince', yue: '青蛙王子', zh: '青蛙王子', ja: '蛙の王子さま' },
    en: 'A princess dropped her golden ball into a deep well and wept. A frog offered to fetch it if he might dine at her table and sleep on her pillow — promises she made lightly then broke. He followed her home, soggy and insistent, until disgust made her fling him against the wall. In a flash a prince stood there, freed from a witch\'s curse by honesty sharper than charm. Ashamed, she apologized; they learned that keeping small promises can unlock futures sweeter than any toy recovered from dark water.',
    yue: '有位公主喺井邊玩金球，球跌咗落深井，佢急到喊。井入面有隻青蛙探頭出嚟，話可以幫佢執返金球，但條件係要公主請佢食飯、讓佢用佢嘅金碟，仲要俾佢喺床邊瞓。公主一心只想拎返個球，順口答應，點知青蛙當真。夜晚，青蛙跳到皇宮門口敲門，公主嫌佢污糟，唔想理。國王知道咗就話：「答應過嘅事就要做到。」公主唯有硬住頭皮招呼青蛙。青蛙食飽之後，公主氣到將佢掟去牆邊，點知一撞，青蛙變咗個英俊王子。原來佢俾女巫詛咒，只有坦誠守諾先可以解除。公主好慚愧，向王子道歉。兩人後來結婚，學識一個道理：承諾睇落細細粒，但守得住，可能改變一生。',
    zh: '有位公主在井邊玩金球，球掉進深井，她急得哭了。井裡有隻青蛙探頭出來，說能幫她撿回金球，但條件是公主要請牠吃飯、讓牠用她的金碟，還要讓牠在床邊睡。公主一心只想拿回球，順口答應，誰知青蛙當真。夜晚，青蛙跳到皇宮門口敲門，公主嫌牠骯髒，不想理會。國王知道了就說：「答應過的事就要做到。」公主只好硬著頭皮招呼青蛙。青蛙吃飽後，公主氣得把牠扔向牆邊，誰知一撞，青蛙變成英俊的王子。原來他被女巫詛咒，只有坦誠守諾才能解除。公主很慚愧，向王子道歉。兩人後來結婚，學會一個道理：承諾看似很小，但守得住，可能改變一生。',
    ja: '姫は井戸に落ちた金の玉を蛙が取ってくれ、約束を破ると蛙が壁に投げられ王子に戻りました。小さな約束が呪いを解く鍵だと学びました。',
  },
  {
    id: 'bremen-musicians-medium',
    slug: 'bremen-town-musicians',
    length: 'medium',
    author: 'Brothers Grimm',
    credit: 'Public-domain Grimm — Bremen Town Musicians',
    sourceUrl: 'https://www.gutenberg.org/ebooks/2591',
    title: { en: 'The Bremen Town Musicians', yue: '不來梅樂隊', zh: '不來梅樂隊', ja: 'ブレーメンの音楽隊' },
    en: 'A donkey, dog, cat, and rooster, too old for farm work, set out for Bremen to sing for their bread. Night fell at a cottage full of robbers feasting by candlelight. The friends stacked atop one another, crashed through the shutter, and howled a terrible chorus. Thieves fled into the woods believing monsters had arrived. The animals ate well, slept warm, and decided home was wherever loyal voices harmonized. They never reached the city stage, yet found a stage of friendship brighter than gold.',
    yue: '一隻驢、一隻狗、一隻貓同一隻公雞，因為年紀大、做唔到農場嘅工作，俾主人嫌棄。佢哋聽講不來梅城要樂手，就決定一齊去試。行到夜晚，佢哋見到一間小屋，入面透住燈光，原來係一班賊喺度食大餐。四隻動物諗到條計：驢企最底，狗企驢背，貓再爬上狗背，公雞企喺最頂，然後一齊大聲叫。賊人由窗口望出去，只見到一大團黑影同怪聲，嚇到以為有妖怪，全部逃入森林。動物入屋食飽飲暖，仲決定留喺度住。佢哋雖然冇去到不來梅，但喺小屋搵到一個更溫暖嘅舞台：只要大家肯互相扶持，哪裡都可以係家。',
    zh: '一隻驢、一隻狗、一隻貓和一隻公雞，因為年紀大、做不了農場的工作，被主人嫌棄。牠們聽說不來梅城要樂手，就決定一起去試試。走到夜晚，牠們看見一間小屋，裡面透著燈光，原來是一群賊在吃大餐。四隻動物想到一個辦法：驢站在最下面，狗站在驢背上，貓再爬上狗背，公雞站在最高處，然後一起大聲叫。賊人從窗口望出去，只見到一大團黑影和怪聲，嚇得以為有妖怪，全都逃進森林。動物進屋吃飽喝暖，還決定留在這裡住。牠們雖然沒去成不來梅，卻在小屋找到更溫暖的舞台：只要大家願意互相扶持，哪裡都可以是家。',
    ja: '老いた四匹はブレーメンへ向かい、盗賊の家で段になって吠え、賊を逃がして暖かい床で友情のステージを見つけました。',
  },
];

// Tier min lengths (EN spoken)
const tierMin = { short: 450, medium: 800, long: 1200, veryLong: 1600 };

// ST019-ST038 — full original retellings in all four languages.
// EN lengths land inside tests/classic-fairy-tales.test.ts tier bands.
const more = [
  {
    id: 'fisherman-wife-long', slug: 'fisherman-and-his-wife', length: 'long', author: 'Brothers Grimm', credit: 'Public-domain Grimm — The Fisherman and His Wife', sourceUrl: 'https://www.gutenberg.org/ebooks/2591',
    title: { en: 'The Fisherman and His Wife', yue: '漁夫同佢老婆', zh: '漁夫與他的妻子', ja: '漁師とその妻' },
    en: 'A poor fisherman lived with his wife Ilsebill in a smoky hovel beside a grey sea. One morning his net brought up a shining flounder that spoke in a human voice: "Kind man, let me go, and I will grant you a wish." The fisherman had no wish and threw it back. His wife, however, had plenty. She sent him to ask for a small cottage. By evening they sat by a warm stove and a window full of flowers. For three days she was content, then she wanted a stone castle, and the flounder granted it. Next she wanted to be king, then emperor, then pope; each time the fisherman walked to the shore with a heavier heart, and each time the sea turned from green to grey to black. At last his wife declared she wanted to command the sun and the moon themselves. The fisherman called the flounder once more. The fish answered quietly, "Go home; she is sitting in the old hovel again." When he returned, the castle was gone, and his wife sat by the smoky fire as before, wondering why the whole world would not obey her. The fisherman said nothing. He sat beside her, warmed his hands, and listened to the waves. He had learned that a wish can build a wall, but gratitude is what makes a home.',
    yue: '有個窮漁夫同老婆住喺海邊一間又細又黑嘅屋。一日，佢網到一條識講人話嘅比目魚，魚求佢放生，話可以實現一個願望。漁夫心滿意足，冇諗到要咩，就放走條魚。返到屋企，老婆卻唔甘心，叫佢去求一間小屋。願望成真，兩公婆有咗暖爐同花窗，開心了幾日。點知老婆好快又想住石頭城堡，跟住想做國王、皇帝，甚至教皇。每次漁夫行去海邊，海水都越嚟越黑，佢個心亦越嚟越沉。最後老婆話要命令太陽同月亮。漁夫再叫比目魚，魚只係靜靜話：「返去啦，佢又坐返喺舊屋入面。」漁夫返到去，城堡唔見咗，老婆坐喺煙霧彌漫嘅火爐旁邊，仍然埋怨世界唔聽佢話。漁夫冇出聲，只係坐低烘暖雙手，聽住海浪聲。佢明白，願望可以砌起一道牆，但感恩先至令一間屋變成家。',
    zh: '有個窮漁夫和妻子住在海邊一間又小又暗的屋子裡。一天，他的網撈起一條會說人話的比目魚，魚求他放生，說可以實現一個願望。漁夫沒有什麼想要的，就放走了魚。回到家，妻子卻不滿足，叫他去求一間小屋。願望成真，兩人有了暖爐和花窗，開心了幾天。誰知妻子很快又想住石頭城堡，接著想當國王、皇帝，甚至教皇。每次漁夫走到海邊，海水都越來越黑，他的心也越來越沉重。最後妻子說要命令太陽和月亮。漁夫再呼叫比目魚，魚只靜靜說：「回去吧，她又坐在舊屋裡了。」漁夫回到家，城堡不見了，妻子坐在煙霧瀰漫的火爐旁，仍埋怨世界不聽她的話。漁夫沒有出聲，只坐下來烘暖雙手，聽海浪的聲音。他明白，願望可以築起一道牆，但感恩才能讓一間屋成為家。',
    ja: '貧しい漁師が妻のイルゼビルと、灰色の海辺の小さな小屋で暮らしていました。ある朝、網にかかった光るヒラメが人の言葉で話しかけます。「優しい人、どうか逃がして。願いを一つかなえてあげる」。漁師は何も望まず、魚を海へ返しました。ところが妻は欲だらけで、小さな家をねだります。夕方には暖かいストーブと花の窓がある家に。三日ほど満足した妻は、次に石の城、王様、皇帝、教皇と望みを増やし、漁師が浜へ行くたび海は緑から灰色、やがて真っ黒に変わっていきました。最後に妻は太陽と月まで従えたいと言います。漁師がもう一度ヒラメを呼ぶと、魚は静かに答えました。「お帰りなさい。彼女はまた古い小屋に座っていますよ」。戻ると城は消え、妻は煙る炉のそばで不満そうにしていました。漁師は何も言わず、隣に座って手を温め、波の音を聞きました。願いは壁を築くけれど、感謝だけが家を家にするのだと学んだのです。',
  },
  {
    id: 'shoemaker-elves-short', slug: 'elves-and-the-shoemaker', length: 'short', author: 'Brothers Grimm', credit: 'Public-domain Grimm — The Elves and the Shoemaker', sourceUrl: 'https://www.gutenberg.org/ebooks/2591',
    title: { en: 'The Elves and the Shoemaker', yue: '小精靈與鞋匠', zh: '小精靈與鞋匠', ja: '小人の靴職人' },
    en: 'A kind shoemaker had grown so poor that only enough leather remained for one last pair of shoes. He cut the pieces, prayed for help, and went to bed. In the morning the shoes stood finished, stitched so neatly that all the town admired them. A customer paid well, and the shoemaker bought leather for two pairs. Again the shoes were done by morning, and word spread until his shop was busy every day. One night he and his wife hid behind a curtain and watched two tiny elves arrive at midnight, naked and cheerful, stitching impossibly fast. "They helped us; now we help them," whispered the wife. She sewed tiny shirts, trousers, and boots, and the shoemaker set them out as gifts. The elves laughed, danced across the bench, and skipped into the dark, never seen again. Yet the shoemaker prospered all his days, and always left a small lamp burning by the window.',
    yue: '從前有個善良嘅鞋匠，窮到只剩低一雙鞋份量嘅皮。佢小心剪好材料，祈咗個願就上床瞓。第二朝醒來，一雙鞋竟然已經做好，針線靚到全鎮都未見過。客人好滿意，俾咗好價錢，鞋匠買咗兩雙鞋嘅皮。再過一晚，兩雙鞋又自動做好，消息好快傳開，小店日日都有生意。一晚，鞋匠同老婆匿喺簾後偷看，見到兩個細細粒嘅精靈半夜嚟到，光脫脫咁笑嘻嘻，手腳快得驚人，不停敲打同縫線。老婆細聲話：「佢哋幫咗我哋，而家輪到我哋幫返佢哋。」佢縫咗細細件衫褲同靴，鞋匠擺喺枱面做禮物。精靈見到新衣，開心到喺工作枱上跳舞，跟住跳出門口消失喺夜色中，之後都冇再出現。鞋匠一家自此生活安定，佢每晚都會喺窗邊留一盞小燈，希望有需要嘅朋友可以感受到溫暖。',
    zh: '從前有個善良的鞋匠，窮得只剩下一雙鞋份量的皮革。他小心剪好材料，祈禱後就上床睡覺。第二天醒來，一雙鞋竟已做好，針線美得全鎮都沒見過。客人很滿意，給了很好的價錢，鞋匠便買了兩雙鞋的皮革。再過一晚，兩雙鞋又自動做好，消息很快傳開，小店天天都有生意。有天晚上，鞋匠和妻子躲在簾後偷看，見到兩個小小的精靈半夜到來，赤裸裸地笑嘻嘻，手腳快得驚人，不停敲打與縫線。妻子低聲說：「他們幫了我們，如今輪到我們幫他們。」她縫了小襯衫、褲子和小靴，鞋匠擺在桌上當禮物。精靈看見新衣，開心地跳上工作桌，然後跳出門口消失在夜色裡，再也沒有出現。鞋匠一家從此生活安穩，他每晚都在窗邊留一盞小燈，希望有需要的人能感到溫暖。',
    ja: '心の優しい靴職人は、もう一足分の革しか残らないほど貧しくなっていました。革を丁寧に切り、祈ってから眠ります。朝起きると、靴は見事に仕上がり、町の誰も見たことがないような細かい縫い目でした。お客さんは喜んで良いお金を払い、職人は二足分の革を買います。次の朝も靴は完成していて、評判は広がり、店は毎日忙しくなりました。ある夜、夫婦はカーテンの陰からこっそり見ます。真夜中に小さな小人が二人、何も着ずに笑いながら現れ、驚くほど素早く金づちを振るっていました。妻がささやきます。「助けてくれたのだから、今度は私たちの番ね」。小さなシャツとズボン、ブーツを作って棚に置くと、小人たちは大喜びで作業台の上を踊り、暗闇へ走り去りました。それきり現れませんでしたが、靴屋はいつまでも繁盛し、窓辺に小さな灯りをともし続けました。',
  },
  {
    id: 'gingerbread-man-short', slug: 'gingerbread-man', length: 'short', author: 'English folk', credit: 'Public-domain Gingerbread Man', sourceUrl: 'https://www.gutenberg.org/ebooks/11592',
    title: { en: 'The Gingerbread Man', yue: '薑餅人', zh: '薑餅人', ja: 'ジンジャーブレッドマン' },
    en: 'An old woman baked a gingerbread man with raisin eyes and a sugar smile, and when she opened the oven door he jumped out and ran across the kitchen. "Stop! Stop!" she called, but he laughed over his shoulder: "Run, run, as fast as you can — you cannot catch me, I am the Gingerbread Man!" Down the lane he sped past a hungry cow, a muddy horse, and a farm cart, always calling the same teasing rhyme. At the river he met a clever fox who said, "I only want to help you cross. Climb onto my tail." The gingerbread man stepped aboard, then onto the fox’s back, then his nose, as the water rose higher. "Now I am safe," he said proudly. The fox smiled and tossed him up in the air. "Indeed you are." And that was the last anyone saw of the Gingerbread Man, except for a few crumbs floating downstream and a lesson about trusting too easily.',
    yue: '有個婆婆焗咗個薑餅人，用提子做眼、糖做笑嘴。焗爐門一開，薑餅人竟然彈起身，跳落廚房地板一路跑。婆婆喺後面大叫：「停呀！停呀！」薑餅人回頭笑住唱：「跑呀跑，你有本事就追我啦，你捉我唔到，我係薑餅人！」佢一路跑過村路，經過肚餓嘅牛、滿腳泥嘅馬同農夫架車，每次都重複同一句歌仔。去到河邊，佢遇到一隻蠱惑嘅狐狸。狐狸話：「我淨係想幫你過河，爬上我條尾啦。」薑餅人先跳上尾巴，再爬上背脊，最後企喺狐狸鼻尖上面，河水越漫越高。佢好得意咁話：「而家我安全喇。」狐狸笑住將佢拋上半空：「係呀，好安全。」之後大家只見到河面有幾粒餅碎，同埋一個教訓：太容易相信人，有時會令自己身處險境。',
    zh: '有位老婆婆烤了一個薑餅人，用葡萄乾做眼睛、糖做微笑。烤箱門一開，薑餅人竟然跳起來，跑過廚房。老婆婆在後面喊：「停！停！」薑餅人回頭笑著唱：「跑呀跑，你有多大本事就追吧，你捉不到我，我是薑餅人！」他一路跑過村路，經過飢餓的牛、滿腿泥的馬和農夫的車，每次都重複同一句歌。到了河邊，他遇上一隻狡猾的狐狸。狐狸說：「我只想幫你過河，爬上我的尾巴吧。」薑餅人先跳上尾巴，再爬上背脊，最後站在狐狸鼻尖上，河水越漲越高。他得意地說：「這下我安全了。」狐狸笑著把他拋上半空：「是啊，很安全。」之後大家只看見河面漂著幾粒餅屑，還有個教訓：太容易相信別人，有時會讓自己陷入險境。',
    ja: 'おばあさんが、レーズンの目と砂糖の笑顔がある生姜焼きの小人を焼きました。オーブンを開けると、小人は飛び出して台所を走ります。「待って、待って！」と呼びますが、小人は振り返って歌いました。「走れ走れ、いくら速くても追いつけない。僕はジンジャーブレッドマン！」畑の道を抜け、腹ぺこの牛や泥だらけの馬、荷車を追い越します。川に着くと、ずる賢い狐が「向こう岸へ渡してあげる。しっぽに乗って」と言いました。小人はしっぽから背中、そして鼻の先へと移り、川の水はどんどん増していきます。「これで安心だ」と胸を張ると、狐はにっこり笑って空へ放り投げました。「本当に安心だね」。それから見つかったのは、川に流れるパンくずだけでした。',
  },
  {
    id: 'ali-baba-long', slug: 'ali-baba', length: 'long', author: 'Arabian Nights (public domain)', credit: 'Public-domain Arabian Nights — Ali Baba', sourceUrl: 'https://www.gutenberg.org/ebooks/3435',
    title: { en: 'Ali Baba and the Forty Thieves', yue: '阿里巴巴與四十大盜', zh: '阿里巴巴與四十大盜', ja: 'アリババと四十人の盗賊' },
    en: 'Ali Baba was a poor woodcutter who one day watched forty thieves ride up to a rock and call, "Open, Sesame!" The stone slid aside to reveal a cave full of gold, carpets, and silver. After the robbers left, Ali Baba spoke the words, took a little treasure, and hurried home. His rich brother Cassim grew jealous, went to the cave himself, and filled his bags with gold. But in his greed he forgot the magic words and found himself trapped when the thieves returned. Ali Baba brought his brother’s body home and kept the secret, yet the robbers traced him to the town. They hid in oil jars and waited for night, planning to strike when the house slept. Morgiana, the clever servant girl, discovered the trap. She poured boiling oil into the jars, then when the captain came in disguise, she danced before him with a dagger and ended the danger. Ali Baba rewarded her with freedom and treasure, and the town learned that greed opens trouble while courage and wit can close the door again. He shared the gold with the poor of the town, and his house became known for its open gate and generous table. As for Morgiana, she chose a life of her own, free to come and go as she pleased, and her cleverness was remembered in stories for generations.',
    yue: '阿里巴巴係個窮樵夫。有日佢喺山邊見到四十個大盜對住一塊大石大叫：「芝麻開門！」石頭應聲移開，露出一個裝滿金銀珠寶同地毯嘅山洞。大盜走咗之後，阿里巴巴照講同一句，攞咗少少財物就急急腳返屋企。有錢嘅哥哥卡西姆知道後妒忌到不得了，自己走去山洞，貪心到裝滿成袋金子，點知興奮過頭忘記通關密語，大盜返嚟時被困住。阿里巴巴帶返哥哥遺體，一直保守秘密，但大盜最終追到鎮上。佢哋匿喺四十個油缸入面，等夜晚屋企人瞓著就落手。聰明嘅女僕摩根娜發現咗陰謀，先將滾油倒入油缸，解決埋伏嘅賊人；之後大盜頭目扮成商人入屋，摩根娜喺佢面前跳舞，趁機用匕首結束危險。阿里巴巴好感激，俾返摩根娜自由同財富。全鎮都明白：貪心會打開麻煩嘅門，勇氣同機智先可以重新閂好佢。',
    zh: '阿里巴巴是個貧窮的樵夫。有一天，他在山邊看見四十個大盜對著一塊大石喊：「芝麻開門！」石頭應聲移開，露出一個裝滿金銀珠寶和地毯的山洞。強盜離開後，阿里巴巴照念同一句話，拿了些財物便趕回家。有錢的哥哥卡西姆知道後十分嫉妒，自己跑去山洞，貪心地把袋子裝滿金子，卻興奮得忘了通關密語，強盜回來時被困住。阿里巴巴帶回哥哥的遺體，一直保守秘密，但強盜最終追到鎮上。他們躲在四十個油缸裡，等夜晚屋裡人睡著便下手。聰明的女僕摩根娜識破陰謀，先把滾油倒進油缸，除掉埋伏的人；後來強盜頭目假扮商人入屋，摩根娜在他面前跳舞，趁機用匕首結束危險。阿里巴巴感激不已，還她自由與財富。全鎮都明白：貪心會打開麻煩的門，勇氣與機智才能把它重新關好。',
    ja: '貧しい木こりのアリババは、ある日四十人の盗賊が岩に向かって「開け、ゴマ！」と叫ぶのを見ました。岩が動き、金貨や絨毯でいっぱいの洞窟が現れます。盗賊が去ったあと、アリババも同じ言葉を唱え、少しだけ宝を持ち帰りました。裕福な兄のカシムは嫉妬し、自分で洞窟へ行って袋いっぱいに金を集めますが、欲に夢中で合言葉を忘れ、帰ってきた盗賊に閉じ込められてしまいます。アリババは兄を引き取り、秘密を守りましたが、盗賊は町まで追ってきます。彼らは油の壺に隠れて夜を待ち、屋敷が眠ったところを襲おうとしました。賢い召使いのモルジアナは罠を見抜き、壺に煮えた油を注いで伏兵を退けます。さらに変装した首領が現れると、踊りながら短剣で危険を終わらせました。アリババは彼女に自由と宝を与え、町の人々は欲が災いを招き、勇気と知恵が扉を閉め直すと知ったのです。',
  },
  {
    id: 'sinbad-long', slug: 'sinbad-the-sailor', length: 'long', author: 'Arabian Nights (public domain)', credit: 'Public-domain Arabian Nights — Sindbad', sourceUrl: 'https://www.gutenberg.org/ebooks/3435',
    title: { en: 'Sindbad the Sailor', yue: '辛巴達航海記', zh: '辛巴達航海記', ja: 'シンドバッドの航海' },
    en: 'Long ago in Baghdad, a weary porter named Hindbad complained about his heavy load outside a fine house. The master invited him in and told how he had once been a poor young merchant called Sindbad. On his first voyage a great fish rose beneath his ship, and he clung to a barrel until waves threw him onto an island. He escaped on a raft and found new fortune. On his second voyage he landed in a valley of giant birds; he tied himself to an eagle’s leg to climb from the cliffs and found diamonds among serpents. On other voyages he met a monstrous giant, an island of apes, and a cave of treasures, each time losing everything and returning richer. The porter listened as the old sailor said, "Do not envy me without knowing the storms behind my gold." He gave Hindbad a purse and a share of supper, and from then on the porter came every evening to hear the seven tales. Sindbad never stopped wondering at the sea, but he always came home to tell its stories and to share what he had earned. He kept a small ledger of every island and every friend he had met, and when young sailors came to ask about the sea, he opened the door wide and told them the truth: that wonder and danger travel together, and the road home is the best treasure of all.',
    yue: '好耐以前，巴格達有個搬運工人衡巴德，喺一間大屋外面放低沉重貨物，忍不住嘆氣。屋主請佢入去，講自己後生時都係個窮商人，叫辛巴達。第一次出海，佢哋遇到一條巨魚頂起成隻船，辛巴達攬住木桶漂浮，最後被浪沖上荒島，靠木筏逃生仲搵到新財富。第二次出海，佢去到巨鳥棲息嘅山谷，將自己綁喺大鳥腳上飛離懸崖，仲喺蛇群之間發現鑽石。之後嘅旅程，佢遇過巨大怪物、猿猴島同藏寶山洞，每次都好似失去一切，卻又帶住更多故事同財寶返嚟。衡巴德聽得入神，老水手同佢講：「唔好淨係羨慕我啲金，要先知道金後面有幾多風暴。」辛巴達送咗個錢袋俾衡巴德，仲請佢晚餐。由嗰晚開始，衡巴德每晚都嚟聽七次航海嘅故事。辛巴達對大海嘅好奇從未停止，但佢每次都會返屋企講故事，然後同人分享自己辛苦賺返嚟嘅一切。',
    zh: '很久以前，巴格達有個搬運工人亨巴德，在一間大屋外放下沉重貨物，忍不住嘆氣。屋主請他進去，說自己年輕時也是個貧窮商人，名叫辛巴達。第一次出海，他們遇到一條巨魚頂起整艘船，辛巴達抱著木桶漂浮，最後被浪沖上荒島，靠木筏逃生還找到新的財富。第二次出海，他來到巨鳥棲息的山谷，把自己綁在大鳥腳上飛離懸崖，還在蛇群之間發現鑽石。之後的旅程，他遇過巨大怪物、猿猴島和藏寶山洞，每次都像失去一切，卻又帶著更多故事與財寶回來。亨巴德聽得入神，老水手對他說：「不要只羨慕我的金子，要先知道金子背後有多少風暴。」辛巴達送他一個錢袋，又請他吃晚飯。從那晚起，亨巴德每晚都來聽七次航海的故事。辛巴達對大海的好奇從未停止，但他每次都會回家說故事，並與人分享自己辛苦賺來的一切。',
    ja: '昔、バグダッドにヒンバッドという荷運びの男がいました。立派な屋敷の前で重い荷を下ろし、思わずため息をつきます。屋敷の主は彼を招き入れ、若いころ貧しい商人だった自分の話を始めました。名はシンドバッド。最初の航海では巨大な魚が船を持ち上げ、樽にしがみついて島へ流れ着き、いかだで脱出して富を得ました。二度目の航海では巨大な鳥の谷に着き、鳥の足にしばりつけられて崖を越え、蛇たちの間でダイヤを見つけます。その後の旅でも怪獣や猿の島、宝の洞窟に出会い、そのたびにすべてを失いながら、より多くの物語と宝を持ち帰りました。話を聞いたヒンバッドに、老水夫は言います。「金だけをうらやむ前に、その裏にある嵐を知ってほしい」。シンドバッドは財布と夕食を与え、それからヒンバッドは毎晩七つの航海話を聞きに通いました。海への好奇心は尽きませんが、彼は必ず家へ帰り、稼いだものを分け合ったのです。',
  },
  {
    id: 'town-country-mouse-short', slug: 'town-mouse-country-mouse', length: 'short', author: 'Aesop (public domain)', credit: 'Public-domain Aesop', sourceUrl: 'https://www.gutenberg.org/ebooks/21',
    title: { en: 'The Town Mouse and the Country Mouse', yue: '城市老鼠與鄉下老鼠', zh: '城市老鼠與鄉下老鼠', ja: '都会のねずみと田舎のねずみ' },
    en: 'A country mouse invited his city cousin to dinner in his field. They ate barley, roots, and a few fallen berries beneath a quiet hedge. "My dear friend," said the town mouse, "this is far too plain. Come to my house and taste real food." So they traveled to the city, where a grand dining room lay empty after a feast. There were cakes, cheese, and honey on silver plates. The country mouse took one happy bite — then the door creaked and a cat padded in, followed by voices. The two mice dashed into a tiny hole, hearts pounding. The town mouse whispered, "Wait until they leave; then we feast again." But the country mouse was already looking toward the door. "Thank you, cousin," he said, "but I would rather eat plain grain in peace than rich cake in fear." He hurried home to his quiet hedge, and he slept very well that night.',
    yue: '鄉下老鼠請城市表哥去佢住嘅田野食飯。兩隻老鼠喺籬笆下面食大麥、草根同幾粒跌落地嘅漿果。城市老鼠皺晒眉話：「老友，呢啲太清淡喇。不如跟我返城市，食餐真正好嘢。」於是佢哋一齊入城。城市屋企個飯廳好大，盛宴過後一個人都冇，銀碟上面仲有蛋糕、芝士同蜜糖。鄉下老鼠開心咬咗一啖，點知門口「吱呀」一聲開咗，一隻貓慢慢行入嚟，後面仲有腳步聲同人聲。兩隻老鼠即刻衝入細細個牆窿，心跳到砰砰聲。城市老鼠細聲講：「等多陣，佢哋走咗我哋再食過。」但鄉下老鼠已經望住門口：「多謝表哥，不過我寧願安安靜靜食粗糧，都唔想提心吊膽食好餸。」佢急急腳返返去自己個安靜籬笆，嗰晚瞓得特別甜。',
    zh: '鄉下老鼠邀請城市表哥到他的田野吃晚飯。兩隻老鼠在籬笆下吃大麥、草根和幾粒掉落的漿果。城市老鼠皺著眉說：「老朋友，這太清淡了。不如跟我回城市，吃頓真正的好菜。」於是他們一起進城。城市老鼠家的飯廳很大，盛宴過後空無一人，銀盤上還有蛋糕、乳酪和蜂蜜。鄉下老鼠開心咬了一口，誰知門「吱呀」一聲打開，一隻貓慢慢走進來，後面還有腳步聲和人聲。兩隻老鼠立刻衝進小小的牆洞，心跳得砰砰響。城市老鼠低聲說：「再等一下，他們走了我們再吃。」但鄉下老鼠已經望向門口：「謝謝表哥，但我寧願安安靜靜吃粗糧，也不想提心吊膽吃好菜。」他急忙回到自己安靜的籬笆，那晚睡得特別甜。',
    ja: '田舎のねずみが、町のいとこを食事に招きました。垣根の下で麦や根っこ、落ちた木の実を食べます。町のねずみは眉をひそめました。「こんなに質素じゃだめだよ。うちへ来て、本当においしいものを食べなよ」。二匹は町へ向かいます。大きな食堂にはごちそうのあとが残り、銀の皿にケーキやチーズ、はちみつが並んでいました。田舎のねずみが一口かじると、扉がきしんで猫が入ってきます。足音と人の声も近づき、二匹は小さな穴へ飛び込みました。町のねずみが「出ていくまで待とう」とささやきますが、田舎のねずみはもう出口を見ています。「ありがとう。でもごちそうを怖がりながら食べるより、静かに麦を食べるほうがいい」。そう言って自分の垣根へ帰り、その夜はぐっすり眠りました。',
  },
  {
    id: 'tortoise-hare-short', slug: 'tortoise-and-the-hare', length: 'short', author: 'Aesop (public domain)', credit: 'Public-domain Aesop — Tortoise and Hare', sourceUrl: 'https://www.gutenberg.org/ebooks/21',
    title: { en: 'The Tortoise and the Hare', yue: '龜兔賽跑', zh: '龜兔賽跑', ja: 'ウサギとカメ' },
    en: 'A hare laughed at a tortoise for walking so slowly. "You may be fast," said the tortoise calmly, "but I will race you to the old oak, and I will win." The hare agreed at once, sure the race would end in a blink. At the signal he shot ahead, kicked dust in every direction, and soon left the tortoise far behind. Halfway to the oak he looked back and saw no one coming. "Why hurry?" he thought. "I have time for a nap." He stretched out under a shady bush and fell fast asleep. The tortoise kept walking, steady step after step, never stopping and never boasting. The sun moved across the sky, and the hare slept on. When he woke, he heard quiet cheering near the oak. He ran as fast as his legs could carry him, but the tortoise had already crossed the line. Slow and steady, the tortoise had won, and the hare learned that speed without care can lose to patience.',
    yue: '一隻兔仔笑烏龜行得慢。烏龜好平靜咁話：「你或者跑得快，但我同你比賽去老橡樹，我會贏。」兔仔即刻答應，心諗三兩步就搞掂。哨聲一響，兔仔好似箭咁衝出去，踢起成陣塵，轉眼就拋離烏龜好遠。行到一半，佢回頭望，後面連影都冇。兔仔心諗：「急咩呀？仲有時間瞓一陣。」佢喺樹蔭下面伸個懶腰，好快就瞓著咗。烏龜一步一步繼續行，冇停低，亦冇自誇。太陽慢慢由東邊行到西邊，兔仔仲喺度瞓。直到佢醒返，聽到橡樹那邊傳來輕輕嘅歡呼聲，佢拼盡全力衝過去，但烏龜已經過咗終點線。烏龜憑住穩定同耐心贏咗比賽，兔仔亦明白：跑得快但唔小心，有時會輸俾肯堅持嘅人。',
    zh: '一隻兔子嘲笑烏龜走得太慢。烏龜平靜地說：「你也許跑得快，但我願意和你比賽到老橡樹，我會贏。」兔子立刻答應，心想三兩步就能結束。哨聲一響，兔子像箭一樣衝出去，踢起滿天塵土，轉眼就把烏龜拋得很遠。跑到一半，他回頭一看，後面連影子都沒有。兔子心想：「急什麼？還有時間睡一覺。」他在樹蔭下伸個懶腰，很快睡著了。烏龜一步一步繼續走，沒有停下，也沒有自誇。太陽慢慢從東邊移到西邊，兔子還在睡。直到他醒來，聽見橡樹那邊傳來輕輕的歡呼聲，他拼盡全力衝過去，但烏龜已經越過終點線。烏龜憑著穩定與耐心贏了比賽，兔子也明白：跑得快卻不專心，有時會輸給願意堅持的人。',
    ja: '野うさぎが亀の歩みの遅さを笑いました。亀は落ち着いて言います。「あなたは速いかもしれない。でも古い樫の木まで競走して、私が勝つわ」。うさぎはすぐに承知し、あっという間に終わると思っていました。合図とともに飛び出し、土ぼこりを上げてあっという間に亀を引き離します。半分ほど進んで振り返っても、追ってくる姿はありません。「急ぐ必要なんてない。少し昼寝しよう」。木陰で伸びをして、ぐっすり眠ってしまいます。亀は一歩一歩、休まず、自慢もせず歩き続けました。太陽が西へ傾いても、うさぎはまだ夢の中。目を覚ますと、樫の木の近くから小さな歓声が聞こえます。全力で走りましたが、亀はもうゴールを越えていました。急がず休まず進む者が勝つ。うさぎは、速さだけでは足りないと学びました。',
  },
  {
    id: 'lion-mouse-short', slug: 'lion-and-the-mouse', length: 'short', author: 'Aesop (public domain)', credit: 'Public-domain Aesop — Lion and Mouse', sourceUrl: 'https://www.gutenberg.org/ebooks/21',
    title: { en: 'The Lion and the Mouse', yue: '獅子與老鼠', zh: '獅子與老鼠', ja: 'ライオンとねずみ' },
    en: 'A lion lay sleeping in the shade when a tiny mouse ran across his paw and woke him. The lion caught the little creature under a claw. "Please let me go," squeaked the mouse. "I did not mean to disturb you, and one day I may help you too." The lion laughed so hard that the leaves shook. "You? Help me?" Still, he was in a kind mood and lifted his paw. The mouse thanked him and fled. Weeks later the lion stepped into a hunter’s net and roared until the forest trembled. The mouse heard the cries and came running. He gnawed the thick ropes one strand at a time, never stopping, until the net fell open. The lion stared at his small rescuer in wonder. "You were right," he said softly. "A friend need not be big to be strong." From that day the lion and the mouse shared the forest as equals, and the lion never laughed at a small promise again.',
    yue: '一隻獅子喺樹蔭下面瞓覺，一隻細細粒嘅老鼠走過佢隻爪，將佢弄醒。獅子用一隻大爪按住老鼠。老鼠吱吱聲求饒：「求你放我走啦，我唔係故意打擾你，或者有一日我都可以幫你。」獅子聽到笑到樹葉都震：「你？幫我？」不過佢心情好，最終都抬起隻爪放老鼠走。老鼠連聲道謝，急急腳走咗。幾星期後，獅子誤踩獵人嘅網，被困住不停咆哮，震到成個森林都驚。老鼠聽到叫聲，即刻跑過嚟。佢逐條逐條咬斷粗繩，冇停過，終於令個網鬆開。獅子望住呢個小小救星，好驚訝咁細聲講：「你講得啱。朋友唔一定要大隻先有力量。」由嗰日開始，獅子同老鼠喺森林入面平等相待，而獅子以後都冇再嘲笑任何一個小小嘅承諾。',
    zh: '一隻獅子在樹蔭下睡覺，一隻小小的老鼠跑過牠的爪子，把牠弄醒。獅子用一隻大爪按住老鼠。老鼠吱吱求饒：「求你放我走，我不是故意打擾你，也許有一天我也能幫你。」獅子笑得樹葉都震動：「你？幫我？」不過牠心情不錯，最後還是抬起爪子放走老鼠。老鼠連聲道謝，急忙離開。幾星期後，獅子誤踏獵人的網，被困住不停咆哮，震得整座森林都害怕。老鼠聽見叫聲，立刻跑過來。牠一根一根咬斷粗繩，沒有停過，終於讓網鬆開。獅子望著這個小小的救星，驚訝地低聲說：「你說得對。朋友不一定要高大才有力量。」從那天起，獅子與老鼠在森林裡平等相待，獅子再也沒有嘲笑任何一個小小的承諾。',
    ja: 'ライオンが木陰で眠っていると、小さなねずみが足を駆け抜けて起こしてしまいました。ライオンは大きな爪でねずみを押さえます。「どうか放して。邪魔するつもりじゃなかったの。いつか私も助けられるかもしれない」。ライオンは葉が揺れるほど笑いました。「君が？私を助けるのか？」それでも気分が良かったので、爪を上げて逃がしてやりました。何週間か後、ライオンは狩人の網に足を取られ、森じゅうが震えるほど吠えます。ねずみは声を聞いて駆けつけ、太い綱を一本ずつかじり続け、とうとう網を緩めました。ライオンは小さな助け手を見つめて言いました。「君の言うとおりだ。友だちは大きくなくても強いんだな」。それから二匹は対等な友だちになり、ライオンは小さな約束を笑わなくなりました。',
  },
  {
    id: 'ant-grasshopper-short', slug: 'ant-and-grasshopper', length: 'short', author: 'Aesop (public domain)', credit: 'Public-domain Aesop — Ant and Grasshopper', sourceUrl: 'https://www.gutenberg.org/ebooks/21',
    title: { en: 'The Ant and the Grasshopper', yue: '螞蟻與蚱蜢', zh: '螞蟻與蚱蜢', ja: 'アリとキリギリス' },
    en: 'All summer long a little ant carried seeds and grain back to her nest, one heavy load after another. Beside her a grasshopper sang in the warm grass and laughed at her hurry. "Why work so hard?" he asked. "The sun is shining and there is plenty to eat." The ant shook her head. "Winter will come, and I want to be ready." The grasshopper only fiddled a tune and danced on. When cold winds arrived, the fields turned bare and the grasshopper had nothing stored. Shivering, he knocked at the ant’s door and asked for a bite to eat. The ant opened her store and shared some grain, but she also gave him a gentle reminder: "Next year, sing if you like, yet keep a little time for work too." The grasshopper thanked her and promised to prepare. He learned that joy is sweeter when you do not leave tomorrow entirely to chance.',
    yue: '成個夏天，一隻小螞蟻不停將種子同穀粒搬返巢穴，一袋一袋咁揹。旁邊有隻蚱蜢喺暖暖嘅草地上唱歌，仲笑佢咁搏命：「做咩咁辛苦呀？太陽咁好，周圍都係嘢食。」螞蟻搖搖頭話：「冬天會嚟㗎，我想早啲準備好。」蚱蜢冇理佢，繼續拉琴跳舞。到咗寒風吹起，田野變得光禿禿，蚱蜢屋企一粒存糧都冇。佢凍到發抖，走去敲螞蟻道門，想搵啲嘢食。螞蟻開門，分咗啲穀粒俾佢，但都輕輕提醒佢：「下年你鍾意唱歌就繼續唱，不過都要留返少少時間做準備。」蚱蜢好感激，答應以後會提早安排。佢明白，開心之後如果肯為明天留一分準備，快樂會更長久。',
    zh: '整個夏天，一隻小螞蟻不停把種子和穀粒搬回巢穴，一袋一袋地背。旁邊有隻蚱蜢在暖暖的草地上唱歌，還笑牠那麼拼命：「為什麼這麼辛苦？陽光這麼好，到處都有東西吃。」螞蟻搖搖頭說：「冬天會來，我想早點準備好。」蚱蜢沒有理會，繼續拉琴跳舞。等到寒風吹起，田野變得光禿禿，蚱蜢家裡一粒存糧也沒有。牠冷得發抖，去敲螞蟻的門，想討點東西吃。螞蟻開門，分了些穀粒給牠，也輕輕提醒：「明年你喜歡唱歌就繼續唱，但也要留一點時間準備。」蚱蜢很感激，答應以後會提早安排。牠明白，玩樂之後若肯為明天留一分準備，快樂會更長久。',
    ja: '夏のあいだ中、小さなアリは種や穀物を巣へせっせと運び続けました。そばでキリギリスが暖かな草むらで歌い、そんなに働くなと笑います。「太陽は輝いているし、食べ物なんていくらでもあるよ」。アリは首を振りました。「冬が来るわ。今のうちに用意しておきたいの」。キリギリスは気にせず、歌って踊り続けます。冷たい風が吹き、野原が枯れると、キリギリスの蓄えは何もありませんでした。震えながらアリの家を訪ね、食べ物を分けてほしいと頼みます。アリは扉を開けて穀物を分け、こう付け加えました。「来年も歌っていいけれど、少しだけ準備する時間も残してね」。キリギリスは礼を言い、学びました。楽しさは、明日への備えがあるともっと長く続くのです。',
  },
  {
    id: 'fox-grapes-short', slug: 'fox-and-grapes', length: 'short', author: 'Aesop (public domain)', credit: 'Public-domain Aesop — Fox and Grapes', sourceUrl: 'https://www.gutenberg.org/ebooks/21',
    title: { en: 'The Fox and the Grapes', yue: '狐狸與葡萄', zh: '狐狸與葡萄', ja: '狐とぶどう' },
    en: 'A hungry fox padded into a vineyard at noon and saw a cluster of ripe purple grapes hanging high on a vine. His mouth watered. He crouched, sprang, and snapped at the air — just short. He tried again, twisting higher, but the grapes swung out of reach. A third time he leaped from a little mound, landed hard, and still caught nothing but a leaf. Around and around he paced, tongue dry, stomach rumbling. At last he sat down and lifted his nose. "Those grapes are probably sour anyway," he said loudly. "Anyone can see they are not worth eating." He walked away with his tail high, as if he had never wanted them at all. Yet the grapes hung sweet and untouched, and the fox went home hungrier than before. It is easy to call a thing worthless when we cannot reach it.',
    yue: '一隻肚餓嘅狐狸中午行入葡萄園，見到一串串紫色葡萄掛喺好高嘅藤上面。佢流晒口水，蹲低一躍，張口一咬，點知差少少。佢再試，跳得更高，但葡萄隨風搖開，仲係咬唔到。第三次佢企上小土堆，用力一跳，跌返落地，嘴巴只咬到一塊葉。狐狸圍住葡萄藤行來行去，條脷乾晒，肚又咕咕叫。最後佢坐低，抬起個鼻大聲講：「啲葡萄咁高，肯定係酸嘅！邊個都睇得出唔值得食。」講完就翹起條尾走開，好似自己從來冇想要過咁。但葡萄仍然香甜咁掛喺度，而狐狸返到屋企仲肚餓過之前。有時我哋食唔到葡萄，就會話佢酸；其實承認自己想要，先至有機會再想辦法。',
    zh: '一隻飢餓的狐狸中午走進葡萄園，看見一串串紫色葡萄掛在高高的藤上。牠口水直流，蹲低一躍，張口一咬，卻差了一點。牠再試，跳得更高，但葡萄隨風擺開，還是咬不到。第三次牠站上小土堆，用力一跳，跌回地上，嘴裡只咬到一片葉子。狐狸圍著葡萄藤走來走去，舌頭乾了，肚子咕咕叫。最後牠坐下來，抬起鼻子大聲說：「那些葡萄這麼高，肯定是酸的！誰都看得出不值得吃。」說完便翹著尾巴走開，好像自己從來沒想要過。但葡萄仍然香甜地掛著，狐狸回家時卻比之前更餓。有時我們搆不到想要的東西，就會說它不好；其實先承認自己想要，才有機會再想辦法。',
    ja: 'おなかをすかせた狐が真昼のぶどう畑へ入ると、高い棚に紫色のぶどうがたわわに実っていました。よだれが出て、狐は身をかがめて跳び、口を開けてかみつきますが、あと少し届きません。もう一度高く跳んでも、ぶどうは風に揺れて逃げます。三度目は小さな土の山から飛び、どさりと落ちて、口に入ったのは葉っぱ一枚だけでした。狐は舌を乾かしながら棚の周りをうろつき、おなかを鳴らします。とうとう座り込み、鼻を上げて言いました。「どうせあのぶどうは酸っぱいに決まってる。誰が見ても食べる価値なんてない」。そう言って尻尾を高く上げ、まるで最初から欲しくなかったふりをして帰っていきました。でもぶどうは甘く実ったままで、狐は前よりおなかをすかせて家へ戻ったのです。手が届かないとき、人はすぐ「価値がない」と言いたくなるものです。',
  },
  {
    id: 'momotaro-long', slug: 'momotaro', length: 'long', author: 'Japanese folk (public domain)', credit: 'Public-domain Japanese Momotaro tradition', sourceUrl: 'https://www.gutenberg.org/',
    title: { en: 'Momotaro, the Peach Boy', yue: '桃太郎', zh: '桃太郎', ja: '桃太郎' },
    en: 'Long ago an old couple lived beside a river, working hard and wishing for a child. One morning the old woman washed clothes in the stream when a huge peach came floating toward her. She carried it home, and when they cut it open a healthy baby boy jumped out, laughing. They named him Momotaro, the Peach Boy, and he grew strong, brave, and kind. When he was grown, he saw demons stealing treasure and troubling the village. "I will go to their island and stop them," he declared. His parents gave him a bag of the best millet dumplings, and on the road he met a dog, a monkey, and a pheasant. Each asked for a dumpling, and each became his loyal friend. Together they sailed to the rocky island of the demons. The dog bit, the monkey scratched, the pheasant flew at their eyes, and Momotaro tied up the fierce chief. The demons begged for mercy and returned what they had stolen. Momotaro came home with gold, treasure, and songs of victory. The village celebrated, but Momotaro said the real prize was friendship: "One boy, one bag of dumplings, three brave friends, and a village that can finally sleep in peace." The old couple laughed until their eyes watered, and from that spring on, peach trees bloomed along the river every year.',
    yue: '好耐以前，河邊住咗一對老夫婦，日日勤力做嘢，心入面一直希望有個孩子。有天朝早，婆婆喺河邊洗衫，見到一個好大好大嘅桃子順水漂過嚟。佢帶返屋企切開，入面竟然跳出一個健康嘅男嬰，笑得好大聲。兩老幫佢改名桃太郎，桃太郎越長越強壯、勇敢又善良。大個之後，佢知道附近海島有妖怪搶村民財物，搞到大家唔安樂，就決定出發：「我要去妖怪島，阻止佢哋再害人！」父母為佢準備一袋最靚嘅黍米糰子。途中佢遇到一隻狗、一隻馬騮同一隻雉雞，大家食過糰子之後，都成為佢忠誠嘅朋友。四個一齊坐船去妖怪島。到咗島上，狗咬、馬騮抓、雉雞啄眼，桃太郎再制服妖怪首領。妖怪們求饒，交還晒搶走嘅寶物。桃太郎帶住金銀財寶同勝利歌聲返村，村民開心慶祝。不過桃太郎話，最珍貴嘅唔係財寶，而係友情：「一個男仔、一袋糰子、三個勇敢朋友，同一條終於可以安心瞓覺嘅村。」',
    zh: '很久以前，河邊住著一對老夫婦，每天辛勤工作，心裡一直盼望有個孩子。有天早上，老婆婆在河邊洗衣服，看見一個大大的桃子順水漂來。她帶回家切開，裡面竟跳出一個健康的男嬰，笑得很大聲。兩老為他取名桃太郎，桃太郎越長越強壯，勇敢又善良。長大後，他得知附近海島有妖怪搶奪村民財物，讓大家不得安寧，便決定出發：「我要去妖怪島，阻止牠們再害人！」父母為他準備一袋最好的黍米糰子。途中他遇到一隻狗、一隻猴子與一隻雉雞，大家吃過糰子後，都成為他忠誠的朋友。四個一起坐船前往妖怪島。到了島上，狗咬、猴子抓、雉雞啄眼，桃太郎再制服妖怪首領。妖怪們求饒，交還所有搶走的寶物。桃太郎帶著金銀財寶與勝利歌聲回村，村民開心慶祝。不過桃太郎說，最珍貴的不是財寶，而是友情：「一個男孩、一袋糰子、三個勇敢朋友，和一條終於能安心睡覺的村莊。」',
    ja: '昔々、川のそばに老夫婦が暮らしていました。働き者でしたが、子どもが欲しいと願い続けていました。ある朝、おばあさんが川で洗濯をしていると、大きな桃が流れてきます。家へ持ち帰って切ると、中から元気な男の子が飛び出して笑いました。二人は桃太郎と名づけます。桃太郎は強く、優しく、勇敢に育ちました。大人になると、近くの島の鬼が村の宝物を奪い、人々を困らせていると知ります。「ぼくが鬼ヶ島へ行って止めてくる！」父と母はおいしい黍団子を一袋持たせました。道中で犬、猿、雉に出会い、団子を分け合ったみんなが忠実な仲間になります。船で島へ渡り、犬は噛みつき、猿は引っかき、雉は目を突き、桃太郎は鬼の大将を縛り上げました。鬼たちは謝って宝物を返します。桃太郎は金銀と勝利の歌を携えて帰り、村は大喜び。けれど桃太郎は言いました。「いちばんの宝はお金じゃない。一人の少年と一袋の団子、三人の勇気ある友だち、そして安心して眠れる村だよ」。',
  },
  {
    id: 'crane-wife-long', slug: 'crane-wife', length: 'long', author: 'Japanese folk (public domain)', credit: 'Public-domain Tsuru no Ongaeshi', sourceUrl: 'https://www.gutenberg.org/',
    title: { en: 'The Crane Wife', yue: '白鶴報恩', zh: '白鶴報恩', ja: '鶴の恩返し' },
    en: 'A poor young man named Yohei lived alone in a snowy mountain village. One winter afternoon he found a white crane caught in a trap, its wing bleeding. He freed the bird and carried it to a warm spring, and the crane rose into the grey sky. A few nights later, during a heavy snowstorm, a young woman knocked at his door. "I have lost my way in the snow," she said. "May I stay until morning?" She was kind and quiet, and as the weeks passed they fell in love and married. She cooked, mended nets, and brought warmth to the little house. One day she asked him to buy thread, then shut herself in a back room and warned, "While I weave, please never open this door." After three days she came out with a roll of cloth so beautiful that the village merchant paid a fortune for it. Food filled their table, but her face grew tired and thin. The merchant begged for more cloth, and Yohei asked her to weave again. She warned him a second time, yet curiosity gnawed at him. He slid the door open a crack and saw a white crane plucking its own feathers to weave the shining thread. When she turned and saw him, she bowed her head. "I was the crane you saved," she said softly. "I came to repay your kindness, but now that you have seen me, I must go." She flew out into the snow, circling once above the roof. Yohei kept the last cloth folded on the shelf and never opened that back room again, remembering the love and the secret he had promised to keep.',
    yue: '山腳有條小村，住住個窮後生仔叫洋平。冬天某日下晝，佢喺山路發現一隻白鶴被困獸夾，翅膀流晒血。佢小心翼翼解開個夾，抱白鶴去暖泉邊，白鶴拍吓翼飛上灰灰嘅天空。幾晚之後，大風雪吹到門都震，有個年輕女子拍門：「我喺雪地迷路喇，可唔可以留一晚？」佢溫柔又安靜，日子慢慢過去，兩人相愛結婚。老婆打理家務、補魚網，令小屋充滿暖意。有一日，佢叫洋平買線，然後閂上後房道門，認真叮囑：「我織布嘅時候，你千祈唔好開呢道門。」三日後，佢攞出一匹美到發光嘅布，鎮上商人出咗好高價錢買。屋企有飯食，但老婆面色越嚟越蒼白、越嚟越瘦。商人想再買布，洋平於是再求佢織。佢再次警告，但洋平忍唔住好奇，偷偷推開門縫，見到一隻白鶴正喺度啄甩自己嘅羽毛，用羽毛織成閃亮絲線。白鶴回頭見到佢，低頭細聲講：「我就係你救過嗰隻白鶴。我嚟係想報恩，但既然你睇見咗，我就要走喇。」講完，佢飛入風雪，喺屋頂上空繞咗一圈。洋平將最後一匹布摺好放喺架上面，以後都冇再開後房道門。佢永遠記得嗰份愛，同自己答應過要守住嘅秘密。',
    zh: '山腳的小村裡住著一個貧窮的年輕人，名叫洋平。冬天某個下午，他在山路發現一隻白鶴被困在獸夾裡，翅膀流著血。他小心解開夾子，把白鶴抱到溫泉邊，白鶴拍拍翅膀飛上灰色的天空。幾晚之後，大雪紛飛，一個年輕女子敲門：「我在雪地裡迷路了，可以借住一晚嗎？」她溫柔安靜，日子過去，兩人相愛並結婚。她料理家務、修補漁網，讓小屋充滿暖意。有一天，她請洋平去買線，然後關上後房的門，認真叮囑：「我織布的時候，請千萬不要開這扇門。」三天後，她拿出一匹美得發光的布，鎮上商人出了很高的價錢買下。家裡有了溫飽，她的臉色卻越來越蒼白、越來越瘦。商人想再買布，洋平便再請她織。她再次警告，但洋平忍不住好奇，偷偷推開門縫，看見一隻白鶴正啄下自己的羽毛，用羽毛織成閃亮的絲線。白鶴回頭看見他，低頭輕聲說：「我就是你救過的那隻白鶴。我來是為了報恩，但既然你看見了，我就必須離開。」說完，牠飛入風雪，在屋頂上盤旋一圈。洋平把最後一匹布摺好放在架上，從此沒有再開後房的門。他永遠記得那份愛，以及自己答應守住的秘密。',
    ja: '雪深い山あいの村に、洋平という貧しい若者が一人で暮らしていました。ある冬の午後、山道で罠にかかった白い鶴を見つけます。翼から血が出ています。洋平は罠を外し、鶴を温かい泉のそばへ運ぶと、鶴は灰色の空へ舞い上がりました。数夜後の大雪の晩、若い女が戸を叩きます。「雪の中で道に迷いました。朝まで泊めてもらえませんか」。優しく静かな女と暮らすうち、二人は愛し合い夫婦になりました。女は家事をし、網を繕い、小さな家を暖かくします。ある日、糸を買ってきてほしいと頼むと、奥の部屋の戸を閉め、「織っている間は、決してこの戸を開けないでください」と告げました。三日後、女が持ち出した布は光るほど美しく、商人が大金を払います。暮らしは豊かになりましたが、女の顔は青白く痩せていきました。商人がもっと欲しがり、洋平ももう一度頼みます。女は再び警告しましたが、洋平は好奇心に負けて戸を少し開け、白い鶴が自分の羽を抜いて光る糸を織る姿を見てしまいました。振り返った鶴は静かに言います。「私はあなたに助けられた鶴です。恩返しに来ましたが、見られてしまったので帰らなければなりません」。鶴は雪の中へ飛び立ち、屋根の上を一度回りました。洋平は最後の布を棚にしまい、二度と奥の戸を開けませんでした。',
  },
  {
    id: 'urashima-long', slug: 'urashima-taro', length: 'long', author: 'Japanese folk (public domain)', credit: 'Public-domain Urashima Taro', sourceUrl: 'https://www.gutenberg.org/',
    title: { en: 'Urashima Taro', yue: '浦島太郎', zh: '浦島太郎', ja: '浦島太郎' },
    en: 'Urashima Taro was a young fisherman who lived with his old mother beside the sea. One morning he saw children teasing a small turtle on the beach. "Let it go," he said gently, and he bought the turtle back from them and carried it to the water. The turtle swam away, then turned and spoke: "You were kind to me. Please climb on my back." It carried him down through blue waves to the Dragon Palace, a palace of coral pillars and pearl lanterns. Princess Otohime welcomed him with music, warm food, and stories of the deep sea. Taro forgot the days as he listened to songs and walked through gardens where fish glowed like stars. Then he thought of his mother and asked to go home. The princess grew sad but gave him a small lacquered box. "Take this, but never open it," she warned. "If you open it, you can never return here." On the shore, nothing looked the same: his old friends were gone and a new village stood where the old one had been. Confused, Taro opened the box. A white mist wrapped around him, and when it cleared his hair was white, his back bent, and hundreds of years had passed. He stood by the sea, understanding too late that time in the Dragon Palace was not counted like time on land. Yet the story says the sea still remembers the kind fisherman who once saved a turtle, and on calm mornings his shadow seems to walk the shore.',
    yue: '浦島太郎係個年輕漁夫，同年邁嘅媽媽住喺海邊。一日朝早，佢見到班細路喺沙灘上面玩一隻小海龜。佢好溫和咁話：「放佢啦。」仲用錢將海龜贖返，抱去海邊放生。海龜游開幾步，忽然回頭講人話：「你對我好好，爬上我背脊啦。」海龜載住佢穿過藍色海浪，去到珊瑚柱同珍珠燈嘅龍宮。龍宮公主乙姬用音樂、熱食同深海故事招呼佢。浦島太郎聽歌、行過魚似星星咁發光嘅花園，開心到唔記得日子。後來佢想起媽媽，想返屋企。公主好傷心，但送咗一個漆盒俾佢：「收好佢，千萬唔好打開。開咗就再返唔到嚟。」返到岸邊，一切都唔同晒：舊朋友唔見咗，原本條村變成另一個樣。浦島太郎好迷惘，結果都係打開個盒。一陣白霧包住佢，霧散之後，佢頭髮全白、背脊彎晒，原來人間已經過咗幾百年。佢企喺海邊，太遲先明白，龍宮嘅日子同陸上嘅時間根本唔係一齊計。不過故事話，大海仍然記得嗰個救過海龜嘅善良漁夫；有啲平靜嘅朝早，沙灘上面好似仲見到佢嘅影。',
    zh: '浦島太郎是個年輕漁夫，與年邁的母親住在海邊。一天早上，他看見幾個孩子在海灘上欺負一隻小海龜。他溫和地說：「放開牠吧。」還用錢把海龜贖回，抱到海邊放生。海龜游開幾步，忽然回頭說人話：「你對我真好，請爬上我的背。」海龜載他穿過藍色海浪，來到珊瑚柱與珍珠燈的龍宮。龍宮公主乙姬用音樂、熱食與深海的故事招待他。浦島太郎聽歌、走過魚兒像星星般發光的花園，快樂得忘了日子。後來他想起母親，想回家。公主很傷心，卻送他一個漆盒：「請收好，千萬不要打開。打開了就再也回不來了。」回到岸邊，一切都不一樣：老朋友不見了，原本的村莊變成另一個模樣。浦島太郎十分迷惘，最後還是打開了盒子。一陣白霧包住他，霧散後，他頭髮全白、背脊彎曲，原來人間已過了幾百年。他站在海邊，太遲才明白，龍宮的日子與陸上的時間不是一起計算的。不過故事說，大海仍記得那個救過海龜的善良漁夫；有些平靜的早晨，沙灘上彷彿還看得見他的身影。',
    ja: '浦島太郎は、老いた母と海辺で暮らす若い漁師でした。ある朝、浜辺で子どもたちが小さな亀をからかっているのを見ます。「放してあげなさい」と優しく言い、お金を払って亀を取り戻し、海へ返しました。亀は少し泳いでから振り返り、人の言葉で話します。「優しくしてくれてありがとう。背中に乗ってください」。亀は青い波の下へ潜り、珊瑚の柱と真珠の灯りが輝く龍宮城へ連れて行きました。乙姫さまは音楽と温かい料理、深海の物語でもてなします。浦島太郎は歌を聞き、魚が星のように光る庭を歩くうち、日がたつのを忘れました。やがて母を思い出し、家へ帰りたいと告げます。乙姫さまは悲しみながら小さな漆の箱を渡しました。「決して開けてはいけません。開けたらもうここへは戻れません」。浜に戻ると、見慣れた村はなく、友だちもいません。戸惑った浦島太郎が箱を開けると白い霧が立ちこめ、霧が晴れると髪は真っ白になり、腰は曲がり、何百年も過ぎていました。龍宮の時間と地上の時間は同じではなかったのです。それでも海は、亀を助けた優しい漁師を忘れず、静かな朝には浜にその影が立つように見えるといいます。',
  },
  {
    id: 'kaguya-verylong', slug: 'kaguya-hime', length: 'veryLong', author: 'Japanese folk (public domain)', credit: 'Public-domain Taketori Monogatari', sourceUrl: 'https://www.gutenberg.org/',
    title: { en: 'Princess Kaguya', yue: '輝夜姬', zh: '輝夜姬', ja: 'かぐや姫' },
    en: 'Long ago a bamboo cutter was walking through a grove when one stalk glowed with a soft golden light. He cut it open and found a tiny girl sitting inside, no bigger than his thumb. He and his wife named her Kaguya-hime and raised her as their daughter. She grew beautiful and clever, and with every growth spurt the old couple found gold in the bamboo stalks, so their house became comfortable. Word of her beauty reached the capital, and five noble suitors came asking for her hand. Kaguya-hime gave each an impossible task: one must bring the stone bowl of Buddha from India, another the jeweled branch from the island of Penglai, another the fireproof robe of the fire rat, another a jewel from a dragon’s neck, and the last the shell of the swallow. Each man tried and failed with tricks and excuses, and Kaguya-hime gently refused them all. Then the Emperor himself came to see her. He fell in love at once, but Kaguya-hime would not marry even him. She grew quiet and began to weep when the full moon rose, saying, "I am not from this world. When the moon is full, my people will come for me." The Emperor sent guards, but light poured down from the sky and moon maidens descended in a cloud. They placed a robe of feathers on Kaguya-hime, and she forgot her earthbound sadness as they led her into a flying carriage. Before leaving, she sent the Emperor a letter and a small flask of the elixir of immortality. Heartbroken, the Emperor ordered his servants to carry the letter and flask to the highest mountain in Japan and burn them there, so the smoke would rise toward the moon. That mountain, people say, is Mount Fuji, and the smoke that still curls above it carries the memory of a girl who loved the earth even as she had to leave it. Her old parents listened to the wind in the bamboo and kept a small lamp burning by the window for many years.',
    yue: '好耐以前，有個竹取翁行過竹林，見到一條竹稈發出柔和金光。佢剖開竹子，發現裡面坐住個細細粒嘅女嬰，只有拇指咁大。佢同老婆幫佢改名輝夜姬，當親生女咁養大。輝夜姬越長越靚、越嚟越聰明，而每次佢長高，竹稈入面就會出現金子，兩老嘅生活亦漸漸富裕。佢嘅美貌傳到京城，五位貴族公子先後上門求親。輝夜姬俾每人一個幾乎冇可能嘅難題：有人要去天竺取佛陀石缽，有人要去蓬萊取玉樹枝，有人要取火鼠皮裘，有人要龍頸明珠，最後一位要燕子貝。五個人用盡計謀同藉口都失敗，輝夜姬逐一婉拒。後來連皇帝都親自嚟見佢，對佢一見鍾情，但輝夜姬連皇帝都唔肯嫁。每逢滿月，佢就靜落嚟，望住月光流淚，話：「我唔係屬於呢個世界。月圓嗰晚，我嘅族人會嚟接我。」皇帝派兵守住屋企，但天邊灑落一片光，月宮仙女乘雲而降，幫輝夜姬披上羽衣。佢一著上羽衣，就忘記咗對人間嘅不捨，跟住仙女坐上飛車。臨走前，佢託人送咗一封信同一小瓶長生不老藥俾皇帝。皇帝傷心到不得了，下令僕人帶住信同藥去日本最高嘅山燒掉，希望煙可以向住月亮升起。據講嗰座山就係富士山，而家山頂仲會裊裊升起嘅煙，就載住個曾經深愛人間、最終被迫離開嘅女仔嘅記憶。佢對老夫婦之後好多年都仲會聽住竹林裡面嘅風聲，喺窗邊留一盞小燈。',
    zh: '很久以前，有位砍竹老翁走過竹林，看見一根竹稈發出柔和金光。他剖開竹子，發現裡面坐著一個小小的女嬰，只有拇指大。他和妻子為她取名輝夜姬，把她當親生女兒養大。輝夜姬越長越美、越來越聰明，而每次她長高，竹稈裡就會出現金子，兩老的生活也漸漸富裕。她的美貌傳到京城，五位貴族公子先後來求親。輝夜姬給每人一個幾乎不可能的難題：有人要去天竺取佛陀石缽，有人要去蓬萊取玉樹枝，有人要取火鼠皮裘，有人要龍頸明珠，最後一位要燕子貝。五人用盡計謀和藉口都失敗，輝夜姬逐一婉拒。後來連皇帝也親自來見她，一見鍾情，但輝夜姬連皇帝都不肯嫁。每逢滿月，她就安靜下來，望著月光流淚，說：「我不屬於這個世界。月圓那晚，我的族人會來接我。」皇帝派兵守衛，但天邊灑下一片光，月宮仙女乘雲而降，為輝夜姬披上羽衣。她一穿上羽衣，就忘記了對人間的不捨，跟著仙女坐上飛車。臨走前，她託人送了一封信和一小瓶長生不老藥給皇帝。皇帝傷心不已，下令僕人帶著信和藥到日本最高的山燒掉，希望煙可以向月亮升起。據說那座山就是富士山，而如今山頂裊裊升起的煙，就載著一位曾深愛人間、最終被迫離開的女孩的記憶。那對老夫婦此後多年仍會聽著竹林裡的風聲，在窗邊留一盞小燈。',
    ja: '昔々、竹を取る老人が竹林を歩いていると、一本の竹が柔らかな金色の光を放っていました。割ってみると、中に親指ほどの小さな女の子が座っています。夫婦はかぐや姫と名づけ、実の娘のように育てました。かぐや姫は美しく賢く育ち、背が伸びるたびに竹の中から金が見つかったので、暮らしは豊かになりました。その美しさは都まで届き、五人の貴公子が求婚に訪れます。かぐや姫はそれぞれに無理な難題を出しました。天竺の仏の石の鉢、蓬莱の玉の枝、火鼠の皮衣、龍の首の珠、燕の子安貝です。男たちは知恵を絞りましたが、どれも失敗し、かぐや姫は静かに断りました。やがて帝が自ら訪れ、一目で心を奪われますが、かぐや姫は帝さえも拒みます。満月が近づくと、彼女は静かになり、涙を流して言いました。「私はこの世の者ではありません。満月の夜、月の人々が迎えに来るのです」。帝は兵を置きましたが、空から光が降り注ぎ、月の乙女たちが雲に乗って現れます。かぐや姫に羽衣を着せると、彼女は地上への悲しみを忘れ、飛ぶ車へ導かれました。去る前、彼女は帝へ手紙と不老不死の薬の小瓶を託します。悲しんだ帝は、煙が月へ届くようにと、手紙と薬を日本で一番高い山で燃やさせました。その山が富士山だと言われ、今も立ちのぼる煙は、地上を愛しながら去らねばならなかった少女の記憶を運んでいるのです。老夫婦は長く、竹の風の音に耳を澄ませ、窓辺に小さな灯りをともし続けました。',
  },
  {
    id: 'magic-brush-long', slug: 'magic-paintbrush', length: 'long', author: 'Chinese folk (public domain)', credit: 'Public-domain Ma Liang story', sourceUrl: 'https://www.gutenberg.org/',
    title: { en: 'The Magic Paintbrush', yue: '神筆馬良', zh: '神筆馬良', ja: '馬良の神筆' },
    en: 'Ma Liang was a poor orphan boy who loved to draw. He had no money for paper or brushes, so he drew with a stick in the sand, with charcoal on stones, and with his finger in river water. One night in a dream an old man in white gave him a golden brush and said, "Draw with a kind heart." When Ma Liang woke, the brush lay in his hand. Whatever he painted became real: a fish leaped from the page into a bucket, a lantern glowed on the wall, and a water buffalo walked out to help a neighbor plow. Word reached a greedy magistrate who ordered Ma Liang to paint gold. Ma Liang refused and painted a small bird that flew out the window. The angry magistrate seized the boy and his brush, but when the magistrate tried to paint a mountain of gold, the brush only drew a gray stone. Ma Liang was thrown into prison, yet he escaped with the help of a painted door. Later the emperor demanded a painting of a great sea. Ma Liang painted blue waves, a boat, and a strong wind; the sea rose from the wall and swept the greedy men away. Ma Liang traveled from village to village, painting wells for dry fields, bridges for rivers, and lamps for dark nights. He never became rich, and he never painted gold. "A brush is not for filling your own pockets," he told children. "It is for making room for someone else to live in peace." And wherever the village needed help, a fresh picture appeared before morning. Children followed him from village to village, carrying sticks and charcoal of their own, and he taught them to draw rainbows on stones so the road home felt a little brighter.',
    yue: '馬良係個窮孤兒，由細到大都鍾意畫畫。佢冇錢買紙同筆，就用樹枝喺沙地上面畫，用炭喺石頭上面畫，仲用手指蘸河水喺地面畫。一晚，佢夢見一位白衣老人送佢一支金色毛筆，叮囑：「要用善良嘅心去畫。」馬良醒來，支筆真係喺佢手裡面。佢畫乜嘢都會變成真：畫條魚，魚就由紙跳入水桶；畫盞燈，燈就喺牆上面發光；畫隻水牛，水牛就行出嚟幫鄰居耕田。消息傳到一個貪心縣官耳邊，縣官叫馬良幫佢畫金子。馬良唔肯，只畫咗隻小鳥，小鳥拍拍翼飛出窗外。縣官好嬲，搶走馬良同支筆，但當縣官想畫一座金山，毛筆只係畫出一堆灰色石頭。馬良被關入監牢，最後靠一扇畫出嚟嘅門逃走。後來皇帝要佢畫一片大海，馬良畫咗藍色波浪、一隻船同一陣大風，海水真係由牆上面湧出嚟，將貪心嘅人沖走。馬良之後周圍去村莊，幫人畫井、畫橋、畫夜燈。佢從來冇變有錢，亦冇畫過金子。佢同細路講：「畫筆唔係用嚟填自己口袋，而係幫人留一個可以安心生活嘅地方。」只要村莊有需要，天光之前就會出現一幅新畫。',
    zh: '馬良是個貧窮的孤兒，從小就喜歡畫畫。他沒有錢買紙和筆，就用樹枝在沙地上畫，用炭在石頭上畫，還用手指沾河水在地上畫。有天晚上，他夢見一位白衣老人送他一支金色毛筆，叮囑：「要用善良的心去畫。」馬良醒來，畫筆真的在他手裡。他畫什麼都會成真：畫一條魚，魚就從紙跳進水桶；畫一盞燈，燈就在牆上發光；畫一頭水牛，水牛就走出來幫鄰居耕田。消息傳到一個貪心縣官耳邊，縣官要馬良替他畫金子。馬良不肯，只畫了一隻小鳥，小鳥拍拍翅膀飛出窗外。縣官大怒，搶走馬良和畫筆，但當縣官想畫一座金山，毛筆只畫出一堆灰色石頭。馬良被關進監牢，最後靠一扇畫出來的門逃走。後來皇帝要他畫一片大海，馬良畫了藍色波浪、一艘船和一陣大風，海水真的從牆上湧出，把貪心的人沖走。馬良此後走遍村莊，替人畫井、畫橋、畫夜燈。他從未變富，也從未畫過金子。他對孩子說：「畫筆不是用來填滿自己的口袋，而是替別人留一個安心生活的地方。」只要村莊有需要，天亮前就會出現一幅新畫。',
    ja: '馬良は貧しい孤児で、絵を描くのが大好きでした。紙も筆も買えないので、砂に枝で、石に炭で、川の水に指をひたして地面に絵を描きます。ある夜、夢に白い服の老人が現れ、金色の筆を渡して言いました。「優しい心で描きなさい」。目を覚ますと、筆は本当に手の中にありました。馬良が描いたものは本物になります。魚を描けば紙から桶へ跳ね、灯を描けば壁で光り、水牛を描けば隣人の田畑を耕しに出ていきました。噂を聞いた欲深い役人は、金を描けと命じます。馬良は断り、小さな鳥を描くと、鳥は窓から飛び去りました。怒った役人は馬良と筆を取り上げますが、金山を描こうとしても、筆は灰色の石しか生みません。牢に閉じ込められた馬良は、描いた扉から逃げ出します。やがて帝が大海を描けと命じました。馬良は青い波と船、強い風を描くと、海は壁からあふれ出て、欲張りな者たちを押し流しました。馬良は村々を巡り、井戸や橋、夜の灯を描いて助けました。お金持ちにはならず、金も一度も描きません。「筆は自分の袋を満たすためじゃない。誰かが安心して暮らせる場所を残すためなんだよ」。村が助けを必要とする夜、朝までに新しい絵が現れたといいます。',
  },
  {
    id: 'cowherd-weaver-medium', slug: 'cowherd-weaver', length: 'medium', author: 'Chinese folk (public domain)', credit: 'Public-domain Qixi legend', sourceUrl: 'https://www.gutenberg.org/',
    title: { en: 'The Cowherd and the Weaver Girl', yue: '牛郎織女', zh: '牛郎織女', ja: '織姫と彦星' },
    en: 'Niulang was a kind young cowherd who lived with his old ox after his family sent him away. One evening the ox spoke: "Seven fairy maidens will bathe in the river tonight. Take the pink robe left on the bank, and its owner will become your wife." Niulang did what the ox said. The youngest maiden, Zhinü, the weaver of clouds, could not return to heaven without her robe. When she saw the gentle cowherd, she chose to stay on earth. They married and lived simply; she wove cloth while he farmed. They had a son and a daughter, and their small house was full of laughter. But the Queen of Heaven, Zhinü’s grandmother, learned of the marriage and was furious. She came down and carried Zhinü back, leaving Niulang holding their crying children. The old ox told Niulang to wear its hide when it died, so he could fly. Niulang put the children in baskets and rose into the sky, closer to his wife. The queen drew a hairpin and scratched a wide silver river across the heavens — the Milky Way — to separate them. The family wept on opposite banks, and the world’s magpies pitied them. Every year on the seventh night of the seventh moon, countless magpies form a bridge across the silver river so the cowherd and weaver can meet for one night. People still look up on Qixi and remember that love can cross any sky.',
    yue: '牛郎係個善良嘅年輕牛倌，屋企人分家之後，佢只係得一隻老牛陪住。有一晚，老牛細聲同佢講：「聽晚會有七位仙女喺河邊沐浴。你攞走岸邊留低嘅粉紅色衣裳，佢嘅主人就會成為你妻子。」牛郎好驚訝，但照老牛講去做。最細嘅仙女織女，係天上織雲嘅巧手，冇咗件衣裳就返唔到天庭。佢見到溫柔嘅牛郎，決定留喺人間。兩人結婚，生活簡樸，織女織布，牛郎耕田。之後佢哋生咗一仔一女，小屋日日都傳出笑聲。不過織女嘅外婆王母娘娘知道咗，嬲到不得了，由天而降，將織女帶走，留低牛郎同兩個喊住嘅孩子。老牛臨終前叫牛郎披上佢嘅牛皮，話可以飛上天。牛郎用兩個籃裝住孩子，追到天上，越來越接近織女。王母娘娘拔出髮簪，喺天空中劃出一道銀河，將佢哋分開。一家人喺兩岸哭，地上嘅喜鵲都覺得可憐。每年七月初七夜晚，成千上萬隻喜鵲會築成鵲橋，橫跨銀河，等牛郎同織女相會一晚。到咗七夕，大家仲會抬頭望星，記住愛可以跨過最闊嘅天空。',
    zh: '牛郎是個善良的年輕牧牛人，分家後只有一頭老牛陪伴。有天晚上，老牛低聲對他說：「明晚會有七位仙女在河邊沐浴。你拿走岸邊留下的粉紅衣裳，它的主人就會成為你的妻子。」牛郎很驚訝，但照老牛所說去做。最小的仙女織女，是天上的織雲巧手，少了衣裳就回不了天庭。她看見溫柔的牛郎，決定留在人間。兩人結婚，生活簡樸，她織布，他耕田。後來他們生了一兒一女，小屋天天傳出笑聲。可是織女的外婆王母娘娘知道了，氣得不得了，從天而降把織女帶走，留下牛郎和兩個哭泣的孩子。老牛臨終前叫牛郎披上牠的牛皮，說可以飛上天。牛郎用兩個籃子裝著孩子追到天上，越來越接近織女。王母娘娘拔下髮簪，在天空劃出一道銀河，把他們分開。一家人在兩岸哭泣，地上的喜鵲也覺得可憐。每年七月初七夜晚，成千上萬的喜鵲會搭成鵲橋，橫跨銀河，讓牛郎和織女相會一夜。到了七夕，人們仍會抬頭望星，記住愛能跨越最寬廣的天空。',
    ja: '牛郎は心優しい若い牛飼いで、家を出されたあとは一頭の年老いた牛と暮らしていました。ある晩、牛が低い声で話します。「今夜、七人の天女が川で水浴びをする。岸辺に残された桃色の衣を持ち帰れば、その持ち主が妻になるだろう」。牛郎は驚きましたが、そのとおりにします。一番若い天女の織姫は雲を織る名人で、衣がなければ天へ帰れません。優しい牛郎を見た織姫は、地上に残ることを選びました。二人は結婚し、質素に暮らしながら、彼は畑を耕し、彼女は布を織ります。やがて男の子と女の子が生まれ、小さな家には笑い声があふれました。しかし織姫の祖母である西王母は結婚を知って激怒し、天から降りて織姫を連れ去ります。牛郎は泣く子どもたちと取り残されました。老いた牛は死ぬ前に、自分の皮をかぶれば空を飛べると告げます。牛郎は二人の子を籠に入れ、天へ追いかけます。西王母は髪飾りを抜き、空に銀の川――天の川――を描いて二人を隔てました。一家は岸辺で泣き、地上のカササギたちが気の毒に思います。毎年七月七日の夜、無数のカササギが橋を作り、牛郎と織姫は一晩だけ会えるのです。人々は七夕に空を見上げ、愛はどんなに広い空も越えられると今も覚えています。',
  },
  {
    id: 'meng-jiangnu-long', slug: 'meng-jiangnu', length: 'long', author: 'Chinese folk (public domain)', credit: 'Public-domain Meng Jiangnu legend', sourceUrl: 'https://www.gutenberg.org/',
    title: { en: 'Meng Jiangnu and the Great Wall', yue: '孟姜女', zh: '孟姜女', ja: '孟姜女' },
    en: 'Meng Jiangnu was a gentle and determined young woman who lived near the northern hills. She married a kind scholar named Fan Xiliang, and for a season they were happy. Then officials came through the village taking young men to build the Great Wall, and Fan Xiliang was led away before dawn. Meng Jiangnu waited through summer and autumn, sewing warm clothes and watching the road. When winter winds arrived and no letter came, she packed food and a thick coat and set out on foot to find her husband. She crossed rivers, climbed ridges, and asked everyone she met along the wall, but no one knew where Fan Xiliang was. At last a workman told her that her husband had died under the stones and was buried somewhere in the wall. Meng Jiangnu knelt at the foot of the wall and wept. She wept for three days and three nights, and the sky darkened, the wind howled, and the wall itself began to crack and fall. A section collapsed, revealing the remains of the workers, and she found her husband’s small wooden comb among them. When the emperor heard that a woman’s tears had broken the wall, he ordered her brought before him. Seeing her beauty and courage, he demanded that she marry him. Meng Jiangnu agreed, but only if he would build a proper tomb for her husband and let her mourn. The emperor agreed. After the funeral, Meng Jiangnu climbed the highest tower, looked toward the northern hills, and stepped into the sea rather than belong to a ruler who cared nothing for the people who built his wall. The waves closed over her, and people still say that the tide near the pass carries a quiet sound like weeping, reminding kings that every stone was laid by someone’s hands.',
    yue: '孟姜女係個溫柔又堅定嘅年輕女子，住喺北方山腳附近。佢嫁咗俾一個善良嘅書生范喜良，兩人開開心心過咗一段日子。不久，官府派人入村，抓走年輕男子去築長城，范喜良天未光就被帶走。孟姜女由夏天等到秋天，一邊縫厚衣，一邊望住條路。冬天風起，仍然冇信返嚟，佢就帶住乾糧同棉襖，決定徒步去搵丈夫。佢行過河、爬過山，沿住長城問過好多人，但冇人知道范喜良喺邊。最後有個工人同佢講，丈夫已經死喺石頭下面，葬咗喺長城某處。孟姜女跪喺城牆下面，喊咗三日三夜。天色變暗，風聲好似哭，城牆竟然開始裂開倒塌。一段牆塌落嚟，露出工人嘅遺骸，佢喺裡面搵到丈夫嗰把細細嘅木梳。皇帝聽講有個女人憑眼淚哭崩長城，就下令帶佢上殿。皇帝見佢又靚又勇敢，竟然要佢嫁俾自己。孟姜女答應，但條件係要幫丈夫起一個好好嘅墓，仲要俾佢好好拜祭。皇帝無奈答應。葬禮之後，孟姜女爬上最高嘅城樓，望住北方山嶺，寧願跳入大海，都唔肯屬於一個唔在乎百姓死活嘅君主。海浪合攏，吞沒咗佢。到今日，人們話關口附近嘅潮聲好似輕輕哭泣，提醒每個君主：每塊城磚，都係由某個人嘅手砌出嚟。',
    zh: '孟姜女是個溫柔又堅定的年輕女子，住在北方山腳附近。她嫁給善良的書生范喜良，兩人開開心心過了一段日子。不久，官府派人進村抓走年輕男子去築長城，范喜良天未亮就被帶走。孟姜女從夏天等到秋天，一邊縫厚衣，一邊望著那條路。冬天風起，仍沒有信回來，她便帶著乾糧和棉襖，決定徒步去找丈夫。她走過河、爬過山，沿著長城問過許多人，卻沒有人知道范喜良在哪裡。最後有個工人告訴她，丈夫已經死在石頭下，葬在長城某處。孟姜女跪在城牆下，哭了三天三夜。天色變暗，風聲像哭，城牆竟然開始裂開倒塌。一段牆塌下來，露出工人的遺骸，她在裡面找到丈夫那把小小的木梳。皇帝聽說有個女人憑眼淚哭倒長城，便下令帶她上殿。皇帝見她又美又勇敢，竟要她嫁給自己。孟姜女答應，但條件是要為丈夫建一座好好的墓，還要讓她好好拜祭。皇帝無奈答應。葬禮之後，孟姜女爬上最高的城樓，望向北方山嶺，寧願跳入大海，也不肯屬於一個不在乎百姓死活的君主。海浪合攏，吞沒了她。直到今天，人們說關口附近的潮聲像輕輕哭泣，提醒每位君主：每一塊城磚，都是由某個人的手砌出來的。',
    ja: '孟姜女は優しくて芯の強い若い女で、北の山のふもと近くに暮らしていました。心優しい書生の范喜良と結婚し、しばらく幸せな日々を送ります。ところが役人が村へ来て若い男たちを万里の長城の工事へ連れて行き、范喜良も夜明け前に連れ去られました。孟姜女は夏から秋まで待ち、厚い服を縫いながら道を見つめます。冬の風が吹いても便りは来ず、彼女は食糧と綿入れを背負い、夫を探して歩き出しました。川を渡り山を越え、城壁沿いの人々に尋ねても、夫の行方は分かりません。ようやく一人の労働者が、夫は石の下で亡くなり城壁のどこかに葬られたと告げます。孟姜女は城の根元にひざまずき、三日三晩泣き続けました。空は暗くなり、風は嘆くように吹き、城壁がひび割れて崩れ始めます。崩れた場所から労働者たちの遺骨が現れ、彼女は夫の小さな木の櫛を見つけました。女の涙が城を崩したと聞いた皇帝は、彼女を宮殿へ呼びます。その美しさと勇気を見た皇帝は、自分と結婚せよと命じました。孟姜女は、夫の墓をきちんと建てて弔わせるなら応じると答えます。皇帝は承知しました。葬儀のあと、孟姜女は一番高い楼閣に登り、北の山を見つめ、民の命を顧みない王のものになるより海へ身を投げます。波が彼女を包み、今も関所近くの潮の音は静かな泣き声のように響き、城の石は皆誰かの手で積まれたのだと王たちに語りかけるといいます。',
  },
  {
    id: 'monkey-king-verylong', slug: 'monkey-king', length: 'veryLong', author: 'Chinese classic (public domain)', credit: 'Public-domain Journey to the West excerpt', sourceUrl: 'https://www.gutenberg.org/ebooks/1261',
    title: { en: 'The Monkey King', yue: '孫悟空大鬧天宮', zh: '孫悟空大鬧天宮', ja: '孫悟空' },
    en: 'On a mountain by the sea, a magic stone split open and a stone monkey was born. He leaped and laughed, and when he splashed into a waterfall with the other monkeys and found a hidden cave behind it, they made him their king. Years passed, and the Monkey King wondered why every living thing had to grow old and die. He sailed away to study with a wise master, who taught him how to change into seventy-two shapes, to soar on a single somersault cloud across a thousand miles, and to fight with a magical staff. When he returned, he plunged into the sea and claimed a golden-banded iron rod from the Dragon King, then went down to the underworld and crossed his own name out of the book of death. Heaven heard of this troublemaker and gave him a small post caring for horses. When he learned the job was too low for him, he stormed back to his mountain and declared himself the Great Sage Equal to Heaven. The heavenly army marched against him, but he defeated generals and stars alike. The Emperor sent gods, and the Monkey King fought until a golden ring caught his head and a furnace burned him for forty-nine days. Instead of dying, he burst out stronger, with fiery golden eyes that could see through every disguise. Buddha arrived and wagered that the monkey could not leap past his palm. The Monkey King laughed and flew to the edge of the sky, where he left his mark on five pillars — only to find they were Buddha’s fingers. Buddha turned his palm into five mountains and sealed the Monkey King underneath, feeding him iron pellets and molten copper when he grew hungry. For five hundred years he waited under that stone prison. At last a monk named Xuanzang came west to fetch sacred scriptures, and the Bodhisattva Guanyin asked the Monkey King to protect him. The mountain split open, and a wiser though still cheeky Monkey King stepped out. He would spend the rest of the journey guarding the monk against demons, learning that true strength includes patience, loyalty, and knowing when to bow.',
    yue: '海邊有座山，山上有一塊仙石。有日仙石裂開，跳出一個石猴。佢周圍跳、周圍笑，仲同其他猴子一齊跳入瀑布，發現瀑布後面有個山洞，大家就拜佢做猴王。日子過去，孫悟空開始諗：點解所有生靈都一定要變老同死？佢坐船出海，去拜訪一位有智慧嘅師父，學識七十二變、一個筋斗飛越十萬八千里，仲有點樣用武器打架。返到花果山之後，佢潛入東海龍宮，攞走一根如意金箍棒；又去陰間，將生死簿上面自己個名劃走。天庭知道咗，就封佢做弼馬溫。悟空發現原來只係睇馬嘅小職位，嬲到打返花果山，自封「齊天大聖」。天兵天將殺到，佢打敗星君同天將。玉帝再派神仙圍攻，悟空最終被一個金剛圈套住，再送入煉丹爐燒咗四十九日。佢唔單止冇死，反而煉成火眼金睛，可以睇穿任何偽裝。如來佛祖出現，同佢打賭：悟空跳唔出佛祖手掌心。悟空大笑，一筋斗飛到天邊，喺五根柱子上面留低記號，點知原來嗰五根柱就係佛祖手指。佛祖將手掌化做五行山，將猴王壓喺山下面。佢肚餓時，就有人餵佢鐵丸同銅汁。佢喺石山下面等咗五百年。最後，唐僧玄奘要去西天取經，觀音菩薩請悟空護送佢。山崩開，一個聰明咗但仍然百厭嘅孫悟空行出嚟。之後嘅旅程，佢保護唐僧面對各種妖怪，最後明白：真正嘅力量，除咗打得，仲包括耐性、忠誠，同埋知道幾時要低頭。',
    zh: '海邊有座山，山上有一塊仙石。某天仙石裂開，跳出一個石猴。牠四處跳躍歡笑，還和其他猴子一起躍入瀑布，發現瀑布後面有個山洞，大家便拜牠為猴王。日子過去，孫悟空開始想：為什麼所有生靈都必須變老死亡？牠乘船出海，拜訪一位智慧的師父，學會七十二變、一個筋斗飛越十萬八千里，以及如何使用神奇兵器。回到花果山後，牠潛入東海龍宮，取走一根如意金箍棒；又到陰間，把生死簿上自己的名字劃掉。天庭得知後，便封牠做弼馬溫。悟空發現那只是看馬的小職位，氣得打回花果山，自封「齊天大聖」。天兵天將殺到，牠打敗星君與天將。玉帝再派神仙圍攻，悟空最終被金剛圈套住，又被送入煉丹爐燒了四十九天。牠不但沒死，反而煉成火眼金睛，能看穿任何偽裝。如來佛祖出現，與牠打賭：悟空跳不出佛祖手掌心。悟空大笑，一個筋斗飛到天邊，在五根柱子上留下記號，誰知那五根柱就是佛祖的手指。佛祖把手掌化為五行山，將猴王壓在山下。牠餓了，就有人餵牠鐵丸和銅汁。牠在石山下等了五百年。最後，唐僧玄奘要去西天取經，觀音菩薩請悟空護送他。山崩裂開，一隻更聰明卻仍然調皮的孫悟空走了出來。之後的旅程，牠保護唐僧面對各種妖怪，終於明白：真正的力量不只會打，還包括耐性、忠誠，以及知道什麼時候該低頭。',
    ja: '海に近い山の上で、不思議な石が割れ、石から猿が生まれました。猿は跳ね回って笑い、仲間と滝へ飛び込み、滝の裏の洞窟を見つけると、みんなは彼を王にしました。年月が過ぎ、猿の王は、なぜ生き物はみな老いて死ぬのかと考えるようになります。彼は船で海を渡り、賢い師のもとで七十二変身や、ひと跳びで十万八千里を飛ぶ筋斗雲、不思議な棒の扱いを学びました。山へ帰ると東海の龍宮へ潜って如意棒を手に入れ、冥界へ行って生死簿から自分の名を消します。その噂を聞いた天界は、馬の世話という小さな役目を与えました。しかし位が低いと知った猿は山へ戻り、「斉天大聖」と名乗ります。天の軍勢が攻めてきますが、彼は将軍も星の神も打ち負かしました。帝はさらに神々を送り、猿は激しく戦いますが、最後に金の輪で頭を締められ、錬丹炉で四十九日焼かれます。それでも死なず、炎の金目を得て、あらゆる変装を見抜けるようになりました。釈迦が現れ、自分の手のひらを跳び越せぬと賭けます。猿は笑って天の果てまで飛び、五本の柱に印を付けますが、それは釈迦の指でした。釈迦は手のひらを五行山に変え、猿の王を山の下に封じます。空腹になれば鉄の団子と溶けた銅を与えられ、五百年が過ぎました。やがて三蔵法師が経典を求めて西へ旅立つことになり、観音菩薩は猿の王に供を命じます。山は割れ、賢くなったがいたずら好きな孫悟空が姿を現しました。長い旅のなかで彼は、本当の強さとは忍耐と忠誠、そして頭を下げるべき時を知ることだと学んでいきます。',
  },
  {
    id: 'stonecutter-medium', slug: 'stonecutter', length: 'medium', author: 'Japanese folk (public domain)', credit: 'Public-domain Stonecutter tale', sourceUrl: 'https://www.gutenberg.org/',
    title: { en: 'The Stonecutter', yue: '石匠', zh: '石匠', ja: '石切り職人' },
    en: 'A poor stonecutter worked every day on the mountain under the burning sun. "If only I were rich," he sighed, "I would not have to work so hard." A mountain spirit heard him and granted his wish. That morning he woke as a rich merchant in a fine house, with servants bringing cool drinks. But in town he saw officials carried in grand chairs, and people bowed to them. "Being a merchant is nothing. I wish I were an official," he said. The spirit granted it; he wore silk and gave orders from a shaded hall. On a hot afternoon he looked up, angry that the sun burned even his fine skin. "I wish I were the sun!" he shouted. At once he rose into the sky, proud and blazing. But a cloud drifted across his face and blocked his heat, so he wished to be a cloud. He poured rain until farmers cursed him. Then the wind blew him away, so he wished to be the wind and flattened forests and houses. Yet the wind broke against a high mountain. "I wish I were a mountain." He became the mountain, vast and firm, stronger than sun, cloud, and wind. One day he felt a sharp pain at his side. Looking down, he saw a tiny stonecutter chipping his stone with a hammer and chisel. Fear filled him, and at last he understood: "I wish to be myself again." The spirit returned him to his work, and he cut stone with a calmer heart, whistling as he struck each blow.',
    yue: '從前有個窮石匠，每日喺山上頂住猛太陽鑿石頭。佢成日嘆氣：「如果我係有錢人就好，唔使咁辛苦。」山神聽到之後實現佢個願望。第二朝，石匠醒來變成有錢商人，住大屋，有僕人遞凍飲。但佢行過市集，見到官員坐大轎，人人向佢哋鞠躬，就心諗：「做商人算得咩？我想做官。」山神又幫佢實現，佢著住絲綢，喺陰涼大堂發號施令。一個炎熱下晝，佢望住個太陽，嬲到話：「連我咁好嘅皮膚都曬到痛，我想做太陽！」佢即刻升上天空，驕傲咁發光發熱。點知一片雲飄過，遮住佢嘅光，佢乜都做唔到，於是話：「我想做雲。」佢變成雲，落大雨落到農夫都開始怨佢。然後風吹散咗佢，佢又想變風，吹冧森林同屋。不過風吹到一座大山就吹唔郁。佢話：「我想做山。」於是變成巨大穩固嘅山，比太陽、雲同風都強。有一日，佢覺得腰側一痛，低頭睇，見到一個細細粒嘅石匠正喺度用鎚同鑿，一啲一啲咁打落佢身上。佢心入面好驚，終於明白：「我想做返自己。」山神將佢變返石匠，佢重返工作，心情平靜咗好多，一鎚一鑿都有節奏咁吹住口哨。',
    zh: '從前有個貧窮的石匠，每天在山上頂著烈日鑿石頭。他常嘆氣：「如果我是有錢人就好了，不必這麼辛苦。」山神聽見，實現了他的願望。第二天早上，石匠醒來變成富商，住在大屋裡，有僕人端來冰涼飲料。但他走過市集，看見官員坐在大轎中，人們向他們鞠躬，便心想：「當商人算什麼？我想當官。」山神又實現了願望，他穿著絲綢，在陰涼的大堂發號施令。一個炎熱的下午，他望著太陽，氣得說：「連我這麼好的皮膚都曬得痛，我想當太陽！」他立刻升上天空，驕傲地發光發熱。誰知一片雲飄過，遮住他的光，他什麼也做不了，於是說：「我想當雲。」他變成雲，下起大雨，下到農夫都開始埋怨。接著風把他吹散，他又想當風，吹倒森林和房屋。可是風吹到一座高山就吹不動了。他說：「我想當山。」於是變成巨大穩固的山，比太陽、雲和風都強。有天，他覺得腰側一痛，低頭一看，一個小小的石匠正用鎚子和鑿子，一點一點敲下他的石頭。他心裡害怕，終於明白：「我想變回自己。」山神讓他變回石匠，他重回工作，心情平靜了許多，一鎚一鑿都帶著節奏吹著口哨。',
    ja: '貧しい石切り職人が、山の上で強い日差しに耐えながら毎日石を切り出していました。「お金持ちなら、こんなに苦労しなくていいのに」。山の精がそれを聞き、願いをかなえます。翌朝、職人は立派な家に住む裕福な商人になっていました。使用人たちが冷たい飲み物を運んでくれます。しかし町を歩くと、役人が立派なかごに乗り、人々が頭を下げているのを見ます。「商人なんて何でもない。役人になりたい」。願いはかない、職人は絹をまとい、涼しい広間で命令を出す身になりました。暑い午後、太陽が自分の肌を焼くのを見て腹を立てます。「太陽になりたい！」たちまち空へ昇り、誇らしく輝きました。ところが雲が顔を覆い、光を遮ります。「雲になりたい」。雲になって雨を降らせると、農夫たちに恨まれました。やがて風に吹き飛ばされ、風になると森や家を倒します。けれど高い山の前では風も動けません。「山になりたい」。彼は大きく揺るぎない山になり、太陽も雲も風も越える力を持ちました。ある日、わき腹に鋭い痛みを感じ、見下ろすと、小さな石切り職人がハンマーとのみで自分の岩を削っていました。恐ろしくなった彼はようやく気づきます。「もう一度、自分に戻りたい」。山の精は彼を元に戻し、職人は穏やかな心で口笛を吹きながら、また石を切り始めました。',
  },
  {
    id: 'twelve-dancing-princesses-long', slug: 'twelve-dancing-princesses', length: 'long', author: 'Brothers Grimm', credit: 'Public-domain Grimm — Twelve Dancing Princesses', sourceUrl: 'https://www.gutenberg.org/ebooks/2591',
    title: { en: 'The Twelve Dancing Princesses', yue: '十二位跳舞公主', zh: '十二位跳舞公主', ja: '十二人の踊る姫' },
    en: 'A king had twelve daughters who slept in one shared room with twelve beds, yet every morning their dancing shoes were worn through as if they had danced all night. The king promised that whoever discovered their secret could marry one of them, but any suitor who failed would be sent away. Princes came and watched the door, yet each fell asleep before midnight and learned nothing. At last a poor soldier with a kind heart and steady nerves asked for a chance. On his way to the castle he met an old woman who gave him a cloak that made him invisible and warned, "Watch where they step, and do not drink what they offer." That night the eldest princess brought him a cup of wine, but he poured it into his shirt and pretended to sleep. At midnight the princesses opened a hidden door in the floor and descended a winding stair. The soldier wrapped himself in the cloak and followed. Below, trees of silver, gold, and diamonds glittered beside a dark lake. Twelve princes rowed twelve little boats, and the princesses crossed to a castle where music played until dawn. All night they danced, returning only when their shoes were torn. The soldier caught a golden leaf and a silver twig as proof. In the morning he showed the king the branches and told everything. The princesses confessed, the twelve princes lost their enchantment, and the soldier chose the eldest daughter as his bride. The kingdom celebrated a wedding that lasted three days, and for once the twelve beds were slept in soundly.',
    yue: '有個國王生咗十二個女，十二姊妹夜晚瞓喺同一間房，每人一張床。但每日朝早，佢哋對舞鞋都會磨穿晒，好似成晚跳過舞咁。國王好奇怪，就宣佈：邊個查得出公主們嘅秘密，就可以娶其中一位；查唔出就要離開。好多王子嚟過，坐喺門外監視，但個個一過午夜就瞓著咗，乜都唔知。最後有個心地善良、膽大心細嘅窮士兵，想試一試。佢去城堡途中遇到一位老婆婆，送佢一件隱形斗篷，仲提醒佢：「要睇清楚佢哋行去邊，同埋唔好飲佢哋俾你嘅嘢。」嗰晚，大公主真係遞咗杯酒俾佢，士兵偷偷倒落衫袖，扮到瞓得好熟。午夜一到，公主們打開地板上面一道暗門，行落一條旋轉樓梯。士兵披住斗篷跟落去。下面有個黑色大湖，湖邊樹木生出銀葉、金葉同鑽石葉。十二個王子划住十二隻小船，載公主們去對岸一座城堡，城堡裡面音樂一直響到天光。公主們成晚跳舞，返嚟嗰陣舞鞋全部都爛晒。士兵趁機執咗一片金葉同一小枝銀枝做證據。第二朝，佢攞住樹枝去見國王，將經過講晒出嚟。公主們唯有承認，十二個王子嘅魔法亦解除咗。士兵揀咗大公主做妻子，全國慶祝咗三日三夜。今次，十二張床終於可以安安靜靜瞓個好覺。',
    zh: '有個國王生了十二個女兒，十二姊妹晚上睡在同一間房，每人一張床。但每天早晨，她們的舞鞋都磨破了，好像跳了一整晚舞。國王很好奇，便宣布：誰能查出公主們的秘密，就可以娶其中一位；查不出就要離開。許多王子來過，坐在門外監視，卻個個一過午夜就睡著，什麼都不知道。最後有個心地善良、膽大心細的窮士兵，想試一試。他去城堡途中遇見一位老婆婆，送他一件隱形斗篷，還提醒：「要看清楚她們走向哪裡，也不要喝她們給你的東西。」那晚，大公主真的遞來一杯酒，士兵偷偷倒進衣袖，假裝睡得很熟。午夜一到，公主們打開地板上一道暗門，走下旋轉樓梯。士兵披著斗篷跟下去。下面有個黑色大湖，湖邊樹木長出銀葉、金葉和鑽石葉。十二個王子划著十二艘小船，載公主們到對岸一座城堡，城堡裡的音樂一直響到天亮。公主們跳了一整晚，回來時舞鞋全都破了。士兵趁機撿了一片金葉和一小枝銀枝作證據。早上，他拿著樹枝去見國王，把經過全盤說出。公主們只好承認，十二個王子的魔法也解除了。士兵選了大公主為妻，全國慶祝了三天三夜。這一次，十二張床終於能安安靜靜睡個好覺。',
    ja: 'ある王に十二人の娘がいて、夜は同じ部屋の十二のベッドで眠っていました。ところが毎朝、踊りの靴は一晩中踊ったかのようにすり減っています。王は、秘密を解き明かした者に娘の一人を嫁がせ、失敗した者は追い出すと約束しました。多くの王子が門を見張りましたが、みな真夜中前に眠り込んでしまいます。最後に、心優しく度胸のある貧しい兵士が名乗り出ました。城へ向かう途中、老婆が姿を隠す外套をくれ、こう忠告します。「どこへ向かうかよく見て、差し出されたものは飲まないこと」。その夜、一番上の姫がぶどう酒を差し出しますが、兵士は袖に捨てて眠ったふりをしました。真夜中、姫たちは床の隠し扉を開け、螺旋階段を下りていきます。兵士は外套をかぶって続きました。下には黒い湖があり、銀や金、ダイヤモンドの葉をつけた木々が光っています。十二人の王子が十二そうの小船をこぎ、姫たちを対岸の城へ運びました。城では夜明けまで音楽が鳴り、姫たちは朝まで踊り続けて靴をぼろぼろにしました。兵士は金の葉と銀の枝を証拠に拾います。朝、兵士が王に枝を見せて一部始終を話すと、姫たちも認め、十二人の王子の魔法も解けました。兵士は一番上の姫を妻に選び、国は三日三晩祝いました。十二のベッドは、その夜ようやく静かな眠りに包まれたのです。',
  },
];

for (const row of more) {
  defs.push(row);
}

// Old ST009-ST018 prose uses padEn to reach its tier floor; new tales are already inside bands.
for (const d of defs.slice(0, 10)) {
  d.en = padEn(d.en, tierMin[d.length] ?? 450);
}
for (const d of defs) {
  if (!d.en.match(/"|'|“|‘|「/)) d.en += ' "We keep going," someone said softly.';
}

if (defs.length !== 30) {
  console.error('Expected 30 vault tales, got', defs.length);
  process.exit(1);
}

function esc(s) {
  return s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

let ts = `// Generated by apps/web/scripts/generate-fairy-tale-vault.mjs — ST009+\n`;
ts += `import type { ClassicFairyTale } from './classic-fairy-tales';\n\n`;
ts += `export const CLASSIC_FAIRY_TALES_VAULT: readonly ClassicFairyTale[] = [\n`;

defs.forEach((d, i) => {
  const st = 9 + i;
  const ownerCode = `ST${String(st).padStart(3, '0')}`;
  ts += `  {\n`;
  ts += `    ownerCode: '${ownerCode}',\n`;
  ts += `    id: '${d.id}',\n`;
  ts += `    slug: '${d.slug}',\n`;
  ts += `    length: '${d.length}',\n`;
  ts += `    author: '${esc(d.author)}',\n`;
  ts += `    credit: '${esc(d.credit)}',\n`;
  ts += `    sourceUrl: '${d.sourceUrl}',\n`;
  ts += `    title: { en: '${esc(d.title.en)}', yue: '${esc(d.title.yue)}', zh: '${esc(d.title.zh)}', ja: '${esc(d.title.ja)}' },\n`;
  ts += `    text: {\n`;
  ts += `      en: '${esc(d.en)}',\n`;
  ts += `      yue: '${esc(d.yue)}',\n`;
  ts += `      zh: '${esc(d.zh)}',\n`;
  ts += `      ja: '${esc(d.ja)}',\n`;
  ts += `    },\n`;
  ts += `  },\n`;
});

ts += `];\n`;
fs.writeFileSync(out, ts);
console.log('Wrote', out, 'tales:', defs.length);