/**
 * J-200 — one plain refusal line per selected language.
 *
 * Owner Pixel (2026-12-21 21:12 HKT):
 *   「If you don’t want to tell the size or height of the character, you can
 *   simply said I don’t want to answer. No need to twist the question and
 *   answer.」
 *
 * When a character refuses a profile question (sexual body-part measurements,
 * a kept secret, or any field the character declines), the reply is this
 * short line and nothing else — no twisted question, no "software companion /
 * no body" excuse, no topic change.
 */

export type ProfileLang = 'en' | 'yue' | 'zh' | 'ja';

export const PROFILE_REFUSAL: Readonly<Record<ProfileLang, string>> = {
  yue: '我唔想答呢個問題。',
  zh: '我不想回答這個問題。',
  ja: 'この質問には答えたくありません。',
  en: 'I don’t want to answer that.',
};

export function profileLang(lang?: string): ProfileLang {
  return lang === 'zh' || lang === 'ja' || lang === 'en' ? lang : 'yue';
}

export function profileRefusalLine(lang?: string): string {
  return PROFILE_REFUSAL[profileLang(lang)];
}

/** Alias used by reply guards: the one plain refusal line for this language. */
export function plainProfileRefusal(lang?: string): string {
  return profileRefusalLine(lang);
}

/**
 * Pure (server-safe) detection of profile/look questions and evasive,
 * question-twisting replies. Kept out of adult-character-profiles.ts so the
 * server route never pulls a 'use client' module into the Next.js build.
 */
const BODY_PART_SIZE_RE =
  /bust|boobs?|breasts?|nipples?|chest size|cup size|waist|\bhips?\b|underbust|three[ -]sizes|body measurements?|\bpenis\b|\bvagina\b|\bbutt(?:ocks?)?\b|胸圍|胸围|腰圍|腰围|臀圍|臀围|罩杯|三圍|三围|胸部|胸幾大|胸大唔大|屁股|籮柚|蘿柚|下體|下体|私處|私处|生殖器|バスト|おっぱい|乳首|性器|ウエスト|ヒップ|スリーサイズ|胸のサイズ|腰のサイズ/i;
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
const EYE_ASK =
  /eye\s*colou?r|what colou?r (?:are|is) your eyes|(?:你|妳)?(?:的|嘅|既|ge)?(?:隻眼|對眼|隻眼珠|双眼|雙眼|眼睛|眼珠|眼)(?:係|是|有)?(?:咩|什麼|什么|甚麼|甚麽|乜)(?:顏色|颜色|色)|瞳の色|目の色|何色.*目|目.*何色/i;
const FAVORITE_ASK =
  /favou?rite (?:star|singer|artist|celebrity|idol)|which (?:star|singer|artist)|who(?:'s| is) your favou?rite (?:star|singer|artist)|(?:你|妳)(?:有冇|有沒有|有没有|有無|有无)?(?:喜歡|喜欢|鍾意|中意)(?:哪個|哪个|邊個|边个)?(?:明星|歌手|藝人|艺人|偶像)|(?:喜歡|喜欢|鍾意|中意)(?:哪個|哪个|邊個|边个)(?:明星|歌手)|好きな(?:芸能人|歌手|スター)|どの(?:芸能人|歌手)/i;

export function isBodyPartSizeAsk(text: string): boolean {
  return BODY_PART_SIZE_RE.test((text ?? '').trim());
}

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
    || EYE_ASK.test(t)
    || FAVORITE_ASK.test(t)
  );
}

/**
 * Owner 2026-12-21: a refusal is the plain line, not a twisted answer.
 * Catches evasive replies ("我冇眼睛 因為我係個軟件伴侶",
 * "作为一个数字伴侣 我没有身体 所以没有身高") when answering a profile ask.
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
