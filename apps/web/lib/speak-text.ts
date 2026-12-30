// Text that is safe to hand to TTS. Chat may show a lighter clean;
// every speak path must use cleanForSpeech so engines never read labels,
// markup, or the names of punctuation marks.
//
// Symbols (@ # $ % ^ & * and the like) are removed here. Commas, periods,
// and other pause marks stay in cleanForSpeech so clause splitters can
// still breathe — each synthesizer then calls stripVoicedGlyphs on the
// actual audio string so those glyphs are not spoken.

const EMOTION_WORD = /^(?:happy|happ(y|iness)|sad|sadness|angry|anger|joy|excited|excitement|fear|scared|smile|smiles|laughs?|giggles?|sighs?|cries|cry|whispers?|neutral|love|shy|embarrassed|thinking|thinks|grin|grins|nods?|winks?|微笑|大笑|笑|嘆氣|歎氣|開心|難過|生氣|害怕)$/i;

function stripStageDirections(s: string): string {
  return s
    .replace(/\[emotion:\{[^}]*\}\]/gi, ' ')
    .replace(/\[(?:emotion|mood|feeling|action)\s*:[^\]]*\]/gi, ' ')
    .replace(/\[([^[\]\n]{1,32})\]/g, (full, inner: string) => (EMOTION_WORD.test(inner.trim()) ? ' ' : full))
    .replace(/[（(]([^（）()\n]{1,24})[）)]/g, (full, inner: string) => (EMOTION_WORD.test(inner.trim()) ? ' ' : full))
    .replace(/\*([^*\n]{1,40})\*/g, (full, inner: string) => (EMOTION_WORD.test(inner.trim()) ? ' ' : full));
}

function stripMarkup(s: string): string {
  return s
    .replace(/<think>[\s\S]*?<\/think>/gi, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]+`/g, ' ')
    .replace(/<[^>\n]+>/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\{[^{}\n]{0,180}\}/g, ' ');
}

/**
 * Owner 2026-11-26, twice: "please don't say 呀, very strange to start with a
 * single word like this." A reply must never open on a lone particle: 呀 is a
 * sentence-final particle (係呀), so emitted alone it is a stray syllable. This
 * strips only a leading segment that is exactly one such character plus
 * punctuation, so real exclamations (哇 / 咦 / 哎呀) and the particle inside a
 * sentence are untouched.
 */
const LONE_LEAD_PARTICLE_RE =
  /^[\s「『"']*(?:[呀啊吖嗯哦喔呃唉哎嗱噯])(?=[。．.！!？?…～~，,、\s]|$)[\s。．.！!？?…～~，,、]*/u;

export function stripLoneLeadParticle(raw: string): string {
  const s = String(raw || '');
  const stripped = s.replace(LONE_LEAD_PARTICLE_RE, '');
  // Never strip a line down to nothing — a reply of just "呀" keeps its word.
  return isSpeakableText(stripped) ? stripped : s;
}

/** Display text: drop tags and code, keep normal punctuation for reading. */
export function cleanForDisplay(raw: string): string {
  const s = stripLoneLeadParticle(stripMarkup(stripStageDirections(raw)))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  return s;
}

// Glyphs engines read aloud as words ("at", "hash", "dollar", "percent"…).
// Apostrophes and in-word hyphens stay so "don't" / "well-known" still speak.
// ! and ? stay — they shape intonation and are not named.
const VOICED_SYMBOLS = /[@#＠＃$＄%％^＾&＆*＊+=~～〜_|\\/<>{}[\]()（）「」『』《》〈〉“”„‟«»•·※§¶†‡°`´]+/g;

// Pause glyphs some engines name ("comma", "period", "colon"). Decimal
// points between digits are protected so "3.14" stays a number.
const PAUSE_MARKS = /[.,，。、．;；:：…⋯—–―−]+/g;

function collapseSpaces(s: string): string {
  return s.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').trim();
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Drop symbols that TTS would pronounce. Pause marks are left in place. */
export function stripVoicedSymbols(raw: string): string {
  return collapseSpaces(raw.replace(VOICED_SYMBOLS, ' '));
}

/**
 * Audio string for the synthesizer. Symbols and pause glyphs are gone;
 * the caller keeps any breath break it already scheduled from the original
 * punctuation. No word is substituted for a symbol.
 */
export function stripVoicedGlyphs(raw: string): string {
  const decimals: string[] = [];
  let s = stripVoicedSymbols(raw).replace(/\d\.\d/g, (m) => {
    const token = `\uE000${decimals.length}\uE001`;
    decimals.push(m);
    return token;
  });
  s = s.replace(PAUSE_MARKS, ' ');
  s = s.replace(/\uE000(\d+)\uE001/g, (_, i: string) => decimals[Number(i)] ?? '');
  return collapseSpaces(s);
}

/**
 * Spoken text before clause splitting. Hyphens and ASCII full stops become
 * pause marks (not the words "hyphen" / "period" / "tilde"). Symbols are
 * already gone. Pause glyphs themselves are stripped later, at the synthesizer.
 */

/** t771: ban spoken hehe/haha/giggle tokens — laughs are CLIP_LIBRARY / playLaughBurst only. */
const LAUGH_TOKEN_RE = /\b(?:hehe|haha|ha\s*ha|hee\s*hee|heehee|hihi|giggle|giggling|teehee|tehee)\b|\bhey(?:\s*hey)+\b|[\u54c8\u5475\u563b\u563f]{2,}|\u3075\u3075+|\u3046\u3075\u3075+|\u3042\u306f\u306f+|\u3048\u3078\u3078+/gi;

export function stripLaughTokens(raw: string): string {
  return collapseSpaces(String(raw || '').replace(LAUGH_TOKEN_RE, ' '));
}

/** t773/t775/t777: strip hashtags, @handles, URLs, and common site chrome before TTS. */
const HASHTAG_RE = /#(?!\d+\b)[\w\u00C0-\u024F\u3400-\u9FFF]*[A-Za-z\u00C0-\u024F\u3400-\u9FFF][\w\u00C0-\u024F\u3400-\u9FFF]*/g;
const HANDLE_RE = /@[\w.\u00C0-\u024F\u3400-\u9FFF]+/g;
const WEB_URL_RE = /(?:https?:\/\/|www\.)\S+/gi;
const CHROME_RE = /\b(?:subscribe|sign up|read more|click here|share this|follow us|advertisement|sponsored|cookie policy|terms of (?:use|service)|all rights reserved|continue reading|related articles|skip to content|home\s*\/\s*news)\b/gi;
const SOURCE_TAIL_RE = /\s*[|\u2013\u2014\-]\s*(?:Google News|Reuters|BBC(?: News)?|NPR|CNN|The Guardian|NHK|RTHK|SCMP|Bloomberg|AP(?: News)?|Yahoo(?: News)?|Wikipedia)\s*$/i;
/** RSS / teaser lines often carry YYYYMMDD — never read as digits. */
const COMPACT_YMD_RE = /\b20\d{6}\b/g;

/** Stage / brand spellings in headlines — yue TTS spells Latin plus hyphens letter-by-letter. */
const HYPHENATED_PROPER_NOUN =
  /\b[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+\b/gu;
const HYPHENATED_COMPOUND_PREFIX =
  /^(?:well|re|self|non|pre|post|mid|anti|co|ex|half|full|long|short|high|low|open|close|up|down|off|on|out|in|over|under|all|semi|multi|single|double|triple|cross|inter|intra|extra|super|sub|ultra|hyper|neo|proto|pseudo|quasi)-/i;

type Lang4 = 'en' | 'yue' | 'zh' | 'ja';

const HYPHENATED_SPOKEN_ALIASES: Record<string, Partial<Record<Lang4 | 'default', string>>> = {
  'G-DRAGON': { default: 'G Dragon', yue: 'G Dragon', zh: 'G Dragon', ja: 'ジードラゴン', en: 'G Dragon' },
  'G-Dragon': { default: 'G Dragon', yue: 'G Dragon', zh: 'G Dragon', ja: 'ジードラゴン', en: 'G Dragon' },
};

function spokenHyphenPart(part: string, index: number): string {
  if (index === 0 && part.length === 1) return part;
  if (/^[A-Z]{2,}$/.test(part)) return part[0] + part.slice(1).toLowerCase();
  return part;
}

function isHyphenatedProperNoun(token: string): boolean {
  if (!token.includes('-') || HYPHENATED_COMPOUND_PREFIX.test(token)) return false;
  if (/^[A-Z]{2,}-\d{1,4}$/u.test(token)) return false;
  const parts = token.split('-');
  if (parts.length < 2) return false;
  if (parts.every((p) => /^[a-z][a-z0-9]*$/u.test(p))) return false;
  return parts.some((p) => /^[A-Z]{2,}$/.test(p) || /^[A-Z0-9]$/u.test(p) || /^[A-Z][a-z0-9]*$/u.test(p));
}

function spokenHyphenatedToken(token: string): string {
  return token.split('-').map((p, i) => spokenHyphenPart(p, i)).join(' ');
}

/**
 * Headline prep: hyphenated artist / brand names become one spoken unit
 * (G-DRAGON → G Dragon) so Cantonese engines do not spell each letter.
 */
export function softenHyphenatedProperNouns(raw: string, lang?: Lang4): string {
  return String(raw || '').replace(HYPHENATED_PROPER_NOUN, (token) => {
    const alias = HYPHENATED_SPOKEN_ALIASES[token] ?? HYPHENATED_SPOKEN_ALIASES[token.toUpperCase()];
    if (alias) {
      const pick = (lang && alias[lang]) || alias.default;
      if (pick) return pick;
    }
    if (!isHyphenatedProperNoun(token)) return token;
    return spokenHyphenatedToken(token);
  });
}

/** Live weather/news tells: strip chrome only — never run chat nonsense scrub. */
export function scrubLiveFactsSpoken(raw: string): string {
  return cleanForSpeech(raw);
}

export function sanitizeWebForSpeech(raw: string, lang?: Lang4): string {
  let s = String(raw || '')
    .replace(WEB_URL_RE, ' ')
    .replace(HASHTAG_RE, ' ')
    .replace(HANDLE_RE, ' ')
    .replace(CHROME_RE, ' ')
    .replace(COMPACT_YMD_RE, ' ')
    .replace(SOURCE_TAIL_RE, ' ');
  s = s.replace(/\s+[-|]\s+[A-Za-z][A-Za-z .]{1,40}$/g, ' ');
  s = softenHyphenatedProperNouns(s, lang);
  return collapseSpaces(s);
}

export function cleanForSpeech(raw: string): string {
  // t773/t777: drop web chrome before TTS; t771: never speak laugh tokens.
  // Owner: never open on a lone 呀 — see stripLoneLeadParticle.
  let s = sanitizeWebForSpeech(stripMarkup(stripStageDirections(raw)));
  s = stripLoneLeadParticle(s);
  s = s.replace(/\b(?:hyphen|dash|em dash|en dash|full stop|period|comma|semicolon|colon|tilde|ellipsis|exclamation(?: mark| point)?|question mark)\b/gi, ' ');
  s = s.replace(/\s*[—–―−]\s*/g, '，');
  s = s.replace(/\s+-\s+/g, '，');
  s = s.replace(/([\u3400-\u9fff])\s*\.\s*/g, '$1。');
  s = stripVoicedSymbols(s);
  s = stripLaughTokens(s);
  // Keep blank-line paragraph breaks so clause/caption pauses can breathe.
  // Spaces/tabs still collapse; engines never hear the newlines (stripVoicedGlyphs).
  s = s
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  s = s.replace(/[^\S\n]+([,.;!?，。！？])/g, '$1');
  return s;
}

/** True when the engine would have a word to say, not a lone mark. */
export function isSpeakableText(s: string): boolean {
  return /[\p{L}\p{N}]/u.test(s);
}

/**
 * Phrase-initial Cantonese/Mandarin markers. A single unpunctuated clause gets
 * ONE <prosody> (or one device utterance) and therefore one flat pitch — the
 * commonest flat read of all, because `speak()` queues replies one SENTENCE at
 * a time. Cutting at a real word start gives it two spans of movement without
 * ever splitting a word (a midpoint cut would turn 天氣 into 天 | 氣).
 *
 * J-016 (2026-12-30): everyday phrase starts added so typical chat sentences
 * (which rarely contain the old connective list) can move too.
 */
const BREATH_MARKERS: readonly string[] = [
  '不過', '所以', '因為', '其實', '如果', '之後', '而家', '然後',
  '同埋', '仲有', '但係', '而且', '就算', '雖然', '依家',
  '但是', '现在', '現在', '可是', '要是',
  '今日', '聽日', '琴日', '我哋', '你哋', '佢哋', '大家',
  '真係', '鍾意', '覺得', '知道', '打算', '準備', '開始', '繼續', '跟住',
];

const CJK_CHAR = /[\u3400-\u9fff\u3040-\u30ff]/;

/** Minimal structural type so a missing Intl.Segmenter (older WebKit) is safe. */
interface WordSegmenterLike {
  segment(input: string): Iterable<{ segment: string; index: number }>;
}
type WordSegmenterCtor = new (locale: string, opts: { granularity: 'word' }) => WordSegmenterLike;

/**
 * Word-boundary split for a CJK clause with no marker. `Intl.Segmenter`
 * (Node/Chrome/Safari 14.1+) knows CJK word starts, so a long unpunctuated
 * clause can get a second span without ever cutting a word in half.
 * Returns -1 when no boundary is safe (short line, no Segmenter).
 */
function wordBoundarySplitIndex(text: string): number {
  const n = text.length;
  // A short sentence (<= 6 units, incl. a closing mark) reads naturally as
  // one span; tests pin '好開心見到你' (6) and '今日天氣幾好' (6) as no-cut.
  if (n < 7) return -1;
  if (!CJK_CHAR.test(text)) return -1;
  const ctor = (Intl as unknown as { Segmenter?: WordSegmenterCtor }).Segmenter;
  if (typeof ctor !== 'function') return -1;
  try {
    const seg = new ctor('zh', { granularity: 'word' });
    const mid = n / 2;
    let best = -1;
    let bestD = Infinity;
    for (const part of seg.segment(text)) {
      const at = part.index;
      if (at < 2 || at > n - 2) continue;
      const head = text.slice(0, at);
      const tail = text.slice(at);
      if (!isSpeakableText(head) || !isSpeakableText(tail)) continue;
      // Never cut inside a Latin/number token.
      if (/[A-Za-z0-9]/.test(text[at - 1] ?? '') && /[A-Za-z0-9]/.test(text[at] ?? '')) continue;
      const d = Math.abs(at - mid);
      if (d < bestD) { best = at; bestD = d; }
    }
    return best;
  } catch {
    return -1;
  }
}

/**
 * Index in `text` where a second span may start, or -1 when there is no safe
 * phrase boundary. Only CJK text is cut: an English word has no syllable
 * boundary we can find without a dictionary.
 */
export function breathCutIndex(text: string): number {
  const n = text.length;
  if (n < 8) return wordBoundarySplitIndex(text);
  if (!CJK_CHAR.test(text)) return -1;
  const mid = n / 2;
  let best = -1;
  let bestD = Infinity;
  for (const marker of BREATH_MARKERS) {
    let at = text.indexOf(marker);
    while (at > 0) {
      if (at >= 2 && at <= n - 4) {
        const d = Math.abs(at - mid);
        if (d < bestD) { best = at; bestD = d; }
      }
      at = text.indexOf(marker, at + 1);
    }
  }
  return best >= 0 ? best : wordBoundarySplitIndex(text);
}

/** BCP-47 tag for a companion language. Short laughs must use this too — an unset lang makes the engine guess, then stick. */
export function speechLocale(lang: string): string {
  if (lang === 'yue') return 'zh-HK';
  if (lang === 'zh') return 'zh-CN';
  if (lang === 'ja') return 'ja-JP';
  return 'en-US';
}

/**
 * Lead-tic deltas (giggle / gasp). Kept small: a short "haha" at +30% pitch
 * is a squeak, and some engines keep that rate for the next utterance.
 */
export function clampLeadProsody(pitch: number, rate: number): { pitch: number; rate: number } {
  return { pitch: clamp(pitch, -0.08, 0.08), rate: clamp(rate, -0.06, 0.06) };
}

/**
 * Absolute browser pitch/rate. speechSynthesis past ~1.3 sounds sped up and can
 * leak into the next line.
 *
 * J-016 (2026-12-30): pitch ceiling 1.18 → 1.24. The generic female device
 * base is 1.16 and HiuGaai's floor 1.18, so the old ceiling left them 0–2%
 * of upward room — every emotion lift and contour peak clipped to one value
 * (a monotone read on the device fallback). 1.24 keeps the female floors
 * inside the window with ~5–6% headroom while staying below the ~1.3
 * distortion line. Rate window is unchanged.
 */
export function clampBrowserProsody(pitch: number, rate: number): { pitch: number; rate: number } {
  return { pitch: clamp(pitch, 0.9, 1.24), rate: clamp(rate, 0.92, 1.12) };
}

/** Even tighter window for a chuckle, so the laugh sits next to the speaking voice. */
export function clampLaughDelivery(pitch: number, rate: number): { pitch: number; rate: number } {
  return { pitch: clamp(pitch, 0.96, 1.08), rate: clamp(rate, 0.96, 1.04) };
}

export interface SpokenLead {
  text: string;
  pitch: number;
  rate: number;
}

/**
 * A vocal tic safe to synthesize. Trailing bangs are dropped — on a one-word
 * laugh they make the engine yelp instead of chuckle. Empty / symbol-only
 * tics are dropped so nothing spells "exclamation mark".
 */
export function prepareSpokenLead(lead?: { text: string; pitch: number; rate: number } | null): SpokenLead | undefined {
  if (!lead) return undefined;
  const text = cleanForSpeech(lead.text).replace(/[!！]+$/g, '').trim();
  if (!isSpeakableText(text)) return undefined;
  // Owner 2026-11-26 (#no-ya): a lead that is one bare particle reads as a
  // stray syllable at the start of the reply — drop the lead entirely.
  if ([...stripVoicedGlyphs(text)].length <= 1 && /^[呀啊吖嗯哦喔呃唉哎嗱噯]$/u.test(text)) return undefined;
  const prosody = clampLeadProsody(lead.pitch, lead.rate);
  return { text, pitch: prosody.pitch, rate: prosody.rate };
}

/** Fold a lead into a single spoken string (Google TTS has no separate prosody tag). */
export function joinSpeechLead(lead: string, body: string, lang: string): string {
  const a = cleanForSpeech(lead).replace(/[!！]+$/g, '').trim();
  const b = cleanForSpeech(body);
  if (!isSpeakableText(a)) return b;
  if (!isSpeakableText(b)) return a;
  const cjk = lang === 'yue' || lang === 'zh' || lang === 'ja';
  if (/[，,。.!！?？、]$/.test(a)) return `${a}${cjk ? '' : ' '}${b}`.replace(/\s+/g, ' ').trim();
  return `${a}${cjk ? '，' : ', '}${b}`.replace(/\s+/g, ' ').trim();
}
