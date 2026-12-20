// Book-recommendation library (J-183).
// Titles of well-known bestsellers plus short ORIGINAL blurbs.
// Never quote or reconstruct copyrighted book text.

import { toTraditional } from './cjk-script';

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
      '科學家回憶發現 DNA 結構嘅過程。適合鍾意實驗室故事同研究日常。',
      '科学家回忆发现 DNA 结构的过程。适合喜欢实验室故事和研究日常。',
      'DNAの構造が見つかるまでの研究の日々を振り返る回想です。',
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

export const BOOK_RECOMMENDATION_COUNT = BOOK_RECOMMENDATIONS.length;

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
): string {
  const L = asLang(lang);
  const blurb = book.blurbs[L];
  if (L === 'yue') {
    return `我推介《${book.title}》（${book.author}，${book.year}）。${blurb} 呢段係我自己寫嘅簡介，唔係書入面嘅原文。`;
  }
  if (L === 'zh') {
    return `我推荐《${book.title}》（${book.author}，${book.year}）。${blurb} 这段是我自己写的简介，不是书里的原文。`;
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
  return formatBookRecommendation(named ?? pickBookRecommendation(lang, seed), lang);
}
