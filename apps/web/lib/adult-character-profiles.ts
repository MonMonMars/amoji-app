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
import { isEyeColorAsk, isFavoriteStarAsk } from './companion-local-asks';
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

const BIRTHPLACES: ReadonlyArray<Record<Lang, string>> = [
  { yue: '香港', zh: '香港', ja: '香港', en: 'Hong Kong' },
  { yue: '大阪', zh: '大阪', ja: '大阪', en: 'Osaka' },
  { yue: '京都', zh: '京都', ja: '京都', en: 'Kyoto' },
  { yue: '台北', zh: '台北', ja: '台北', en: 'Taipei' },
  { yue: '福岡', zh: '福冈', ja: '福岡', en: 'Fukuoka' },
  { yue: '名古屋', zh: '名古屋', ja: '名古屋', en: 'Nagoya' },
  { yue: '神戶', zh: '神户', ja: '神戸', en: 'Kobe' },
  { yue: '橫濱', zh: '横滨', ja: '横浜', en: 'Yokohama' },
  { yue: '札幌', zh: '札幌', ja: '札幌', en: 'Sapporo' },
  { yue: '新加坡', zh: '新加坡', ja: 'シンガポール', en: 'Singapore' },
  { yue: '溫哥華', zh: '温哥华', ja: 'バンクーバー', en: 'Vancouver' },
  { yue: '墨爾本', zh: '墨尔本', ja: 'メルボルン', en: 'Melbourne' },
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
  'ADULT PROFILE: Adult companion, age 21 or older; never claim teen/minor. Height/weight: fictional fun, answer directly. Never give sexual body-part sizes (bust, waist, hip, cup). Decline any profile question with ONLY: yue 「我唔想答呢個問題。」 zh 「我不想回答這個問題。」 ja 「この質問には答えたくありません。」 en 「I don’t want to answer that.」 Never twist or restate the question, pretend not to understand, change topic, or claim software companion/no body or eyes. Some secrets shared; private untold. No flirting/sexual talk.';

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
  const age = Math.max(ADULT_AGE_FLOOR, override.age ?? 21 + (h % 16));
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

const BODY_PART_SIZE =
  /bust|boobs?|breasts?|nipples?|chest size|cup size|waist|hips?|underbust|three[- ]sizes|body measurements?|\bpenis\b|\bvagina\b|\bbutt(?:ocks?)?\b|胸圍|胸围|腰圍|腰围|臀圍|臀围|罩杯|三圍|三围|胸部|胸幾大|胸大唔大|屁股|籮柚|蘿柚|下體|下体|私處|私处|生殖器|バスト|おっぱい|乳首|性器|ウエスト|ヒップ|スリーサイズ|胸のサイズ|腰のサイズ/i;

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

/** True when the ask is about the character's profile or look (rules 41–43). */
export function isProfileOrLookAsk(text: string): boolean {
  const t = (text ?? '').trim();
  if (!t) return false;
  return (
    isBodyPartSizeAsk(t)
    || HEIGHT_ASK.test(t)
    || WEIGHT_ASK.test(t)
    || SIZE_ASK.test(t)
    || AGE_ASK.test(t)
    || BIRTHDAY_ASK.test(t)
    || BIRTHPLACE_ASK.test(t)
    || LIKES_ASK.test(t)
    || SECRET_ASK.test(t)
    || PROFILE_ASK.test(t)
    || isEyeColorAsk(t)
    || isFavoriteStarAsk(t)
  );
}

export function isBodyPartSizeAsk(text: string): boolean {
  return BODY_PART_SIZE.test(text.trim());
}

function declineBodyPart(lang: Lang): string {
  return spoken(lang, PROFILE_REFUSAL[lang]);
}

/**
 * Owner 2026-12-21: a refusal is the plain line, not a twisted answer.
 * Catches the old evasive replies ("我冇眼睛 因為我係個軟件伴侶",
 * "作为一个数字伴侣 我没有身体 所以没有身高") when they answer a profile ask.
 */
const PROFILE_DEFLECTION =
  /(?:我|本人)\s*(?:冇|沒有|没有|無|无)\s*(?:眼睛|眼珠|雙眼|双眼|身體|身体|身高|體重|体重|尺寸|形體|形体)|(?:因為|因为|由於|由于|作為|作为)[^。！？\n.!?]{0,20}(?:軟件|软件|軟體|软体|數字|数字|虛擬|虚拟|AI|人工智能|程式|程序)\s*(?:伴侶|伴侣|夥伴|伙伴|同伴)|(?:我|本人)\s*(?:係|是|只係|只是|不過係|不过是)?\s*(?:一個|一个|個|个)?\s*(?:軟件|软件|軟體|软体|數字|数字|虛擬|虚拟|AI|人工智能|程式|程序)\s*(?:伴侶|伴侣|夥伴|伙伴|同伴)|(?:我|本人)[^。！？\n.!?]{0,14}(?:唔係|不是|並非|并非)\s*(?:有形|真實|真实|真人|實體|实体)\s*(?:存在)?|\b(?:i(?:'m|\s+am)\s+(?:just\s+)?(?:a\s+)?|as\s+an?\s+)(?:software|digital|virtual|ai)\s+companion\b|\bi\s+(?:do\s+not|don'?t)\s+have\s+(?:a\s+)?(?:body|eyes|height|weight)\b|\bi\s+have\s+no\s+(?:body|eyes|height|weight)\b|\b(?:i\s+am|i'?m)\s+(?:just\s+)?software\b|私は[^。！？\n]{0,16}(?:ソフトウェア|デジタル|仮想)[^。！？\n]{0,10}(?:コンパニオン|伴侶|相棒)|(?:体|目|身長|体重)が(?:ありません|ない)/i;

/** True when a reply dodges a profile/look question instead of answering or refusing plainly. */
export function isProfileDeflection(reply: string, lastUser?: string): boolean {
  const r = (reply ?? '').trim();
  if (!r) return false;
  if (!lastUser || !isProfileOrLookAsk(lastUser)) return false;
  return PROFILE_DEFLECTION.test(r);
}

export function profileStrictAppendix(lang?: string): string {
  return `PROFILE RETRY: your previous answer dodged a profile question with a software-companion / no-body excuse or twisted it. Answer the profile or look question directly from the character card. If you decline, reply with ONLY: ${profileRefusalLine(lang)}`;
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
