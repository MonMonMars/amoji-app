/**
 * Bible rule 49 — copyrighted commercial music hard guard (J-198).
 *
 * Owner report 2026-12-21: asking 「你身高是多少？」 produced
 * 「我可以播一首Michael Jackson嘅經典歌曲《Billie Jean》俾你聽。」
 * The product only owns original songs and licensed/CC0/royalty-free beds. It
 * must never play, download, search for, or promise a copyrighted commercial
 * song or artist.
 *
 * This module owns ALL commercial-music policy in one place:
 *   · isCommercialSongAsk — intercept a named commercial artist/title ask
 *     locally (prompt refusal, no LLM hang, no commercial playback);
 *   · commercialSongRefusalLine — the short refusal in the selected language
 *     (says copyright + offers an original library ditty);
 *   · isCommercialSongOffer / guardCommercialSongReply — scrub any model
 *     reply that promises/offers a commercial song or artist.
 *
 * The lists are deliberately generous: a named hit that slips through the
 * local lane is still caught before the bubble or TTS can voice it.
 */

import { pickCharacterSong, type SongLang } from './songs';

export type CopyrightLang = 'en' | 'yue' | 'zh' | 'ja';

export function copyrightLang(lang?: string): CopyrightLang {
  if (lang === 'en' || lang === 'zh' || lang === 'ja') return lang;
  return 'yue';
}

const ARTIST_TERMS: readonly string[] = [
  // Western pop / rock / hip-hop
  'michael\\s*jackson', 'jackson\\s*5', '\\bmj\\b', 'taylor\\s*swift', '\\bbeatles?\\b',
  'john\\s*lennon', 'paul\\s*mccartney', 'george\\s*harrison', 'ringo\\s*starr',
  '\\badele\\b', 'beyonc[eé]', 'rihanna', 'lady\\s*gaga', 'ed\\s*sheeran', 'bruno\\s*mars',
  'justin\\s*bieber', 'ariana\\s*grande', 'billie\\s*eilish', 'coldplay', 'mariah\\s*carey',
  'whitney\\s*houston', 'celine\\s*dion', '\\bmadonna\\b', 'elvis\\s*presley', 'elton\\s*john',
  'david\\s*bowie', 'freddie\\s*mercury', '\\bu2\\b', 'linkin\\s*park', '\\bnirvana\\b',
  '\\bmetallica\\b', '\\bradiohead\\b', '\\boasis\\b', '\\bblur\\b', 'backstreet\\s*boys',
  '\\bnsync\\b', '\\bwestlife\\b', 'spice\\s*girls', 'one\\s*direction', 'harry\\s*styles',
  'justin\\s*timberlake', 'britney\\s*spears', 'christina\\s*aguilera', 'selena\\s*gomez',
  'demi\\s*lovato', 'miley\\s*cyrus', 'dua\\s*lipa', 'olivia\\s*rodrigo', 'sabrina\\s*carpenter',
  'charli\\s*xcx', '\\bsza\\b', 'the\\s*weeknd', '\\bweeknd\\b', 'post\\s*malone',
  'kendrick\\s*lamar', '\\bdrake\\b', 'kanye(?:\\s*west)?', 'jay[-\\s]?z', 'travis\\s*scott',
  'bad\\s*bunny', '\\bshakira\\b', 'enrique\\s*iglesias', 'ricky\\s*martin', 'jennifer\\s*lopez',
  '\\bjlo\\b', 'maroon\\s*5', 'imagine\\s*dragons', 'one\\s*republic', 'onerepublic',
  'sam\\s*smith', 'lewis\\s*capaldi', 'shawn\\s*mendes', 'charlie\\s*puth', 'john\\s*legend',
  '\\busher\\b', 'chris\\s*brown', 'ne[-\\s]?yo', 'jason\\s*derulo', 'michael\\s*bubl[eé]',
  'frank\\s*sinatra', 'nat\\s*king\\s*cole', 'bing\\s*crosby', 'louis\\s*armstrong',
  'ella\\s*fitzgerald', 'billie\\s*holiday', 'ray\\s*charles', 'stevie\\s*wonder',
  'diana\\s*ross', 'aretha\\s*franklin', 'tina\\s*turner', '\\bcher\\b', 'barbra\\s*streisand',
  'julio\\s*iglesias', '\\bwizkid\\b', 'burna\\s*boy', '\\bdavido\\b', 'doja\\s*cat',
  'megan\\s*thee\\s*stallion', 'nicki\\s*minaj', 'cardi\\s*b', '\\blizzo\\b', 'lana\\s*del\\s*rey',
  '\\bmitski\\b', 'phoebe\\s*bridgers', '\\bhalsey\\b', '\\bkesha\\b', '\\beminem\\b',
  '\\bsnoop\\s*dogg\\b', '\\b2pac\\b', '\\btupac\\b', 'notorious\\s*b\\.?i\\.?g', '\\b50\\s*cent\\b',
  '\\bqueen\\s+(?:band|rock|songs?|music)\\b',
  // Hong Kong / Taiwan / Mainland
  '米高積遜', '米高积逊', '米高積臣', '米高积臣', '迈克尔杰克逊', '迈克尔·杰克逊', '邁克爾傑克遜',
  '麥可傑克森', '麦可杰克森', '傑克森', '杰克森', '杰克逊', '傑克遜', '積遜', '积逊',
  '周杰倫', '周杰伦', '周董', '陳奕迅', '陈奕迅', '\\bEason\\b', '張學友', '张学友', '鄧麗君',
  '邓丽君', '王菲', '劉德華', '刘德华', '林俊傑', '林俊杰', '蔡依林', '五月天', '張惠妹',
  '张惠妹', '孫燕姿', '孙燕姿', '梁靜茹', '梁静茹', '容祖兒', '容祖儿', '楊千嬅', '杨千嬅',
  '鄭秀文', '郑秀文', '陳慧琳', '陈慧琳', '謝霆鋒', '谢霆锋', '古巨基', '李克勤', '譚詠麟',
  '谭咏麟', '張國榮', '张国荣', '梅艷芳', '梅艳芳', '\\bBeyond\\b', '王力宏', '陶喆', '蕭敬騰',
  '萧敬腾', '林宥嘉', '鄧紫棋', '邓紫棋', 'G\\.E\\.M\\.?', '周興哲', '周兴哲', '姜濤', '姜涛',
  '\\bMIRROR\\b', '盧瀚霆', '卢瀚霆', '陳卓賢', '陈卓贤', '柳應廷', '柳应廷', '呂爵安', '吕爵安',
  '謝安琪', '谢安琪', '陳柏宇', '陈柏宇', '周柏豪', '麥浚龍', '麦浚龙', '衛蘭', '卫兰', '張敬軒',
  '张敬轩', '林峯', '林峰', '吳業坤', '吴业坤', '許廷鏗', '许廷铿', '泳兒', '泳儿', '關心妍',
  '关心妍', '梁詠琪', '梁咏琪', '鄭伊健', '郑伊健', '陳小春', '楊丞琳', '杨丞琳', '王心凌',
  '羅志祥', '罗志祥', 'S\\.H\\.E\\.?', '飛輪海', '飞轮海', '徐佳瑩', '徐佳莹', '田馥甄',
  '\\bHebe\\b', '陳綺貞', '陈绮贞', '蔡健雅', '戴佩妮', '張韶涵', '张韶涵', '范瑋琪', '范玮琪',
  '郭靜', '郭静', '韋禮安', '韦礼安', '盧廣仲', '卢广仲', '吳青峰', '吴青峰', '蘇打綠', '苏打绿',
  '魚丁糸', '鱼丁糸', '張懸', '张悬', '安溥', '魏如萱', '陳珊妮', '陈珊妮', '楊乃文', '杨乃文',
  '莫文蔚', '許茹芸', '许茹芸', '辛曉琪', '辛晓琪', '萬芳', '万芳', '趙傳', '赵传', '李宗盛',
  '羅大佑', '罗大佑', '伍佰', '張雨生', '张雨生', '張信哲', '张信哲', '庾澄慶', '庾澄庆', '齊秦',
  '齐秦', '齊豫', '齐豫', '蔡琴', '費玉清', '费玉清', '鳳飛飛', '凤飞飞', '江蕙',
  // Japan
  '宇多田ヒカル', '宇多田光', '米津玄師', '米津玄师', '\\bYOASOBI\\b', 'ヨアソビ', '\\bAdo\\b',
  'あいみょん', '\\bAimyon\\b', 'official\\s*髭男dism', '髭男', 'king\\s*gnu', '藤井風', '藤井风',
  '乃木坂46', 'nogizaka46', '\\barashi\\b', '\\b嵐\\b', 'akb48', '欅坂46', '櫻坂46', '日向坂46',
  '倖田來未', '濱崎步', '滨崎步', '安室奈美惠', 'one\\s*ok\\s*rock', '\\bRADWIMPS\\b', '中島美嘉',
  '中岛美嘉', '椎名林檎', 'bump\\s*of\\s*chicken', 'mrs\\.?\\s*green\\s*apple', 'back\\s*number',
  'スピッツ', 'サザンオールスターズ', 'mr\\.?\\s*children', 'dreams\\s*come\\s*true', '\\bGLAY\\b',
  "l'arc[-\\s]?en[-\\s]?ciel", 'x\\s*japan', 'babymetal', 'yorushika', 'ヨルシカ', 'ずっと真夜中でいいのに',
  'vaundy', 'sakanaction', 'サカナクション', '星野源', 'hoshino\\s*gen', '\\btuki\\b', 'なとり',
  '\\bimase\\b', 'saucy\\s*dog',
  // Korea
  '\\bBTS\\b', 'blackpink', 'newjeans', 'aespa', 'lesserafim', 'le\\s*sserafim', '\\bIVE\\b',
  'stray\\s*kids', '\\bEXO\\b', 'bigbang', "girls'?\\s*generation", '\\bSNSD\\b', '\\bIU\\b',
  '\\bPSY\\b', 'enhypen', '\\bNCT\\b', 'red\\s*velvet', 'g[-\\s]*idle', 'mamamoo', 'itzy', 'nmixx',
  'babymonster', 'ikon\\b', '2ne1', 'shinee', 'super\\s*junior', 'tvxq', '\\bBoA\\b', 'wonder\\s*girls',
  'girls\\s*day', 'apink', 'kara\\b', 'sistar', 'highlight\\b', 'btob', 'pentagon', 'got7',
  'monsta\\s*x', 'ateez', 'zerobaseone', 'riize', 'boynextdoor', 'illit', 'kiss\\s*of\\s*life',
  'katseye',
];

const TITLE_TERMS: readonly string[] = [
  // Michael Jackson / Jackson 5
  'billie\\s*jean', 'beat\\s*it', '\\bthriller\\b', 'smooth\\s*criminal', 'man\\s+in\\s+the\\s+mirror',
  'heal\\s+the\\s+world', 'black\\s+or\\s+white', 'remember\\s+the\\s+time',
  "don'?t\\s+stop\\s+'?til\\s+you\\s+get\\s+enough", 'rock\\s+with\\s+you',
  'wanna\\s+be\\s+startin', 'the\\s+way\\s+you\\s+make\\s+me\\s+feel',
  "i\\s+just\\s+can'?t\\s+stop\\s+loving\\s+you", 'you\\s+are\\s+not\\s+alone', 'earth\\s+song',
  "they\\s+don'?t\\s+care\\s+about\\s+us", 'liberian\\s+girl', 'dirty\\s+diana',
  // Taylor Swift
  'love\\s+story', 'you\\s+belong\\s+with\\s+me', 'shake\\s+it\\s+off', 'blank\\s+space',
  'bad\\s+blood', 'look\\s+what\\s+you\\s+made\\s+me\\s+do', 'anti[-\\s]?hero', 'cruel\\s+summer',
  '\\bcardigan\\b', 'wildest\\s+dreams', 'all\\s+too\\s+well', 'we\\s+are\\s+never\\s+ever\\s+getting\\s+back\\s+together',
  'i\\s+knew\\s+you\\s+were\\s+trouble', 'lavender\\s+haze', 'fortnight',
  // Adele / Ed Sheeran / Bruno Mars
  'rolling\\s+in\\s+the\\s+deep', 'someone\\s+like\\s+you', 'set\\s+fire\\s+to\\s+the\\s+rain', '\\bskyfall\\b',
  'easy\\s+on\\s+me', 'send\\s+my\\s+love', 'when\\s+we\\s+were\\s+young', 'water\\s+under\\s+the\\s+bridge',
  'shape\\s+of\\s+you', 'thinking\\s+out\\s+loud', '\\bshivers\\b', 'bad\\s+habits', 'castle\\s+on\\s+the\\s+hill',
  'galway\\s+girl', 'the\\s+a\\s+team', 'beautiful\\s+people', 'uptown\\s+funk', 'just\\s+the\\s+way\\s+you\\s+are',
  '\\bgrenade\\b', 'locked\\s+out\\s+of\\s+heaven', "that'?s\\s+what\\s+i\\s+like", '24k\\s+magic',
  'die\\s+with\\s+a\\s+smile', 'talking\\s+to\\s+the\\s+moon', 'count\\s+on\\s+me', 'when\\s+i\\s+was\\s+your\\s+man',
  'marry\\s+you', 'the\\s+lazy\\s+song',
  // Beatles / Queen / classic rock
  'hey\\s+jude', 'let\\s+it\\s+be', 'come\\s+together', 'here\\s+comes\\s+the\\s+sun', 'yellow\\s+submarine',
  'all\\s+you\\s+need\\s+is\\s+love', 'twist\\s+and\\s+shout', 'she\\s+loves\\s+you', 'a\\s+hard\\s+day',
  'eleanor\\s+rigby', 'strawberry\\s+fields', 'penny\\s+lane', 'blackbird', 'across\\s+the\\s+universe',
  'bohemian\\s+rhapsody', 'we\\s+will\\s+rock\\s+you', 'we\\s+are\\s+the\\s+champions',
  "don'?t\\s+stop\\s+me\\s+now", 'another\\s+one\\s+bites\\s+the\\s+dust', 'under\\s+pressure', 'radio\\s+ga\\s+ga',
  'somebody\\s+to\\s+love', 'crazy\\s+little\\s+thing\\s+called\\s+love', 'love\\s+of\\s+my\\s+life',
  'i\\s+want\\s+to\\s+break\\s+free', 'killer\\s+queen', 'bicycle\\s+race',
  'uptown\\s+girl', 'piano\\s+man', 'sweet\\s+caroline', 'country\\s+roads', 'killing\\s+me\\s+softly',
  'hotel\\s+california', "sweet\\s+child\\s+o'?\\s*mine", 'november\\s+rain', 'welcome\\s+to\\s+the\\s+jungle',
  'paradise\\s+city', "livin'?\\s+on\\s+a\\s+prayer", 'you\\s+give\\s+love\\s+a\\s+bad\\s+name',
  'smells\\s+like\\s+teen\\s+spirit', 'come\\s+as\\s+you\\s+are',
  'wake\\s+me\\s+up\\s+when\\s+september\\s+ends', 'boulevard\\s+of\\s+broken\\s+dreams', 'american\\s+idiot',
  'basket\\s+case', 'mr\\.?\\s*brightside', 'somebody\\s+told\\s+me', 'use\\s+somebody', 'sex\\s+on\\s+fire',
  'wonderwall', 'champagne\\s+supernova', "don'?t\\s+look\\s+back\\s+in\\s+anger", 'karma\\s+police',
  // Coldplay / Imagine Dragons / Linkin Park / Maroon 5 / others
  'fix\\s+you', 'viva\\s+la\\s+vida', 'the\\s+scientist', 'a\\s+sky\\s+full\\s+of\\s+stars',
  'hymn\\s+for\\s+the\\s+weekend', 'adventure\\s+of\\s+a\\s+lifetime', 'something\\s+just\\s+like\\s+this',
  'radioactive', 'whatever\\s+it\\s+takes', 'bad\\s+liar',
  'in\\s+the\\s+end', 'crawling', 'papercut', 'breaking\\s+the\\s+habit', 'new\\s+divide',
  'what\\s+i.?ve\\s+done', 'bleed\\s+it\\s+out', 'given\\s+up', 'castle\\s+of\\s+glass',
  'payphone', 'moves\\s+like\\s+jagger', 'she\\s+will\\s+be\\s+loved', 'this\\s+love',
  'girls\\s+like\\s+you', 'one\\s+more\\s+night',
  'lose\\s+yourself', 'without\\s+me', 'slim\\s+shady', 'mockingbird', 'not\\s+afraid',
  'love\\s+the\\s+way\\s+you\\s+lie', 'rap\\s+god',
  // Rihanna / Beyoncé / Gaga / 2010s–2020s hits
  'we\\s+found\\s+love', 'disturbia', 'only\\s+girl',
  'love\\s+on\\s+the\\s+brain', 'rude\\s+boy', "don'?t\\s+stop\\s+the\\s+music", 'take\\s+a\\s+bow',
  'california\\s+king\\s+bed', 'wild\\s+thoughts', 'single\\s+ladies', 'crazy\\s+in\\s+love',
  'if\\s+i\\s+were\\s+a\\s+boy', 'run\\s+the\\s+world', 'love\\s+on\\s+top', 'drunk\\s+in\\s+love',
  '\\bformation\\b', 'break\\s+my\\s+soul', 'texas\\s+hold\\s+em', '\\bcuff\\s+it\\b', 'pretty\\s+hurts',
  'poker\\s+face', 'just\\s+dance', 'bad\\s+romance', 'alejandro', 'born\\s+this\\s+way',
  'the\\s+edge\\s+of\\s+glory', 'million\\s+reasons',
  "always\\s+remember\\s+us\\s+this\\s+way", "i'?ll\\s+never\\s+love\\s+again", 'rain\\s+on\\s+me',
  'stupid\\s+love', 'hold\\s+my\\s+hand', 'blood\\s+mary',
  'somebody\\s+that\\s+i\\s+used\\s+to\\s+know', 'call\\s+me\\s+maybe', 'see\\s+you\\s+again',
  "we\\s+don'?t\\s+talk\\s+anymore", 'cheap\\s+thrills', 'rather\\s+be',
  'rockabye', 'new\\s+rules', 'let\\s+me\\s+love\\s+you', 'one\\s+dance', 'hotline\\s+bling',
  "god'?s\\s+plan", 'in\\s+my\\s+feelings', 'nice\\s+for\\s+what', 'toosie\\s+slide',
  // K-pop hits
  'gangnam\\s+style', '江南style', 'permission\\s+to\\s+dance',
  'boy\\s+with\\s+luv', 'fake\\s+love', 'mic\\s+drop', 'black\\s+swan',
  'how\\s+you\\s+like\\s+that', 'ddu-du\\s+ddu-du', 'kill\\s+this\\s+love', 'pink\\s+venom',
  'lovesick\\s+girls', 'boombayah', 'shut\\s+down', "as\\s+if\\s+it'?s\\s+your\\s+last",
  'forever\\s+young', 'hype\\s+boy', 'new\\s+jeans',
  'queencard', '\\btomboy\\b', '\\bnxde\\b', 'love\\s+dive',
  'after\\s+like', '\\bbaddie\\b', '\\bheya\\b',
  'unforgiven', 'antifragile', 'fearless', 'armageddon', 'whiplash',
  // Chinese-language hits (major, distinctive)
  '七里香', '青花瓷', '告白氣球', '告白气球', '稻香', '簡單愛', '简单爱', '雙截棍', '双截棍',
  '龍捲風', '龙卷风', '一路向北', '擱淺', '搁浅', '髮如雪', '发如雪', '東風破', '东风破',
  '以父之名', '聽媽媽的話', '听妈妈的话', '千里之外', '菊花台', '說好的幸福呢',
  '说好的幸福呢', '給我一首歌的時間', '给我一首歌的时间', '說好不哭', '说好不哭', '等你下課',
  '等你下课', '最長的電影', '最长的电影', '不能說的秘密', '不能说的秘密', '珊瑚海', '開不了口',
  '开不了口', '回到過去', '回到过去', '半島鐵盒', '半岛铁盒', '可愛女人', '可爱女人', '星晴',
  '黑色毛衣', '白色風車', '白色风车', '迷迭香', '牛仔很忙', '陽光宅男', '阳光宅男',
  '蒲公英的約定', '蒲公英的约定', '我不配', '時光機', '时光机', '煙花易冷', '烟花易冷', '好久不見',
  '好久不见', '超人不會飛', '超人不会飞', '驚嘆號', '惊叹号', '明明就', '紅塵客棧', '红尘客栈',
  '大笨鐘', '大笨钟', '哪裡都是你', '哪里都是你', '算什麼男人', '算什么男人', '聽爸爸的話',
  '听爸爸的话', '手寫的從前', '手写的从前', '陽明山', '阳明山', '浪漫手機', '浪漫手机', '麥芽糖',
  '麦芽糖', '夜的第七章', '本草綱目', '本草纲目', '黃金甲', '黄金甲', '蘭亭序', '兰亭序',
  '喬克叔叔', '乔克叔叔', '龍戰騎士', '龙战骑士', '鞋子特大號', '鞋子特大号', '愛在西元前',
  '爱在西元前', '上海一九四三', '威廉古堡', '爺爺泡的茶', '爷爷泡的茶', '最後的戰役', '最后的战役',
  '妳聽得到', '妳听得到', '她的睫毛', '愛情懸崖', '爱情悬崖', '三年二班', '火車叨位去', '火车叨位去',
  '半獸人', '半兽人', '浮誇', '浮夸', 'K歌之王', '富士山下', '愛情轉移', '爱情转移', '明年今日',
  '夕陽無限好', '夕阳无限好', '陀飛輪', '陀飞轮', '幸福摩天輪', '幸福摩天轮', '與我常在', '与我常在',
  '歲月如歌', '岁月如歌', '任我行', '海闊天空', '海阔天空', '光輝歲月', '光辉岁月', '真的愛你',
  '真的爱你', '不再猶豫', '不再犹豫', '吻別', '吻别', '一千個傷心的理由', '一千个伤心的理由',
  '每天愛你多一些', '每天爱你多一些', '月亮代表我的心', '甜蜜蜜', '我只在乎你', '但願人長久',
  '但愿人长久', '小城故事', '我的驕傲', '我的骄傲', '揮著翅膀的女孩', '挥着翅膀的女孩', '16號愛人',
  '16号爱人', '少女的祈禱', '少女的祈祷', '小城大事', '可惜我是水瓶座', '再見二丁目', '再见二丁目',
  '終身美麗', '终身美丽', '捨不得你', '舍不得你', '眉飛色舞', '眉飞色舞', '囍帖街', '喜帖街',
  '鐘無艷', '钟无艳', '你瞞我瞞', '你瞒我瞒', '一事無成', '一事无成', '耿耿於懷', '耿耿于怀',
  '愛與誠', '爱与诚', '愛得太遲', '爱得太迟', '月半小夜曲', '花花宇宙', '對你太在乎', '对你太在乎',
  '可惜不是你', '會呼吸的痛', '会呼吸的痛', '天黑黑', '開始懂了', '开始懂了', '聽海', '听海',
  '三天三夜', '一千年以後', '一千年以后', '修煉愛情', '修炼爱情', '不為誰而作的歌', '不为谁而作的歌',
  '可惜沒如果', '可惜没如果', '日不落', '舞孃', '舞娘', '愛情三十六計', '爱情三十六计', '說愛你',
  '说爱你', '玫瑰少年', '突然好想你', '傷心的人別聽慢歌', '伤心的人别听慢歌', '派對動物', '派对动物',
  '光年之外', '來自天堂的魔鬼', '来自天堂的魔鬼', '蒙着嘴說愛你', '蒙着嘴说爱你', '作品的說話',
  '作品的说话', '醜八怪', '丑八怪', '認真的雪', '认真的雪', '小幸運', '小幸运', '那些年',
  '青春修練手冊', '青春修炼手册', '戀愛ING', '恋爱ING',
  // Japanese hits
  '夜に駆ける', '残酷な天使のテーゼ', '千本桜', '前前前世', 'なんでもないや', '打上花火',
  'マリーゴールド', '怪獣の花唄', '廻廻奇譚', '紅蓮華', '红莲华', '残響散歌', '残响散歌',
  '美しい鰭', '花に亡霊', '海の幽霊', 'うっせぇわ', 'レット・イット・ゴー',
  // Film / Disney / musical commercial hits
  'let\\s+it\\s+go', 'a\\s+whole\\s+new\\s+world', 'can\\s+you\\s+feel\\s+the\\s+love\\s+tonight',
  'my\\s+heart\\s+will\\s+go\\s+on', 'how\\s+far\\s+i.?ll\\s+go', 'into\\s+the\\s+unknown',
  "we\\s+don'?t\\s+talk\\s+about\\s+bruno", 'surface\\s+pressure', 'hakuna\\s+matata',
  'circle\\s+of\\s+life', 'under\\s+the\\s+sea', 'part\\s+of\\s+your\\s+world', 'beauty\\s+and\\s+the\\s+beast',
];

const COMMERCIAL_ARTIST = new RegExp(ARTIST_TERMS.join('|'), 'i');
const COMMERCIAL_TITLE = new RegExp(TITLE_TERMS.join('|'), 'i');

const PLAY_SONG = /播|放|聽|听|play|put on|sing|唱|かけ|聴|流して|再生|來首|来首|點播|点播/i;
const SONG_NOUN = /歌|song|track|曲|music|音樂|音乐|album|專輯|专辑/i;

// Descriptor words are never an artist name: "sing a sad song" / "play a
// happy birthday song" / "play a song about gravity" are original asks.
const DESCRIPTOR_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'for', 'about', 'with', 'without', 'from', 'by', 'of',
  'in', 'on', 'at', 'to', 'into', 'during', 'after', 'before', 'when', 'where', 'why', 'who',
  'my', 'your', 'our', 'his', 'her', 'their', 'our', 'me', 'us', 'him', 'them', 'it',
  'some', 'any', 'this', 'that', 'these', 'those', 'please', 'can', 'could', 'would', 'you',
  'happy', 'sad', 'love', 'loved', 'loving', 'breakup', 'birthday', 'christmas', 'holiday',
  'short', 'long', 'slow', 'fast', 'quick', 'new', 'old', 'good', 'great', 'best', 'little',
  'big', 'small', 'calm', 'soft', 'loud', 'quiet', 'funny', 'sweet', 'cute', 'cool', 'nice',
  'song', 'songs', 'track', 'tracks', 'music', 'tune', 'tunes', 'sing', 'singing', 'play',
  'cover', 'original', 'english', 'chinese', 'cantonese', 'mandarin', 'japanese', 'korean',
]);
const DESCRIPTOR_CJK =
  /關於|关于|講|讲|描述|唱|播|放|首|歌|曲|音樂|音乐|悲傷|悲伤|傷心|伤心|開心|开心|生日|聖誕|圣诞|慢|快|短|長|长|新|舊|旧|好聽|好听|抒情|搖滾|摇滚|民謠|民谣|情歌|兒歌|儿歌|英文|中文|粵語|粤语|國語|国语|日文|韓文|韩文|原創|原创|翻唱/;

function looksLikeArtistName(name: string): boolean {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 4) return false;
  if (DESCRIPTOR_CJK.test(name)) return false;
  // An unknown provider name must look like a proper name ("Random Band"),
  // not a lowercase descriptor ("a nursery rhyme song", "a bedtime song").
  if (!words.some((w) => /^[A-Z]/.test(w))) return false;
  return words.every((w) => /^[A-Za-z][A-Za-z'’.-]{0,}$/.test(w) && !DESCRIPTOR_WORDS.has(w.toLowerCase()));
}

/**
 * Legacy unknown-name fallback: "play Random Band's song", "play a song by
 * Random Band", "播 Random Band 嘅歌". Known artists/titles are matched above;
 * this catches a named provider artist not yet in the list without refusing
 * ordinary asks like "sing a happy birthday song" or "a song about gravity".
 */
function asksUnknownNamedArtist(t: string): boolean {
  const latinPlay = /\b(?:play|sing|perform|put\s+on|stream|listen\s+to)\b/i.test(t);
  const cjkPlay = /(?:播|放|唱|來首|来首|點播|点播)/.test(t);
  if (!latinPlay && !cjkPlay) return false;
  if (!SONG_NOUN.test(t)) return false;
  const byMatch =
    /\bby\s+([A-Za-z][\w'’.-]*(?:\s+[A-Za-z][\w'’.-]*){0,3})/i.exec(t)
    ?? /(?:播|放|唱)\s*(?:首|一首|隻|只|支|啲|d)?\s*([A-Za-z][\w'’.-]*(?:\s+[A-Za-z][\w'’.-]*){0,3})\s*(?:嘅|的|既)?\s*(?:歌|歌曲|曲|music|song)/i.exec(t);
  if (byMatch && looksLikeArtistName(byMatch[1])) return true;
  const beforeSong =
    /\b(?:play|sing|perform|put\s+on|stream|listen\s+to)\s+(?:a\s+|an\s+|some\s+|the\s+)?([A-Za-z][\w'’.-]*(?:\s+[A-Za-z][\w'’.-]*){1,3})\s+(?:song|track|tune|music)\b/i.exec(t)
    ?? /(?:播|放|唱)\s*(?:首|一首|隻|只|支|啲)?\s*([A-Za-z][\w'’.-]*(?:\s+[A-Za-z][\w'’.-]*){1,3})\s*(?:嘅|的|既)?\s*(?:歌|歌曲|曲)/i.exec(t);
  return Boolean(beforeSong && looksLikeArtistName(beforeSong[1]));
}

const GENERIC_COMMERCIAL_ASK: readonly RegExp[] = [
  // "play songs by the singer you like" / "播你最鍾意嘅歌手嘅歌".
  /(?:播|放|唱|play|sing|perform)[^。！？.!?\n]{0,28}(?:你(?:最)?(?:喜歡|鍾意|喜欢)|你喜歡的|你喜欢的|任何|所有|乜都|咩都|每一|其他)(?:歌手|明星|藝人|歌曲|歌|song|artist|singer|track)/i,
  /\b(?:play|sing|perform)\s+(?:a\s+|some\s+|the\s+|your\s+)?(?:songs?|music)\s+by\s+(?:a\s+|the\s+|your\s+)?(?:favou?rite\s+|favorite\s+)?(?:singer|artist)\b/i,
  // "play a classic hit / commercial song / chart song".
  /(?:播|放|唱|play|sing|perform)[^。！？.!?\n]{0,24}(?:經典歌曲|經典金曲|金曲|商業歌曲|商業歌|版權歌曲|版权歌曲|copyrighted|commercial\s+(?:song|music|track)|原唱|流行金曲|熱門金曲|冠军歌|冠軍歌|排行榜|billboard)/i,
];

/** True when the user is asking for a named commercial artist or track. */
export function isCommercialSongAsk(text: string): boolean {
  const t = (text ?? '').trim();
  if (!t) return false;
  if (GENERIC_COMMERCIAL_ASK.some((re) => re.test(t))) return true;
  const namedCommercial = COMMERCIAL_ARTIST.test(t) || COMMERCIAL_TITLE.test(t);
  const asksSong = PLAY_SONG.test(t) || SONG_NOUN.test(t);
  if (namedCommercial && asksSong) return true;
  return asksUnknownNamedArtist(t);
}

const PLAY_OFFER =
  /播|放|聽|听|唱|play|put\s+on|sing|perform|listen|stream|start|再生|かけ|流し|俾你聽|给你听|給你聽|聴かせ|聴か|流して/i;

const COMMERCIAL_GENERIC_OFFER: readonly RegExp[] = [
  // "play songs by the singer/star you like" — the J-189 owner-reported shape.
  /(?:播|放|唱|play|sing|perform)[^。！？.!?\n]{0,28}(?:你(?:最)?(?:喜歡|鍾意|鍾意嘅|喜欢|喜歡嘅|喜欢嘅)|你喜歡的|你喜欢的|任何|所有|乜都|咩都|每一|其他)(?:歌手|明星|藝人|歌曲|歌|song|artist|singer|track)/i,
  // "play a classic song / golden oldie / commercial track" — commercial wording.
  /(?:播|放|唱|play|sing|perform)[^。！？.!?\n]{0,24}(?:經典歌曲|經典金曲|金曲|商業歌曲|商業歌|版權歌曲|版权歌曲|copyrighted|commercial\s+(?:song|music|track)|原唱|流行金曲|熱門金曲|冠军歌|冠軍歌|排行榜|billboard)/i,
  // "play a singer's song" with an unnamed commercial artist.
  /(?:播|放)[^。！？.!?\n]{0,14}(?:歌手|明星|藝人)[^。！？.!?\n]{0,8}(?:嘅|的|既)?\s*(?:歌|歌曲|曲)/i,
  // "play a song by <Name>" — a provider-artist name in a model offer.
  /\b(?:play|sing|perform|put\s+on)\b[^.!?\n]{0,32}\b(?:song|track|music)\s+by\s+[A-Z][\w.'-]+/i,
  // "offer to play 《Title》 / 「Title」 / "Title"" — a named track outside
  // the app's untitled originals. The compliant refusal names only library
  // originals and never wraps a track title in these marks.
  /(?:播|放|唱|play|sing|perform)[^。！？.!?\n]{0,24}(?:《[^》]{1,30}》|「[^」]{1,30}」|“[^”]{1,30}”|"[^"]{1,30}")/i,
];

/** True when a companion reply promises/offers a commercial artist or song. */
export function isCommercialSongOffer(text: string): boolean {
  const t = (text ?? '').trim();
  if (!t) return false;
  if (!PLAY_OFFER.test(t)) return false;
  if (COMMERCIAL_ARTIST.test(t) || COMMERCIAL_TITLE.test(t)) return true;
  return COMMERCIAL_GENERIC_OFFER.some((re) => re.test(t));
}

/** The short Rule-49 refusal in the selected language, with a library original. */
export function commercialSongRefusalLine(
  characterId?: string | null,
  lang: string | undefined = 'yue',
): string {
  const L = copyrightLang(lang);
  const ditty = pickCharacterSong(characterId ?? 'a01-shino', L as SongLang, 0).join(' ');
  if (L === 'yue') {
    return `商業歌曲有版權，我播唔到。我可以播資料庫入面嘅原創歌，例如：${ditty}`;
  }
  if (L === 'zh') {
    return `商業歌曲有版權，我不能播。我可以播資料庫裡的原創歌，例如：${ditty}`;
  }
  if (L === 'ja') {
    return `商業曲には著作権があるので再生できません。アプリにあるオリジナル曲なら流せます。たとえば：${ditty}`;
  }
  return `Commercial songs are copyrighted, so I cannot play that. I can play an original song already in the app, for example: ${ditty}`;
}

/**
 * Hard output guard: any model reply that offers a commercial song/artist is
 * replaced with the compliant refusal. Idempotent on the refusal itself.
 */
export function guardCommercialSongReply(
  text: string,
  opts?: { lang?: string | null; characterId?: string | null },
): string {
  const raw = (text ?? '').trim();
  if (!raw) return raw;
  if (!isCommercialSongOffer(raw)) return raw;
  return commercialSongRefusalLine(opts?.characterId, opts?.lang ?? 'yue');
}
