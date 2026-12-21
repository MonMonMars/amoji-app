// Book-recommendation library (J-183).
// Titles of well-known bestsellers plus short ORIGINAL blurbs.
// Never quote or reconstruct copyrighted book text.

import { toTraditional } from './cjk-script';
import { detectLibraryLength } from './library-length';

export type BookLang = 'en' | 'yue' | 'zh' | 'ja';

export type BookRecommendation = {
  id: string;
  title: string;
  author: string;
  year: number;
  blurbs: Record<BookLang, string>;
};

function B(
  yue: string,
  zh: string,
  ja: string,
  en: string,
): Record<BookLang, string> {
  return { yue, zh: toTraditional(zh), ja, en };
}

/** Companion-safe recommendations. Blurbs are original summaries, not excerpts. */
export const BOOK_RECOMMENDATIONS: readonly BookRecommendation[] = [
  {
    id: 'brief-history-of-time',
    title: 'A Brief History of Time',
    author: 'Stephen Hawking',
    year: 1988,
    blurbs: B(
      '一本想同普通人講宇宙點樣開始、時間點樣行嘅科普書。適合鍾意發問嘅大人慢慢睇。',
      '一本想跟普通人講宇宙如何開始、時間如何走的科普書。適合喜歡發問的成年人慢慢讀。',
      '宇宙のはじまりや時間の流れを、専門外の読者にも届けようとした科学の本です。',
      'A popular-science book that walks a curious adult through the start of the universe and the nature of time.',
    ),
  },
  {
    id: 'selfish-gene',
    title: 'The Selfish Gene',
    author: 'Richard Dawkins',
    year: 1976,
    blurbs: B(
      '用基因做主角，講生物點樣延續。文字清楚，適合鍾意研究生命嘅人。',
      '用基因做主角，講生物如何延續。文字清楚，適合喜歡研究生命的人。',
      '遺伝子を主役にして、生き物がどう続いていくかを考える科学の本です。',
      'A science book that puts genes at the center of how living things continue, written for curious adult readers.',
    ),
  },
  {
    id: 'sapiens',
    title: 'Sapiens: A Brief History of Humankind',
    author: 'Yuval Noah Harari',
    year: 2011,
    blurbs: B(
      '由遠古人類講到今日社會，問我哋點解會合作、會講故事。適合鍾意歷史同思考嘅人。',
      '从远古人类讲到今日社会，问我们为何会合作、会讲故事。适合喜欢历史和思考的人。',
      '人類の長い道のりをたどり、協力や物語が社会をどう作ったかを考える本です。',
      'A wide adult history that asks how cooperation and shared stories shaped human societies.',
    ),
  },
  {
    id: 'thinking-fast-and-slow',
    title: 'Thinking, Fast and Slow',
    author: 'Daniel Kahneman',
    year: 2011,
    blurbs: B(
      '講人腦有快判斷同慢思考兩套系統。適合想了解自己點樣做決定嘅大人。',
      '讲人脑有快判断和慢思考两套系统。适合想了解自己如何做决定的成年人。',
      'すばやい判断と、ゆっくり考える思考の違いをやさしく整理した本です。',
      'An adult psychology book about the quick judgments and slower reasoning people use every day.',
    ),
  },
  {
    id: 'short-history-nearly-everything',
    title: 'A Short History of Nearly Everything',
    author: 'Bill Bryson',
    year: 2003,
    blurbs: B(
      '用輕鬆語氣帶你行過科學史，由地球到細小粒子。適合鍾意閱讀又想開心學嘢嘅人。',
      '用轻松语气带你走过科学史，从地球到细小粒子。适合喜欢阅读又想开心学习的人。',
      '地球や科学の発見を、軽い語り口でたどる大人向けの読み物です。',
      'A cheerful adult tour of science history, from the Earth itself to the tiny pieces that make it up.',
    ),
  },
  {
    id: 'cosmos',
    title: 'Cosmos',
    author: 'Carl Sagan',
    year: 1980,
    blurbs: B(
      '邀請你用好奇心望星空，記得科學同謙虛可以一齊存在。',
      '邀请你用好奇心望星空，记得科学和谦虚可以一起存在。',
      '星空を見上げる好奇心と、科学の謙虚さをいっしょに味わえる本です。',
      'A warm invitation to look at the night sky with curiosity, patience, and scientific humility.',
    ),
  },
  {
    id: 'gene-mukherjee',
    title: 'The Gene: An Intimate History',
    author: 'Siddhartha Mukherjee',
    year: 2016,
    blurbs: B(
      '由家族故事講到基因科學，文字細心。適合鍾意研究同閱讀嘅大人。',
      '从家族故事讲到基因科学，文字细心。适合喜欢研究和阅读的成年人。',
      '家族の物語と遺伝子科学をつないで語る、丁寧な大人向けの本です。',
      'An adult history that connects family stories with the science of genes, told with care.',
    ),
  },
  {
    id: 'homo-deus',
    title: 'Homo Deus: A Brief History of Tomorrow',
    author: 'Yuval Noah Harari',
    year: 2015,
    blurbs: B(
      '延續人類歷史嘅問題，想像科技同社會之後可能點行。適合鍾意思考未來嘅人。',
      '延续人类历史的问题，想象科技和社会之后可能怎么走。适合喜欢思考未来的人。',
      'これまでの人類史をふまえ、これからの社会や技術を考える本です。',
      'A follow-on adult history that asks how technology and society might change what people value next.',
    ),
  },
  {
    id: 'factfulness',
    title: 'Factfulness',
    author: 'Hans Rosling',
    year: 2018,
    blurbs: B(
      '教你用數據睇世界，少啲被嚇人新聞帶住走。積極、清楚，適合日常閱讀。',
      '教你用数据看世界，少一点被吓人新闻带着走。积极、清楚，适合日常阅读。',
      '数字で世界を見て、思い込みを減らそうとする前向きな一冊です。',
      'A hopeful adult guide to reading the world with data instead of fearful first impressions.',
    ),
  },
  {
    id: 'educated',
    title: 'Educated',
    author: 'Tara Westover',
    year: 2018,
    blurbs: B(
      '一個大人靠學習改寫自己人生嘅回憶錄。講堅持同閱讀，氣氛認真但正面。',
      '一个成年人靠学习改写自己人生的回忆录。讲坚持和阅读，气氛认真但正面。',
      '学びによって自分の道を切りひらいた大人の回想記です。',
      'An adult memoir about using study and reading to build a wider life, told with determination.',
    ),
  },
  {
    id: 'immortal-life',
    title: 'The Immortal Life of Henrietta Lacks',
    author: 'Rebecca Skloot',
    year: 2010,
    blurbs: B(
      '講科學發現背後一個人同家庭嘅故事，提醒研究都要尊重人。',
      '讲科学发现背后一个人和家庭的故事，提醒研究也要尊重人。',
      '科学の発見の裏側にある一人の人生を、敬意をもってたどる本です。',
      'An adult nonfiction story about a scientific discovery and the person and family behind it.',
    ),
  },
  {
    id: 'silent-spring',
    title: 'Silent Spring',
    author: 'Rachel Carson',
    year: 1962,
    blurbs: B(
      '提醒人留意環境同化學物質嘅影響。經典科普，適合鍾意研究自然嘅人。',
      '提醒人留意环境和化学物质的影响。经典科普，适合喜欢研究自然的人。',
      '自然と化学物質の関係を見つめ直した、環境科学の古典です。',
      'A classic adult science book that asked readers to notice how chemicals affect the living world.',
    ),
  },
  {
    id: 'sixth-extinction',
    title: 'The Sixth Extinction',
    author: 'Elizabeth Kolbert',
    year: 2014,
    blurbs: B(
      '帶你認識地球史上幾次大滅絕，同今日物種面對嘅壓力。適合鍾意自然研究。',
      '带你认识地球史上几次大灭绝，和今日物种面对的压力。适合喜欢自然研究。',
      '地球の大きな絶滅の歴史と、いまの生き物の課題を考える本です。',
      'An adult science book about past mass extinctions and the pressures living species face now.',
    ),
  },
  {
    id: 'guns-germs-steel',
    title: 'Guns, Germs, and Steel',
    author: 'Jared Diamond',
    year: 1997,
    blurbs: B(
      '用地理同環境解釋唔同社會點樣發展。適合鍾意歷史研究嘅大人。',
      '用地理和环境解释不同社会如何发展。适合喜欢历史研究的成年人。',
      '地理や環境が社会の歩みにどう影響したかを考える歴史の本です。',
      'An adult history that looks at how geography and environment shaped different societies.',
    ),
  },
  {
    id: 'double-helix',
    title: 'The Double Helix',
    author: 'James D. Watson',
    year: 1968,
    blurbs: B(
      '科學家回憶發現遺傳密碼雙螺旋結構嘅過程。適合鍾意實驗室故事同研究日常。',
      '科學家回憶發現遺傳密碼雙螺旋結構的過程。適合喜歡實驗室故事與研究日常。',
      '二重らせん構造が見つかるまでの研究の日々を振り返る回想です。',
      'A scientist’s adult memoir of the race to understand DNA’s structure and the lab work behind it.',
    ),
  },
  {
    id: 'feynman-joking',
    title: "Surely You're Joking, Mr. Feynman!",
    author: 'Richard P. Feynman',
    year: 1985,
    blurbs: B(
      '物理學家用開心口吻講研究、好奇心同生活趣事。適合想輕鬆閱讀嘅大人。',
      '物理学家用开心口吻讲研究、好奇心和生活趣事。适合想轻松阅读的成年人。',
      '物理学者が好奇心いっぱいに研究や日常を語る、明るい読み物です。',
      'A lively adult collection of stories about curiosity, research, and everyday mischief in science.',
    ),
  },
  {
    id: 'man-who-mistook',
    title: 'The Man Who Mistook His Wife for a Hat',
    author: 'Oliver Sacks',
    year: 1985,
    blurbs: B(
      '神經科醫生用尊重嘅筆觸寫病人故事，令人更明白腦同感受。',
      '神经科医生用尊重的笔触写病人故事，令人更明白脑和感受。',
      '脳と心の不思議を、患者さんへの敬意とともに描いた臨床の物語です。',
      'A neurologist’s adult case stories that treat patients with respect while explaining the brain.',
    ),
  },
  {
    id: 'why-we-sleep',
    title: 'Why We Sleep',
    author: 'Matthew Walker',
    year: 2017,
    blurbs: B(
      '講睡眠點樣影響記憶、心情同健康。適合想照顧自己日常節奏嘅大人。',
      '讲睡眠如何影响记忆、心情和健康。适合想照顾自己日常节奏的成年人。',
      '眠りが記憶や気分、健康にどう関わるかをまとめた大人向けの本です。',
      'An adult science book about how sleep supports memory, mood, and everyday health.',
    ),
  },
  {
    id: 'hidden-life-of-trees',
    title: 'The Hidden Life of Trees',
    author: 'Peter Wohlleben',
    year: 2015,
    blurbs: B(
      '用溫柔眼光睇樹林點樣互相支持。適合散步之後慢慢閱讀。',
      '用温柔眼光看树林如何互相支持。适合散步之后慢慢阅读。',
      '森の木々がどうつながり合うかを、やさしい目で見つめる本です。',
      'A gentle adult nature book about how trees in a forest support one another.',
    ),
  },
  {
    id: 'lab-girl',
    title: 'Lab Girl',
    author: 'Hope Jahren',
    year: 2016,
    blurbs: B(
      '植物科學家寫自己嘅研究同友情。積極、細心，適合鍾意實驗室生活嘅人。',
      '植物科学家写自己的研究和友情。积极、细心，适合喜欢实验室生活的人。',
      '植物学者が研究と友情の日々を綴った、前向きな回想です。',
      'A botanist’s adult memoir about lab work, plants, and the friendships that keep research going.',
    ),
  },
  {
    id: 'the-body-bryson',
    title: 'The Body: A Guide for Occupants',
    author: 'Bill Bryson',
    year: 2019,
    blurbs: B(
      '用輕鬆方式介紹人體點樣運作。只講健康常識，唔係身材數字。',
      '用轻松方式介绍人体如何运作。只讲健康常识，不是身材数字。',
      '体のしくみを楽しい語り口で案内する、健康の一般向けガイドです。',
      'A light adult guide to how the human body works as a living system, not a size chart.',
    ),
  },
  {
    id: 'atomic-habits',
    title: 'Atomic Habits',
    author: 'James Clear',
    year: 2018,
    blurbs: B(
      '講細小習慣點樣慢慢變成大改變。實用、正面，適合想每日進步一點嘅人。',
      '讲细小习惯如何慢慢变成大改变。实用、正面，适合想每天进步一点的人。',
      '小さな習慣を積み重ねて、毎日を少しずつ整えるための実用書です。',
      'A practical adult book about small daily habits that add up to steadier change.',
    ),
  },
  {
    id: 'outliers',
    title: 'Outliers',
    author: 'Malcolm Gladwell',
    year: 2008,
    blurbs: B(
      '問成功背後有幾多練習、時機同環境。適合鍾意研究人點樣成長。',
      '问成功背后有多少练习、时机和环境。适合喜欢研究人如何成长。',
      '練習やタイミング、環境が人の成長にどう関わるかを考える本です。',
      'An adult look at how practice, timing, and surroundings shape the way people grow.',
    ),
  },
  {
    id: 'quiet',
    title: 'Quiet: The Power of Introverts in a World That Can\'t Stop Talking',
    author: 'Susan Cain',
    year: 2012,
    blurbs: B(
      '為內向嘅人打氣，講安靜都可以有力量。適合慢慢閱讀、細心思考。',
      '为内向的人打气，讲安静也可以有力量。适合慢慢阅读、细心思考。',
      '内向的な人の静かな力を、丁寧に見つけ直す本です。',
      'An encouraging adult book about the quiet strengths introverts bring to study, work, and friendship.',
    ),
  },
  {
    id: 'range-epstein',
    title: 'Range: Why Generalists Triumph in a Specialized World',
    author: 'David Epstein',
    year: 2019,
    blurbs: B(
      '講廣泛學習都可以走出自己條路。適合鍾意多方面閱讀同研究嘅人。',
      '讲广泛学习也可以走出自己的路。适合喜欢多方面阅读和研究的人。',
      'ひとつに絞らず広く学ぶことの強さを考える、大人向けの本です。',
      'An adult book about why wide reading and mixed interests can still lead to deep skill.',
    ),
  },
  {
    id: 'project-hail-mary',
    title: 'Project Hail Mary',
    author: 'Andy Weir',
    year: 2021,
    blurbs: B(
      '一部講科學解難同合作嘅小說。節奏明快，適合鍾意太空同研究嘅大人。',
      '一部讲科学解难和合作的小说。节奏明快，适合喜欢太空和研究的成年人。',
      '科学で難題を解いていく、協力と発見の物語です。',
      'An adult science-fiction novel about solving a huge problem with research, patience, and cooperation.',
    ),
  },
  {
    id: 'midnight-library',
    title: 'The Midnight Library',
    author: 'Matt Haig',
    year: 2020,
    blurbs: B(
      '一個關於選擇同重新出發嘅故事。溫柔、正面，適合夜晚慢慢睇。',
      '一个关于选择和重新出发的故事。温柔、正面，适合夜晚慢慢看。',
      '選び直しとやり直しの可能性を、やさしく描いた物語です。',
      'A hopeful adult novel about choices, second chances, and the comfort of a quiet library.',
    ),
  },
  {
    id: 'origin-of-species',
    title: 'On the Origin of Species',
    author: 'Charles Darwin',
    year: 1859,
    blurbs: B(
      '經典科學著作，講生物點樣隨環境慢慢改變。適合有耐性嘅成年讀者。',
      '经典科学著作，讲生物如何随环境慢慢改变。适合有耐心的成年读者。',
      '生き物が環境とともに変わっていく様子を記した、科学史の古典です。',
      'A classic adult science work on how living things change over long stretches of time.',
    ),
  },
];

export type BookBlurbLength = 'short' | 'medium' | 'long';

type BookExtendedBlurb = Record<BookLang, { medium: string; long: string }>;

function X(
  yueM: string,
  yueL: string,
  zhM: string,
  zhL: string,
  jaM: string,
  jaL: string,
  enM: string,
  enL: string,
): BookExtendedBlurb {
  return {
    yue: { medium: yueM, long: `${yueM} ${yueL}` },
    zh: { medium: toTraditional(zhM), long: `${toTraditional(zhM)} ${toTraditional(zhL)}` },
    ja: { medium: jaM, long: `${jaM} ${jaL}` },
    en: { medium: enM, long: `${enM} ${enL}` },
  };
}

/**
 * Original medium/long reading notes for every recommendation, in all four
 * languages. Medium adds one sentence to the short blurb; long adds both.
 * No book text is quoted. CJK entries avoid Latin letters.
 */
const BOOK_EXTENDED_BLURBS: Record<string, BookExtendedBlurb> = {
  'brief-history-of-time': X(
    '如果你對黑洞、大爆炸同時間嘅起點有好奇，呢本書會用日常比喻帶你一步步諗清楚。',
    '可以每晚讀一小節，遇到抽象概念就停低想像一下；讀完你會發現，宇宙問題唔一定要有實驗室先可以開始思考。',
    '如果你對黑洞、大爆炸與時間的起點有好奇，這本書會用日常比喻帶你一步步想清楚。',
    '可以每晚讀一小節，遇到抽象概念就停下來想像；讀完你會發現，宇宙問題不一定要有實驗室才能開始思考。',
    'ブラックホールやビッグバン、時間のはじまりに興味があるなら、身近なたとえで少しずつ考えを整理できる一冊です。',
    '毎晩少しずつ読み、難しいところは立ち止まって想像してみてください。宇宙の問いは、特別な研究室がなくても考え始められます。',
    'If black holes, the big bang, or the beginning of time make you curious, this book uses everyday pictures to walk you through them step by step.',
    'Read one short section at night and pause whenever an idea feels abstract. By the end you will see that big questions about the universe can begin in an ordinary chair.',
  ),
  'selfish-gene': X(
    '作者用清楚嘅比喻解釋遺傳同合作，讀完會更明白點解生物會做出看似利他嘅行為。',
    '適合分章慢慢讀，邊讀邊諗身邊嘅例子；唔需要科學背景，只要願意追住一個問題就可以。',
    '作者用清楚的比喻解釋遺傳與合作，讀完會更明白為什麼生物會做出看似利他的行為。',
    '適合分章慢慢讀，邊讀邊想身邊的例子；不需要科學背景，只要願意追著一個問題就可以。',
    '遺伝と協力を身近なたとえで説明してくれるので、生き物の行動がなぜそう見えるのか考えやすくなります。',
    '章ごとにゆっくり読み、身の回りの例を思い浮かべてみてください。専門知識がなくても、問いを追うだけで読めます。',
    'The author uses clear pictures to explain inheritance and cooperation, so acts that look unselfish become easier to think about.',
    'Read it chapter by chapter and test each idea against something you have noticed. No science background is needed, only patience with one question.',
  ),
  sapiens: X(
    '由語言、宗教到金錢，作者用大問題串起人類歷史，適合邊讀邊同自己對話。',
    '唔需要同意每一個結論，當佢係一場思想練習就好；讀完可以揀一個章節再返去睇。',
    '從語言、宗教到金錢，作者用大問題串起人類歷史，適合邊讀邊和自己對話。',
    '不需要同意每一個結論，把它當成一場思想練習就好；讀完可以挑一個章節再回去看。',
    '言葉や宗教、お金まで、大きな問いで人類の歴史をつないでくれるので、読みながら自分に問いかけたくなります。',
    'すべての結論に賛成しなくても大丈夫です。考えるための練習として読み、気になった章をあとで読み返してみてください。',
    'From language and religion to money, the author ties human history together with large questions that invite you to argue back.',
    'You do not have to agree with every claim. Treat it as a workout for your own thinking, then return to the chapter that stayed with you.',
  ),
  'thinking-fast-and-slow': X(
    '書入面有好多日常例子，幫你分辨幾時係直覺快答，幾時需要停低慢諗。',
    '適合放喺枱邊每次讀幾頁，讀完試下喺生活入面認出一個例子；唔使一次過讀完。',
    '書裡有很多日常例子，幫你分辨什麼時候是直覺快答，什麼時候需要停下來慢想。',
    '適合放在桌邊每次讀幾頁，讀完試著在生活中認出一個例子；不必一次讀完。',
    '日常の例がたくさん出てくるので、どこが直感の速い答えで、どこで立ち止まって考えるべきか見分けやすくなります。',
    '机のそばに置いて少しずつ読み、生活の中でひとつ例を見つけてみてください。一気に読まなくて大丈夫です。',
    'Plenty of everyday examples help you notice when a quick gut answer is useful and when it is wiser to stop and think slowly.',
    'Keep it nearby and read a few pages at a time. Try to spot one example in your own day before you pick it up again.',
  ),
  'short-history-nearly-everything': X(
    '由地球年齡到元素來源，作者用講故事方式把科學發現串埋一齊，讀落唔覺悶。',
    '適合一次讀一章，遇到感興趣嘅科學家就記低個名；呢本書可以當成探索科學史嘅地圖。',
    '從地球年齡到元素來源，作者用說故事的方式把科學發現串在一起，讀起來不覺得悶。',
    '適合一次讀一章，遇到感興趣的科學家就記下名字；這本書可以當成探索科學史的地圖。',
    '地球の年齢から元素の生まれまで、科学の発見を物語のようにつないでくれるので、飽きずに読めます。',
    '一章ずつ読み、気になった科学者の名前をメモしてみてください。科学史を歩くための地図のように使えます。',
    'From the age of the Earth to where the elements came from, the author links discoveries like a story so the tour never feels heavy.',
    'Read one chapter at a time and jot down the name of any scientist who catches your eye. It works like a map for further wandering.',
  ),
  cosmos: X(
    '書入面有好多關於行星、生命同人類位置嘅反思，適合夜晚靜靜讀一兩節。',
    '讀完可以望出窗外諗一諗，將科學知識同自己嘅好奇連埋一齊；適合反覆返去睇。',
    '書裡有很多關於行星、生命與人類位置的反思，適合夜晚靜靜讀一兩節。',
    '讀完可以望向窗外想一想，把科學知識和自己的好奇連在一起；適合反覆回去看。',
    '惑星や生命、人間の立ち位置についての静かな考察が多く、夜に少しずつ読むのに向いています。',
    '読み終えたら窓の外を見て、科学の知識と自分の好奇心をつなげてみてください。何度でも戻れる本です。',
    'Quiet reflections on planets, life, and where people fit in the picture make this a good book for one or two sections at night.',
    'After a section, look out of a window and connect what you read to your own wonder. It rewards returning to it more than once.',
  ),
  'gene-mukherjee': X(
    '作者把家族經歷同科學史交錯鋪排，令遺傳知識唔再只係課本裡面嘅名詞。',
    '讀嘅時候可以留意自己家族有咩相似之處，但唔使急住下結論；適合喜歡慢讀嘅人。',
    '作者把家族經歷與科學史交錯鋪排，讓遺傳知識不再只是課本裡的名詞。',
    '讀的時候可以留意自己家族有什麼相似之處，但不必急著下結論；適合喜歡慢讀的人。',
    '家族の出来事と科学の歴史を重ねて語るので、遺伝の知識が教科書の言葉ではなく身近なものになります。',
    '自分の家族に似たところがないか眺めながら、ゆっくり読んでみてください。結論を急がなくて大丈夫です。',
    'Family memories and scientific history are woven together, so genetics feels less like a textbook term and more like a human story.',
    'Read slowly and notice what repeats in your own family without rushing to explain it. This one suits unhurried readers.',
  ),
  'homo-deus': X(
    '作者問嘅係價值同選擇：當科技越嚟越強，人仲想保留啲咩？',
    '唔係未來預言書，更似一份思考清單；適合讀完同朋友傾一個晚上。',
    '作者問的是價值與選擇：當科技越來越強，人還想保留什麼？',
    '這不是未來預言書，更像一份思考清單；適合讀完和朋友聊一個晚上。',
    '技術が強くなるほど、人は何を残したいのか。価値と選択について考えさせてくれる本です。',
    '未来を当てる本というより、考えるためのリストです。読み終えたら友だちと一晩話してみたくなるでしょう。',
    'The real question is about values and choices: as technology grows stronger, what do people still want to keep?',
    'It is less a prophecy and more a checklist for thinking. Finish a chapter and talk it over with a friend for an evening.',
  ),
  factfulness: X(
    '書入面用圖表同日常問題練習，幫你分辨感覺同數據之間嘅距離。',
    '讀完可以試下睇新聞時停一秒，問自己數字講咩；適合想平靜面對資訊嘅人。',
    '書裡用圖表與日常問題練習，幫你分辨感覺和數據之間的距離。',
    '讀完可以試著看新聞時停一秒，問自己數字說什麼；適合想平靜面對資訊的人。',
    'グラフと身近な問いを使って、感覚とデータのあいだの距離を確かめる練習ができます。',
    '読み終えたらニュースを見るときに一拍おいて、数字は何を言っているのか考えてみてください。落ち着いて情報に向き合いたい人に。',
    'Charts and everyday questions train you to notice the gap between a first feeling and what the numbers actually say.',
    'Next time a headline startles you, pause and ask what the figures tell you. A steady companion for busy news days.',
  ),
  educated: X(
    '作者寫自己點樣由封閉環境走進學校，文字坦白，講學習同時講家庭關係。',
    '適合慢慢讀，唔使當成成功公式；可以留意佢點樣一步一步建立自己嘅判斷。',
    '作者寫自己如何從封閉環境走進學校，文字坦白，談學習也談家庭關係。',
    '適合慢慢讀，不必當成成功公式；可以留意她如何一步步建立自己的判斷。',
    '閉ざされた環境から学びへ踏み出した道のりを、率直な言葉で描いています。学びと家族の関係の両方が残ります。',
    '成功の公式として読まなくて大丈夫です。彼女が自分の考えを少しずつ育てていく過程に注目してみてください。',
    'The writer describes stepping from a closed world into study with plain honesty, keeping both learning and family in view.',
    'Read it slowly and do not treat it as a recipe for success. Watch instead how she builds her own judgment one step at a time.',
  ),
  'immortal-life': X(
    '呢本書把研究倫理、家庭記憶同科學進步放在同一個故事裡面，讀完會多想一層。',
    '適合對醫學同社會議題有興趣嘅人；讀嘅時候可以留意研究者同家屬各有咩聲音。',
    '這本書把研究倫理、家庭記憶與科學進步放在同一個故事裡，讀完會多想一層。',
    '適合對醫學與社會議題有興趣的人；讀的時候可以留意研究者與家屬各有什麼聲音。',
    '研究の倫理、家族の記憶、科学の進歩をひとつの物語に重ねており、読後にもう一歩考えたくなります。',
    '医療や社会の課題に関心がある人に向いています。研究者と家族それぞれの声に耳を傾けながら読んでみてください。',
    'Research ethics, family memory, and scientific progress share one story here, leaving you with another layer to think about.',
    'A good pick for readers curious about medicine and its human cost. Listen for the different voices of researchers and relatives.',
  ),
  'silent-spring': X(
    '作者用清楚嘅觀察提醒我哋，自然入面好多細微變化都同人有關。',
    '雖然寫得早，但問題意識仍然值得讀；適合散步或行山之後返嚟慢慢睇。',
    '作者用清楚的觀察提醒我們，自然裡許多細微變化都與人有關。',
    '雖然寫得早，但問題意識仍然值得讀；適合散步或爬山之後回來慢慢看。',
    '自然の中の小さな変化が人とつながっていることを、丁寧な観察で気づかせてくれます。',
    '書かれた時代は古くても、問いの大切さは色あせません。散歩や山歩きのあとにゆっくり開いてみてください。',
    'Patient observation shows how small changes in the natural world are tied to human choices.',
    'It was written decades ago, yet the questions still matter. A good book to open after a walk outdoors.',
  ),
  'sixth-extinction': X(
    '作者帶住讀者去唔同地方觀察物種，將遠古滅絕同今日變化並排講。',
    '讀完會更留意身邊嘅生態，但唔會覺得只剩絕望；適合喜歡自然觀察嘅人。',
    '作者帶著讀者到不同地方觀察物種，將遠古滅絕與今日變化並排來說。',
    '讀完會更留意身邊的生態，但不會覺得只剩絕望；適合喜歡自然觀察的人。',
    'さまざまな土地で生き物を観察し、遠い昔の絶滅と今の変化を並べて語ります。',
    '身の回りの自然を見る目が少し変わり、それでも希望を捨てなくていいと思わせてくれます。自然観察が好きな人に。',
    'The author travels to watch living species and sets ancient extinctions beside the changes happening now.',
    'You may notice nearby nature a little more closely without feeling that only despair is left. For readers who like field observation.',
  ),
  'guns-germs-steel': X(
    '作者提出一個大問題：點解唔同大陸嘅社會發展速度唔同？然後用地理同環境慢慢拆解。',
    '唔需要全部接受，但可以當作歷史思考嘅起點；適合喜歡邊讀邊反駁嘅大人。',
    '作者提出一個大問題：為什麼不同大陸的社會發展速度不同？然後用地理與環境慢慢拆解。',
    '不需要全部接受，但可以當作歷史思考的起點；適合喜歡邊讀邊反駁的成年人。',
    'なぜ大陸によって社会の進み方が違ったのか。地理や環境から大きな問いを解きほぐしていきます。',
    'すべてを受け入れる必要はありません。歴史を考える出発点として、反論しながら読むのが楽しい一冊です。',
    'The big question is why societies on different continents developed at different speeds, explored through geography and environment.',
    'You do not have to accept every argument. Use it as a starting point for historical thinking and argue back as you read.',
  ),
  'double-helix': X(
    '呢本回憶錄寫實驗室裡面嘅競爭、錯誤同合作，讓人看見科學發現背後嘅日常。',
    '讀嘅時候可以留意作者嘅主觀角度，再配合其他資料一齊思考；適合喜歡科學史故事嘅人。',
    '這本回憶錄寫實驗室裡的競爭、錯誤與合作，讓人看見科學發現背後的日常。',
    '讀的時候可以留意作者的主觀角度，再配合其他資料一起思考；適合喜歡科學史故事的人。',
    '研究室での競争や失敗、協力を描いた回想録で、発見の裏にある日常が見えてきます。',
    '著者の見方には偏りもあるので、ほかの資料とあわせて考えるのがおすすめです。科学史の物語が好きな人に。',
    'A memoir of rivalry, mistakes, and teamwork in the lab that shows the ordinary days behind a famous scientific discovery.',
    'Notice the author’s own point of view and compare it with other accounts. A lively read for anyone who enjoys history of science stories.',
  ),
  'feynman-joking': X(
    '每篇都短，講佢點樣拆開問題、點樣由好奇出發，讀落會想自己都試吓。',
    '適合搭車或者睡前讀一兩篇，輕鬆得嚟又會提醒你保持好奇；唔使順序讀。',
    '每篇都短，談他如何拆解問題、如何從好奇出發，讀起來會想自己也試試看。',
    '適合搭車或睡前讀一兩篇，輕鬆之餘又會提醒你保持好奇；不必按順序讀。',
    'どの章も短く、問題をどう解きほぐすか、好奇心からどう動くかが伝わってきます。',
    '電車や寝る前に少しずつ読むのに向いています。順番に読まなくても、好奇心を思い出させてくれます。',
    'Each piece is short and shows how he took problems apart and followed curiosity wherever it led.',
    'Good for a commute or a few pages before sleep. You can dip in any order and still come away wanting to test something yourself.',
  ),
  'man-who-mistook': X(
    '每個病例都像一篇細心嘅人物速寫，作者會先理解病人，再解釋腦部現象。',
    '適合慢慢讀，唔使一次記住所有醫學名詞；讀完會更尊重每個人理解世界嘅方式。',
    '每個病例都像一篇細心的人物速寫，作者會先理解病人，再解釋腦部現象。',
    '適合慢慢讀，不必一次記住所有醫學名詞；讀完會更尊重每個人理解世界的方式。',
    'どの症例も丁寧な人物のスケッチのようで、まず患者を理解してから脳の働きを説明します。',
    '医学の言葉を全部覚えなくて大丈夫です。人はそれぞれ違うふうに世界を見ていると、やさしく感じられます。',
    'Each case reads like a careful portrait: the author understands the patient first, then explains what the brain is doing.',
    'You do not need to remember every medical term. Read slowly and you may come away with more respect for how differently people see the world.',
  ),
  'why-we-sleep': X(
    '作者用研究同例子解釋作息規律，重點唔係嚇你，而係幫你更了解身體需要。',
    '適合當作生活參考書，每次揀一個習慣試一個星期；例如固定上床時間，觀察自己精神有咩變化。',
    '作者用研究與例子解釋作息規律，重點不是嚇你，而是幫你更了解身體需要。',
    '適合當作生活參考書，每次挑一個習慣試一個星期；例如固定上床時間，觀察自己精神有什麼變化。',
    '研究と例を通して睡眠のリズムを説明し、不安にさせるより体の必要を知る手助けをしてくれます。',
    '生活の参考書として、一週間ひとつだけ試してみてください。たとえば寝る時間を決めて、朝の気分を観察するのがおすすめです。',
    'Research and stories explain sleep rhythms without trying to scare you, helping you understand what the body actually needs.',
    'Use it as a practical reference: test one small routine for a week, such as a steady bedtime, and notice how your mornings feel.',
  ),
  'hidden-life-of-trees': X(
    '作者把樹林寫成一個互相照應嘅社區，讀完再去散步，會忍唔住望多幾眼。',
    '每章都可以獨立讀，適合周末行完公園之後慢慢翻；唔需要植物學背景。',
    '作者把樹林寫成一個互相照應的社區，讀完再去散步，會忍不住多看幾眼。',
    '每章都可以獨立讀，適合週末逛完公園之後慢慢翻；不需要植物學背景。',
    '森を助け合う共同体のように描いているので、読み終えたあとの散歩で木々を長く見つめたくなります。',
    'どの章も独立して読めるので、週末に公園を歩いたあと開いてみてください。植物学の知識は要りません。',
    'The forest is written as a community that looks after its own members, which makes the next walk outside feel different.',
    'Every chapter stands on its own. Open it after a weekend walk in a park; no botanical background is needed.',
  ),
  'lab-girl': X(
    '作者寫實驗室裡面嘅失敗、堅持同友誼，語氣真誠，又有好多植物觀察。',
    '適合喜歡科研日常故事嘅人，讀完可以留意自己身邊有冇一個肯陪你捱過低潮嘅朋友。',
    '作者寫實驗室裡的失敗、堅持與友誼，語氣真誠，又有很多植物觀察。',
    '適合喜歡科研日常故事的人，讀完可以留意自己身邊有沒有願意陪你度過低潮的朋友。',
    '研究室での失敗や粘り強さ、友情を率直に描き、植物の観察もふんだんに登場します。',
    '研究の日常に惹かれる人におすすめです。読み終えたら、自分のそばで支えてくれる友だちのことを思い出してみてください。',
    'Lab failures, persistence, and friendship are told honestly alongside close observations of plants.',
    'A strong pick if you like stories of everyday research. Finish it and think about the friend who stays through the slow seasons.',
  ),
  'the-body-bryson': X(
    '作者用輕鬆語氣講身體各系統點樣合作，重點係健康常識同日常照顧。',
    '適合每次讀一章，讀完唔使背名詞，只要記得一兩個照顧自己嘅小知識就得。',
    '作者用輕鬆語氣談身體各系統如何合作，重點是健康常識與日常照顧。',
    '適合每次讀一章，讀完不必背名詞，只要記得一兩個照顧自己的小知識就好。',
    '体の各しくみがどう協力しているかを軽やかに語り、健康の常識と日々の手入れに焦点を当てています。',
    '一章ずつ読み、用語を覚えるより、自分をいたわる小さな知識をひとつふたつ持ち帰るのがおすすめです。',
    'A light tone explains how the body’s systems work together, keeping the focus on everyday health and care.',
    'Read one chapter at a time. There is no quiz at the end; just bring away one or two small facts that help you look after yourself.',
  ),
  'atomic-habits': X(
    '書入面把習慣拆成提示、行動同回報，並用許多生活例子示範點樣由細步開始。',
    '適合揀一個你真正想改嘅習慣，邊讀邊試一星期；重點係持續，而唔係一次做到完美。',
    '書裡把習慣拆成提示、行動與回報，並用許多生活例子示範如何從小步開始。',
    '適合挑一個你真正想改的習慣，邊讀邊試一個星期；重點是持續，而不是一次做到完美。',
    '習慣をきっかけ、行動、報酬に分け、たくさんの日常例で小さく始める方法を示します。',
    '本当に変えたい習慣をひとつ選び、一週間試しながら読んでみてください。完璧より続けることが大切です。',
    'Habits are broken into cues, actions, and rewards, with everyday examples showing how to begin in small steps.',
    'Choose one habit you actually want to change and test it for a week as you read. Steadiness matters more than a perfect first try.',
  ),
  outliers: X(
    '作者用不同人物故事追問：練習、時機同成長環境各自佔幾多？',
    '適合邊讀邊回想自己識嘅人，唔使急住同意，當成理解成長條件嘅一個角度就好。',
    '作者用不同人物故事追問：練習、時機與成長環境各自佔多少？',
    '適合邊讀邊回想自己認識的人，不必急著同意，當成理解成長條件的一個角度就好。',
    'さまざまな人の物語から、練習やタイミング、育った環境がそれぞれどれくらい関わるのか問いかけます。',
    '身近な人のことを思い浮かべながら読み、賛成するかどうかはゆっくり決めてください。成長の条件を考える一つの視点になります。',
    'Stories of different people ask how much of success comes from practice, timing, and the surroundings someone grew up in.',
    'Read it while thinking of people you know. You do not have to agree with every case; use it as one angle on how people grow.',
  ),
  quiet: X(
    '作者訪問唔同性格嘅人，說明內向唔等於怕事，安靜亦可以有自己嘅堅持同創造力。',
    '適合喺安靜時間慢慢讀，讀完可以更理解身邊鍾意獨處嘅朋友，也更接受自己嘅節奏。',
    '作者訪問不同性格的人，說明內向不等於怕事，安靜也可以有自己的堅持與創造力。',
    '適合在安靜時間慢慢讀，讀完可以更理解身邊喜歡獨處的朋友，也更接受自己的節奏。',
    'いろいろな性格の人への取材から、内向的であることが弱さではなく、静かさにも粘り強さや創造力があると伝えます。',
    '静かな時間にゆっくり読み、ひとりでいる時間を大切にする友だちや、自分のペースを少し理解しやすくなります。',
    'Interviews with different temperaments show that being introverted is not weakness; quiet people have persistence and creativity too.',
    'Read it in a calm hour and you may understand a friend who likes solitude a little better, and your own pace as well.',
  ),
  'range-epstein': X(
    '作者用運動、音樂同工作嘅例子，說明廣泛嘗試點樣幫助人面對新問題。',
    '適合對多方面都有興趣、又怕自己唔夠專一嘅人；讀完可以更安心咁保留好奇心。',
    '作者用運動、音樂與工作的例子，說明廣泛嘗試如何幫助人面對新問題。',
    '適合對多方面都有興趣、又怕自己不夠專一的人；讀完可以更安心地保留好奇心。',
    'スポーツや音楽、仕事の例を通して、幅広く試すことが新しい問題にどう役立つかを示します。',
    'いろいろなことに興味があるのに、専門が定まらないと不安な人に向いています。好奇心を持ち続けてもいいと思えます。',
    'Examples from sport, music, and work show how trying widely can help a person face new problems.',
    'A reassuring read for anyone with many interests who worries about not specializing early. It gives you room to keep exploring.',
  ),
  'project-hail-mary': X(
    '故事靠主角一步步推理同實驗推進，讀者可以跟住佢一齊拆解太空難題。',
    '適合喜歡節奏明快、又有科學解謎元素嘅讀者；讀完會想同人討論合作同信任。',
    '故事靠主角一步步推理與實驗推進，讀者可以跟著他一起拆解太空難題。',
    '適合喜歡節奏明快、又有科學解謎元素的讀者；讀完會想和人討論合作與信任。',
    '主人公が一歩ずつ推理し実験を重ねて物語が進むので、宇宙の難問を一緒に解いている感覚になります。',
    'テンポよく科学の謎を解きたい人に向いています。読み終えたら、協力と信頼について誰かと話したくなるでしょう。',
    'The story moves through one reasoned step and experiment after another, letting you solve the space problem beside the narrator.',
    'A brisk pick for readers who enjoy scientific puzzles. Finish it and you will want to talk with someone about teamwork and trust.',
  ),
  'midnight-library': X(
    '故事用一個安靜嘅圖書館設定，讓主角試唔同選擇，問自己真正想過點樣嘅生活。',
    '適合夜晚慢慢睇，尤其喺轉變期或者猶豫嘅時候；讀完可能會想寫低自己最珍惜嘅幾件事。',
    '故事用一個安靜的圖書館設定，讓主角嘗試不同選擇，問自己真正想過什麼樣的生活。',
    '適合夜晚慢慢看，尤其在轉變期或猶豫的時候；讀完可能會想寫下自己最珍惜的幾件事。',
    '静かな図書館を舞台に、主人公がいろいろな選択を試しながら、本当にどんなふうに生きたいのか問いかけます。',
    '夜にゆっくり読むのがおすすめです。転機や迷いの時期に読むと、自分が大切にしたいことを書き留めたくなるかもしれません。',
    'A quiet library setting lets the main character try different choices and ask what kind of life actually feels right.',
    'Good for a slow evening, especially during a season of change or doubt. You may want to write down a few things you truly value.',
  ),
  'origin-of-species': X(
    '原著用大量觀察同例子慢慢建立論點，讀嘅時候可以欣賞作者點樣由細節推到大想法。',
    '建議揀有導讀嘅版本分章讀，唔使急住啃完；適合有耐性又想理解經典科學論證嘅讀者。',
    '原著用大量觀察與例子慢慢建立論點，讀的時候可以欣賞作者如何由細節推到大想法。',
    '建議挑有導讀的版本分章讀，不必急著讀完；適合有耐心又想理解經典科學論證的讀者。',
    '豊富な観察と例をもとに少しずつ主張を組み立てるので、細部から大きな考えへ進む力を味わえます。',
    '解説付きの版を章ごとに読むのがおすすめです。急いで読み切らず、古典的な科学の議論をじっくり味わいたい人に。',
    'The original work builds its case slowly from many observations, letting you watch details grow into a large idea.',
    'Try an edition with a guide and take it a chapter at a time. Best for patient readers who want to follow a classic scientific argument.',
  ),
};

export const BOOK_RECOMMENDATION_COUNT = BOOK_RECOMMENDATIONS.length;

/** Original blurb for the requested length in this language. */
export function bookBlurbFor(
  book: BookRecommendation,
  lang: string | undefined,
  length: BookBlurbLength = 'short',
): string {
  const L = asLang(lang);
  const short = book.blurbs[L];
  if (length === 'short') return short;
  const ext = BOOK_EXTENDED_BLURBS[book.id]?.[L];
  if (!ext) return short;
  if (length === 'medium') return `${short} ${ext.medium}`;
  return `${short} ${ext.long}`;
}

const BOOK_ASK =
  /推薦.*(書|書本)|推荐.*(书|書)|介紹本書|介绍本书|推介.*書|おすすめの本|本を紹介|\bbook(?:s)?\b.*\brecommend|\brecommend(?:ation)?s?\b.*\bbook|what should i read|想睇書|想看书|好書推介|好书推荐/i;

export function isBookRecommendationAsk(text: string): boolean {
  return BOOK_ASK.test(text.trim());
}

function asLang(lang: string | undefined): BookLang {
  if (lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en') return lang;
  return 'en';
}

export function pickBookRecommendation(
  lang: string | undefined,
  seed = 0,
): BookRecommendation {
  const i = Math.abs(seed) % BOOK_RECOMMENDATIONS.length;
  return BOOK_RECOMMENDATIONS[i]!;
}

export function formatBookRecommendation(
  book: BookRecommendation,
  lang: string | undefined,
  length: BookBlurbLength = 'short',
): string {
  const L = asLang(lang);
  const blurb = bookBlurbFor(book, L, length);
  if (L === 'yue') {
    return `我推介《${book.title}》（${book.author}，${book.year}）。${blurb} 呢段係我自己寫嘅簡介，唔係書入面嘅原文。`;
  }
  if (L === 'zh') {
    return `我推薦《${book.title}》（${book.author}，${book.year}）。${blurb} 這段是我自己寫的簡介，不是書裡的原文。`;
  }
  if (L === 'ja') {
    return `『${book.title}』（${book.author}、${book.year}年）をおすすめします。${blurb} これは紹介用の短い説明で、本文の引用ではありません。`;
  }
  return `I recommend ${book.title} by ${book.author} (${book.year}). ${blurb} This is my own short blurb, not text copied from the book.`;
}

export function serveBookRecommendationTurn(
  text: string,
  lang: string | undefined,
  seed = 0,
): string | null {
  if (!isBookRecommendationAsk(text)) return null;
  const named = BOOK_RECOMMENDATIONS.find((book) =>
    text.toLowerCase().includes(book.title.toLowerCase().split(':')[0]!.trim()),
  );
  const length = detectLibraryLength(text) ?? 'short';
  return formatBookRecommendation(named ?? pickBookRecommendation(lang, seed), lang, length);
}
