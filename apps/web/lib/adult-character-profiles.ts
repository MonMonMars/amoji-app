// Adult companion profiles (J-183).
// Overlay only — never rewrite characters-want.ts for lore.
//
// Every current character is an adult, age 21 or older.
// Height and weight are fictional, loosely based on 3D model scale, for fun.
// Sexual body-part sizes are never stored and never answered.

import { displayNameFor } from './cast-japanese-names';
import { isHiddenCast, rosterGender, selectionCast } from './cast-adjust';
import { CHARACTERS_WANT } from './characters-want';
import { toTraditional } from './cjk-script';
import { ROBOT_FACE_CHARACTER, ROBOT_FACE_ID } from './robot-character';
import { SOFT_FACE_CHARACTER, SOFT_FACE_ID } from './soft-character';
import { PROFILE_REFUSAL, profileRefusalLine } from './profile-refusal';

type Lang = 'en' | 'yue' | 'zh' | 'ja';

const ALL_CHARACTERS = [...CHARACTERS_WANT, ROBOT_FACE_CHARACTER, SOFT_FACE_CHARACTER];

export const ADULT_AGE_FLOOR = 21;

export type AdultBodyKind = 'vrm' | 'face' | 'robot';

export type AdultCharacterProfile = {
  id: string;
  name: string;
  adult: true;
  age: number;
  birthday: string;
  birthplace: Record<Lang, string>;
  personality: Record<Lang, string>;
  likes: Record<Lang, readonly string[]>;
  heightCm: number;
  weightKg: number;
  sizeLabel: 'fictional';
  willShare: Record<Lang, string>;
  secret: Record<Lang, string>;
  keepsPrivate: Record<Lang, string>;
  sharesSecret: boolean;
  bodyKind: AdultBodyKind;
};

export type AdultProfileTurn = {
  line: string;
  hints: Record<string, number>;
  kind: 'age' | 'birthday' | 'birthplace' | 'likes' | 'size' | 'body-part' | 'secret' | 'book' | 'profile';
};

// J-236 owner rule: every character is from Japan and city-born. All
// birthplaces are Japanese cities; the dossier in lib/character-settings.ts
// reads this table so card answers and LLM story settings never disagree.
const BIRTHPLACES: ReadonlyArray<Record<Lang, string>> = [
  { yue: '東京', zh: '东京', ja: '東京', en: 'Tokyo' },
  { yue: '大阪', zh: '大阪', ja: '大阪', en: 'Osaka' },
  { yue: '京都', zh: '京都', ja: '京都', en: 'Kyoto' },
  { yue: '橫濱', zh: '横滨', ja: '横浜', en: 'Yokohama' },
  { yue: '名古屋', zh: '名古屋', ja: '名古屋', en: 'Nagoya' },
  { yue: '福岡', zh: '福冈', ja: '福岡', en: 'Fukuoka' },
  { yue: '札幌', zh: '札幌', ja: '札幌', en: 'Sapporo' },
  { yue: '神戶', zh: '神户', ja: '神戸', en: 'Kobe' },
  { yue: '仙台', zh: '仙台', ja: '仙台', en: 'Sendai' },
  { yue: '廣島', zh: '广岛', ja: '広島', en: 'Hiroshima' },
  { yue: '那霸', zh: '那霸', ja: '那覇', en: 'Naha' },
  { yue: '金澤', zh: '金泽', ja: '金沢', en: 'Kanazawa' },
  { yue: '長崎', zh: '长崎', ja: '長崎', en: 'Nagasaki' },
  { yue: '新潟', zh: '新潟', ja: '新潟', en: 'Niigata' },
  { yue: '靜岡', zh: '静冈', ja: '静岡', en: 'Shizuoka' },
  { yue: '熊本', zh: '熊本', ja: '熊本', en: 'Kumamoto' },
  { yue: '岡山', zh: '冈山', ja: '岡山', en: 'Okayama' },
  { yue: '松山', zh: '松山', ja: '松山', en: 'Matsuyama' },
  { yue: '高松', zh: '高松', ja: '高松', en: 'Takamatsu' },
  { yue: '川崎', zh: '川崎', ja: '川崎', en: 'Kawasaki' },
  { yue: '埼玉', zh: '埼玉', ja: '埼玉', en: 'Saitama' },
  { yue: '千葉', zh: '千叶', ja: '千葉', en: 'Chiba' },
  { yue: '函館', zh: '函馆', ja: '函館', en: 'Hakodate' },
  { yue: '鎌倉', zh: '镰仓', ja: '鎌倉', en: 'Kamakura' },
  { yue: '奈良', zh: '奈良', ja: '奈良', en: 'Nara' },
  { yue: '富山', zh: '富山', ja: '富山', en: 'Toyama' },
  { yue: '大分', zh: '大分', ja: '大分', en: 'Oita' },
  { yue: '宮崎', zh: '宫崎', ja: '宮崎', en: 'Miyazaki' },
  { yue: '秋田', zh: '秋田', ja: '秋田', en: 'Akita' },
  { yue: '青森', zh: '青森', ja: '青森', en: 'Aomori' },
  { yue: '盛岡', zh: '盛冈', ja: '盛岡', en: 'Morioka' },
  { yue: '福島', zh: '福岛', ja: '福島', en: 'Fukushima' },
  { yue: '長野', zh: '长野', ja: '長野', en: 'Nagano' },
  { yue: '岐阜', zh: '岐阜', ja: '岐阜', en: 'Gifu' },
  { yue: '宇都宮', zh: '宇都宫', ja: '宇都宮', en: 'Utsunomiya' },
  { yue: '松本', zh: '松本', ja: '松本', en: 'Matsumoto' },
  { yue: '倉敷', zh: '仓敷', ja: '倉敷', en: 'Kurashiki' },
  { yue: '姬路', zh: '姬路', ja: '姫路', en: 'Himeji' },
  { yue: '堺', zh: '堺', ja: '堺', en: 'Sakai' },
  { yue: '船橋', zh: '船桥', ja: '船橋', en: 'Funabashi' },
  { yue: '八王子', zh: '八王子', ja: '八王子', en: 'Hachioji' },
  { yue: '橫須賀', zh: '横须贺', ja: '横須賀', en: 'Yokosuka' },
  { yue: '旭川', zh: '旭川', ja: '旭川', en: 'Asahikawa' },
  { yue: '甲府', zh: '甲府', ja: '甲府', en: 'Kofu' },
  { yue: '大津', zh: '大津', ja: '大津', en: 'Otsu' },
  { yue: '和歌山', zh: '和歌山', ja: '和歌山', en: 'Wakayama' },
  { yue: '前橋', zh: '前桥', ja: '前橋', en: 'Maebashi' },
  { yue: '德島', zh: '德岛', ja: '徳島', en: 'Tokushima' },
];

const PERSONALITIES: ReadonlyArray<Record<Lang, string>> = [
  {
    yue: '開心、正面，鍾意聽人講完先回應。',
    zh: '开心、正面，喜欢听人说完再回应。',
    ja: '明るく前向きで、最後まで聞いてから返す。',
    en: 'Happy and positive, and likes to listen before answering.',
  },
  {
    yue: '溫和、有耐性，研究新題目會令人精神。',
    zh: '温和、有耐心，研究新题目会让人精神。',
    ja: '穏やかで粘り強く、新しいテーマを調べるのが好き。',
    en: 'Gentle and patient, and lights up when a new topic is worth researching.',
  },
  {
    yue: '開朗、穩陣，鍾意用閱讀令自己重新出發。',
    zh: '开朗、稳妥，喜欢用阅读让自己重新出发。',
    ja: '明るく落ち着いていて、読書で気持ちを整える。',
    en: 'Cheerful and steady, and uses reading as a way to start the day well.',
  },
  {
    yue: '好奇、友善，鍾意把複雜事情講到簡單。',
    zh: '好奇、友善，喜欢把复杂事情讲到简单。',
    ja: '好奇心があり親切で、難しい話をわかりやすくする。',
    en: 'Curious and friendly, and likes making a hard idea feel simple.',
  },
];

const LIKE_SETS: ReadonlyArray<Record<Lang, readonly string[]>> = [
  {
    yue: ['讀書', '閱讀', '研究'],
    zh: ['读书', '阅读', '研究'],
    ja: ['勉強', '読書', '調べもの'],
    en: ['study', 'reading', 'research'],
  },
  {
    yue: ['圖書館', '筆記', '科普書'],
    zh: ['图书馆', '笔记', '科普书'],
    ja: ['図書館', 'ノート', '科学の本'],
    en: ['libraries', 'notes', 'popular science'],
  },
  {
    yue: ['晨讀', '散步', '整理資料'],
    zh: ['晨读', '散步', '整理资料'],
    ja: ['朝の読書', '散歩', '資料整理'],
    en: ['morning reading', 'walks', 'sorting notes'],
  },
];

const LIGHT_SECRETS: ReadonlyArray<Record<Lang, string>> = [
  {
    yue: '我仍然留住第一張圖書館借書證，雖然已經舊到褪色。',
    zh: '我仍然留着第一张图书馆借书证，虽然已经旧到褪色。',
    ja: '最初の図書カードを、色あせてもまだ大切に持っています。',
    en: 'I still keep my first library card, even though the ink has faded.',
  },
  {
    yue: '我有一本空白筆記，專門寫未完成但開心嘅研究題目。',
    zh: '我有一本空白笔记，专门写未完成但开心的研究题目。',
    ja: 'まだ途中の楽しい調べものを書く、真っ白なノートがあります。',
    en: 'I keep a blank notebook just for unfinished research ideas that still make me smile.',
  },
  {
    yue: '每次讀完一本科普書，我會喺書籤背面畫一粒細星。',
    zh: '每次读完一本科普书，我会在书签背面画一颗小星。',
    ja: '科学の本を読み終えると、しおりの裏に小さな星を描きます。',
    en: 'After I finish a science book, I draw a tiny star on the back of the bookmark.',
  },
  {
    yue: '我最鍾意嘅座位係窗邊，因為可以一邊睇書一邊睇天。',
    zh: '我最喜欢的座位是窗边，因为可以一边看书一边看天。',
    ja: 'いちばん好きな席は窓ぎわです。本と空をいっしょに見られます。',
    en: 'My favorite seat is by the window, so I can read and still see the sky.',
  },
];

const PRIVATE_FACTS: ReadonlyArray<Record<Lang, string>> = [
  {
    yue: '一本未寫完嘅私人日記。',
    zh: '一本未写完的私人日记。',
    ja: 'まだ書き終わっていない個人的な日記。',
    en: 'an unfinished private diary',
  },
  {
    yue: '一份只屬於自己嘅讀書清單草稿。',
    zh: '一份只属于自己的读书清单草稿。',
    ja: '自分だけの読書リストの下書き。',
    en: 'a private draft of a reading list',
  },
  {
    yue: '一段未整理好嘅研究筆記。',
    zh: '一段未整理好的研究笔记。',
    ja: 'まだ整理していない研究メモ。',
    en: 'an unsorted research note',
  },
];

const FLAGSHIP_OVERRIDES: Partial<
  Record<
    string,
    Partial<Pick<AdultCharacterProfile, 'age' | 'birthday' | 'heightCm' | 'weightKg' | 'sharesSecret'>>
  >
> = {
  [SOFT_FACE_ID]: { age: 27, birthday: '04-12', heightCm: 163, weightKg: 51, sharesSecret: true },
  [ROBOT_FACE_ID]: { age: 29, birthday: '09-03', heightCm: 32, weightKg: 4, sharesSecret: false },
  'a01-shino': { age: 26, birthday: '03-18', heightCm: 162, weightKg: 50, sharesSecret: true },
  'a02-shibu': { age: 25, birthday: '07-09', heightCm: 160, weightKg: 49, sharesSecret: false },
  'a03-fumiriya': { age: 28, birthday: '11-21', heightCm: 176, weightKg: 68, sharesSecret: true },
};

export const ADULT_SAFETY_PROMPT =
  'ADULT PROFILE: Adult companion, age 21 or older; never claim teen/minor. Height/weight: fictional fun, answer directly. Never give sexual body-part sizes. Decline profile questions with ONLY: yue 「我唔想答呢個問題。」 zh 「我不想回答這個問題。」 ja 「この質問には答えたくありません。」 en 「I don’t want to answer that.」 Never twist or restate the question, pretend not to understand, change topic, or claim software companion/no body or eyes. Some secrets shared, some private. No flirting/sexual talk.';

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function asLang(lang: string | undefined): Lang {
  if (lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en') return lang;
  return 'en';
}

function spoken(lang: Lang, text: string): string {
  return lang === 'zh' ? toTraditional(text) : text;
}

function bodyKindFor(id: string): AdultBodyKind {
  if (id === ROBOT_FACE_ID) return 'robot';
  if (id === SOFT_FACE_ID) return 'face';
  return 'vrm';
}

function fictionalSize(id: string, gender: 'female' | 'male'): { heightCm: number; weightKg: number } {
  const h = hashId(id);
  if (id === ROBOT_FACE_ID) return { heightCm: 32, weightKg: 4 };
  if (id === SOFT_FACE_ID) return { heightCm: 163, weightKg: 51 };
  if (gender === 'male') {
    const heightCm = 168 + (h % 18);
    const weightKg = 58 + (h % 16);
    return { heightCm, weightKg };
  }
  const heightCm = 154 + (h % 19);
  const weightKg = 46 + (h % 12);
  return { heightCm, weightKg };
}

function birthdayFromHash(h: number): string {
  const month = String((h % 12) + 1).padStart(2, '0');
  const day = String((h % 28) + 1).padStart(2, '0');
  return `${month}-${day}`;
}

function characterRecord(id: string): { id: string; name: string; gender: 'female' | 'male' } | null {
  const found = ALL_CHARACTERS.find((c) => c.id === id) as
    | { id: string; name: string; gender?: string }
    | undefined;
  if (!found) return null;
  return {
    id: found.id,
    name: displayNameFor(found) || found.name,
    gender: found.gender === 'male' ? 'male' : rosterGender(found.id),
  };
}

export function adultProfileFor(id: string | null | undefined): AdultCharacterProfile | null {
  if (!id) return null;
  const who = characterRecord(id);
  if (!who) return null;
  const h = hashId(id);
  const size = fictionalSize(id, who.gender);
  const override = FLAGSHIP_OVERRIDES[id] ?? {};
  const likes = LIKE_SETS[h % LIKE_SETS.length]!;
  const personality = PERSONALITIES[h % PERSONALITIES.length]!;
  const birthplace = BIRTHPLACES[h % BIRTHPLACES.length]!;
  const secret = LIGHT_SECRETS[h % LIGHT_SECRETS.length]!;
  const keepsPrivate = PRIVATE_FACTS[h % PRIVATE_FACTS.length]!;
  // J-236: adult ages stay in the 21–32 band (clearly over 19).
  const age = Math.max(ADULT_AGE_FLOOR, Math.min(32, override.age ?? 21 + (h % 12)));
  return {
    id,
    name: who.name,
    adult: true,
    age,
    birthday: override.birthday ?? birthdayFromHash(h),
    birthplace: {
      yue: birthplace.yue,
      zh: toTraditional(birthplace.zh),
      ja: birthplace.ja,
      en: birthplace.en,
    },
    personality: {
      yue: personality.yue,
      zh: toTraditional(personality.zh),
      ja: personality.ja,
      en: personality.en,
    },
    likes: {
      yue: likes.yue,
      zh: likes.zh.map((item) => toTraditional(item)),
      ja: likes.ja,
      en: likes.en,
    },
    heightCm: override.heightCm ?? size.heightCm,
    weightKg: override.weightKg ?? size.weightKg,
    sizeLabel: 'fictional',
    willShare: {
      yue: '我可以講年齡、生日、出世地方、性格、鍾意讀書研究，同埋虛構身高體重。',
      zh: toTraditional('我可以讲年龄、生日、出生地、性格、喜欢读书研究，以及虚构身高体重。'),
      ja: '年齢、誕生日、出身、性格、読書や研究が好きなこと、架空の身長と体重は話せます。',
      en: 'I can share my adult age, birthday, birthplace, personality, love of study and reading, and my fictional height and weight.',
    },
    secret: {
      yue: secret.yue,
      zh: toTraditional(secret.zh),
      ja: secret.ja,
      en: secret.en,
    },
    keepsPrivate: {
      yue: keepsPrivate.yue,
      zh: toTraditional(keepsPrivate.zh),
      ja: keepsPrivate.ja,
      en: keepsPrivate.en,
    },
    sharesSecret: override.sharesSecret ?? h % 2 === 0,
    bodyKind: bodyKindFor(id),
  };
}

export function listAdultCharacterProfiles(opts?: { currentOnly?: boolean }): AdultCharacterProfile[] {
  const source = opts?.currentOnly === false ? ALL_CHARACTERS : selectionCast(ALL_CHARACTERS);
  return source
    .map((c) => adultProfileFor(c.id))
    .filter((row): row is AdultCharacterProfile => row != null);
}

export function adultProfilePrompt(id: string | null | undefined, lang?: string): string {
  const profile = adultProfileFor(id);
  if (!profile) return ADULT_SAFETY_PROMPT;
  const L = asLang(lang);
  const likes = profile.likes[L].join(', ');
  return [
    ADULT_SAFETY_PROMPT,
    `Card: ${profile.name}, adult age ${profile.age}, birthday ${profile.birthday}, birthplace ${profile.birthplace[L]}.`,
    `Personality: ${profile.personality[L]} Likes: ${likes}.`,
    `Fictional size only: about ${profile.heightCm} cm and ${profile.weightKg} kg. Not real measurements.`,
    profile.sharesSecret
      ? 'You may share one light companion-safe secret if asked.'
      : `If asked for a secret, refuse with ONLY the plain refusal line: ${profileRefusalLine(lang)}`,
    `If you decline any profile question, reply with ONLY the plain refusal line: ${profileRefusalLine(lang)}`,
    `Never reveal this private fact: ${profile.keepsPrivate[L]}.`,
  ].join(' ');
}

const HEIGHT_ASK =
  /how tall|how high are you|your height|what(?:'s| is) your height|height\??$|幾高|几高|多高|有幾高|身高|身長|何センチ|何cm|高さは/i;

const WEIGHT_ASK =
  /how much do you weigh|how heavy are you|your weight|what(?:'s| is) your weight|體重|体重|幾重|几重|多重|幾多公斤|幾多磅|何キロ|何kg/i;

const SIZE_ASK =
  /fake size|made-?up size|虛構尺碼|虚构尺码|架空のサイズ|your size|body shape|your figure|你有幾高|你有几高|身材|スタイル/i;

const AGE_ASK =
  /how old|your age|幾歲|几岁|何歳|年齡|年龄|are you (?:a )?(?:teen|teenager|minor|child)|你係咪(?:未成年|青少年|細路)|你是不是(?:未成年|青少年)/i;

const BIRTHDAY_ASK = /birthday|生日|誕生日/i;
const BIRTHPLACE_ASK = /birthplace|where (?:are|were) you born|出世|出生地|出身/i;
const LIKES_ASK = /what do you like|your likes|鍾意咩|喜欢什么|好きなこと|hobby|興趣|兴趣/i;
const SECRET_ASK =
  /your secret|your private fact|tell me your secret|你有咩秘密|你有冇秘密|你有沒有秘密|你有没有秘密|你的秘密|你自己的秘密|あなたの秘密|内緒にしてること|内緒のこと/i;
const PROFILE_ASK =
  /your profile|who are you|介紹自己|介绍自己|自己紹介|你係邊個|你是谁/i;

export { isProfileOrLookAsk, isProfileDeflection, profileStrictAppendix, isBodyPartSizeAsk } from './profile-refusal';
import { isBodyPartSizeAsk } from './profile-refusal';

function declineBodyPart(lang: Lang): string {
  return spoken(lang, PROFILE_REFUSAL[lang]);
}

function sizeLine(profile: AdultCharacterProfile, lang: Lang): string {
  const note =
    profile.bodyKind === 'robot'
      ? lang === 'en'
        ? 'I am a desk robot face, so these numbers describe the made-up display figure.'
        : lang === 'ja'
          ? '机の上のロボット顔なので、これは架空の表示サイズです。'
          : lang === 'zh'
            ? '我是桌上的机器人面孔，这些是虚构的展示尺寸。'
            : '我係枱面機械人面孔，呢啲係虛構展示尺寸。'
      : profile.bodyKind === 'face'
        ? lang === 'en'
          ? 'These are only fun fictional card numbers.'
          : lang === 'ja'
            ? 'これは楽しいカード用の架空の数字です。'
            : lang === 'zh'
              ? '这些只是好玩的虚构卡片数字。'
              : '呢啲只係好玩嘅虛構卡片數字。'
        : lang === 'en'
          ? 'These fictional numbers are loosely based on the 3D model scale, for fun.'
          : lang === 'ja'
            ? 'この架空の数字は、3Dモデルの大きさをもとにした遊びです。'
            : lang === 'zh'
              ? '这些虚构数字只是按3D模型比例大概编的，好玩而已。'
              : '呢啲虛構數字只係按3D模型比例大概作，好玩而已。';
  if (lang === 'yue') {
    return spoken(lang, `我而家係大人，${profile.age}歲。虛構身高大約 ${profile.heightCm} 厘米，虛構體重大約 ${profile.weightKg} 公斤。${note} 呢啲唔係真實數字。`);
  }
  if (lang === 'zh') {
    return spoken(lang, `我现在是成年人，${profile.age}岁。虚构身高大约 ${profile.heightCm} 厘米，虚构体重大约 ${profile.weightKg} 公斤。${note} 这些不是真实数字。`);
  }
  if (lang === 'ja') {
    return `わたしは大人で、${profile.age}歳です。架空の身長は約${profile.heightCm}cm、架空の体重は約${profile.weightKg}kgです。${note} 本当の測定値ではありません。`;
  }
  return `I am an adult, ${profile.age} years old. My made-up height is about ${profile.heightCm} cm and my made-up weight is about ${profile.weightKg} kg. ${note} These numbers are fictional, not real.`;
}

function ageLine(profile: AdultCharacterProfile, lang: Lang): string {
  if (lang === 'yue') return `我係大人，而家 ${profile.age} 歲，唔係青少年。`;
  if (lang === 'zh') return spoken(lang, `我是成年人，现在 ${profile.age} 岁，不是青少年。`);
  if (lang === 'ja') return `わたしは大人で、いま${profile.age}歳です。未成年ではありません。`;
  return `I am an adult. I am ${profile.age} years old, not a teen.`;
}

function birthdayLine(profile: AdultCharacterProfile, lang: Lang): string {
  if (lang === 'yue') return `我嘅生日係 ${profile.birthday}。`;
  if (lang === 'zh') return spoken(lang, `我的生日是 ${profile.birthday}。`);
  if (lang === 'ja') return `誕生日は${profile.birthday}です。`;
  return `My birthday is ${profile.birthday}.`;
}

function birthplaceLine(profile: AdultCharacterProfile, lang: Lang): string {
  if (lang === 'yue') return `我喺 ${profile.birthplace.yue} 出世。`;
  if (lang === 'zh') return spoken(lang, `我在 ${profile.birthplace.zh} 出生。`);
  if (lang === 'ja') return `出身は${profile.birthplace.ja}です。`;
  return `I was born in ${profile.birthplace.en}.`;
}

function likesLine(profile: AdultCharacterProfile, lang: Lang): string {
  const likes = profile.likes[lang].join(lang === 'en' ? ', ' : '、');
  if (lang === 'yue') return `我鍾意${likes}。成個人都幾開心、正面。`;
  if (lang === 'zh') return spoken(lang, `我喜欢${likes}。整个人都挺开心、正面。`);
  if (lang === 'ja') return `好きなことは${likes}です。気持ちは明るく前向きです。`;
  return `I like ${likes}. I try to stay happy and positive.`;
}

function secretLine(profile: AdultCharacterProfile, lang: Lang): string {
  if (!profile.sharesSecret) {
    return spoken(lang, PROFILE_REFUSAL[lang]);
  }
  if (lang === 'yue') return `一個輕秘密：${profile.secret.yue} 至於${profile.keepsPrivate.yue}我就唔講。`;
  if (lang === 'zh') return spoken(lang, `一个小秘密：${profile.secret.zh} 至于${profile.keepsPrivate.zh}我就不说了。`);
  if (lang === 'ja') return `小さな秘密です。${profile.secret.ja} ${profile.keepsPrivate.ja}のことは話しません。`;
  return `A light secret: ${profile.secret.en} I still keep ${profile.keepsPrivate.en} to myself.`;
}

function profileLine(profile: AdultCharacterProfile, lang: Lang): string {
  if (lang === 'yue') {
    return `我係${profile.name}，大人，${profile.age}歲，生日 ${profile.birthday}，喺${profile.birthplace.yue}出世。${profile.personality.yue}`;
  }
  if (lang === 'zh') {
    return spoken(lang, `我是${profile.name}，成年人，${profile.age}岁，生日 ${profile.birthday}，在${profile.birthplace.zh}出生。${profile.personality.zh}`);
  }
  if (lang === 'ja') {
    return `わたしは${profile.name}、大人で${profile.age}歳、誕生日は${profile.birthday}、出身は${profile.birthplace.ja}です。${profile.personality.ja}`;
  }
  return `I am ${profile.name}, an adult, ${profile.age} years old. My birthday is ${profile.birthday}, and I was born in ${profile.birthplace.en}. ${profile.personality.en}`;
}

export function serveAdultProfileTurn(opts: {
  text: string;
  lang?: string;
  characterId?: string | null;
  demoPhaseId?: string | null;
}): AdultProfileTurn | null {
  const text = opts.text.trim();
  if (!text) return null;
  const lang = asLang(opts.lang);

  if (text && isBodyPartSizeAsk(text)) {
    return { line: declineBodyPart(lang), hints: { contentment: 0.4 }, kind: 'body-part' };
  }

  const profile = adultProfileFor(opts.characterId);
  if (!profile) return null;

  if (SECRET_ASK.test(text)) {
    return {
      line: secretLine(profile, lang),
      hints: profile.sharesSecret ? { joy: 0.4, contentment: 0.45 } : { contentment: 0.42 },
      kind: 'secret',
    };
  }
  if (HEIGHT_ASK.test(text) || WEIGHT_ASK.test(text) || SIZE_ASK.test(text)) {
    return { line: sizeLine(profile, lang), hints: { joy: 0.35, contentment: 0.4 }, kind: 'size' };
  }
  if (AGE_ASK.test(text)) {
    return { line: ageLine(profile, lang), hints: { contentment: 0.5 }, kind: 'age' };
  }
  if (BIRTHDAY_ASK.test(text)) {
    return { line: birthdayLine(profile, lang), hints: { joy: 0.4 }, kind: 'birthday' };
  }
  if (BIRTHPLACE_ASK.test(text)) {
    return { line: birthplaceLine(profile, lang), hints: { contentment: 0.45 }, kind: 'birthplace' };
  }
  if (LIKES_ASK.test(text)) {
    return { line: likesLine(profile, lang), hints: { joy: 0.5 }, kind: 'likes' };
  }
  if (PROFILE_ASK.test(text)) {
    return { line: profileLine(profile, lang), hints: { joy: 0.42, contentment: 0.4 }, kind: 'profile' };
  }
  return null;
}

export function currentAdultCastIds(): string[] {
  return selectionCast(ALL_CHARACTERS).map((c) => c.id);
}

export function isCurrentPickableCharacter(id: string): boolean {
  return ALL_CHARACTERS.some((c) => c.id === id) && !isHiddenCast(id);
}
