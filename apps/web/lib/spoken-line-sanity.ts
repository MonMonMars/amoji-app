// Spoken-line sanity gate for local TTS (idle + sayLocal).
// Catches unfinished templates, truncated English, memory-scrap fragments,
// and rude empty interrogations BEFORE they hit speak()/history.
// Source banks are cleaned too — this gate is the durable backstop.

import type { Lang } from './prefs';

export type SpokenGateMode = 'local' | 'idle';

export interface SpokenGateOpts {
  /** idle = also ban empty "what are you thinking" interrogations */
  mode?: SpokenGateMode;
  lang?: string;
}

/** Known-good statement fallbacks when a candidate fails the gate. */
export const SAFE_IDLE_FALLBACK: Record<Lang, readonly string[]> = {
  en: [
    'I just stretched my shoulders — feels nice.',
    'I am right here with you — take your time.',
    'We can stay with what you said for a bit.',
  ],
  yue: [
    '我啱啱伸咗下膊頭——舒服咗少少。',
    '我喺度陪住你——唔使急。',
    '你頭先講嗰樣，我仲喺度聽住。',
  ],
  zh: [
    '我刚伸了伸肩膀——舒服一点了。',
    '我在这里陪着你——不用着急。',
    '你刚才说的那件事，我还听着。',
  ],
  ja: [
    '肩を伸ばしたばかり——ちょっと楽。',
    'ここにいるよ——急がなくていい。',
    'さっきの話、まだそばで聞いてるよ。',
  ],
};

/** Hard-banned idle interrogations (rude / often empty). */
const BANNED_IDLE_ASK =
  /what\s+are\s+you\s+thinking\b|what\s+shall\s+we\s+think\s+about\b|what'?s\s+on\s+your\s+mind\b|what\s+is\s+on\s+your\s+mind\b|what'?s\s+your\s+quiet\s+thought\b|quiet\s+thought\s+right\s+now\b|penny\s+for\s+your\s+thoughts\b|are\s+you\s+thinking\b|what'?s\s+going\s+on\s+in\s+that\s+head\b|in\s+that\s+head\s+of\s+yours\b|one\s+thing\s+on\s+your\s+mind\b|tell\s+me\s+what(?:'s|\s+is)\s+on\s+your\s+mind\b|心入面諗緊咩|你諗緊咩|你個腦而家轉緊咩|你心入面而家得咩|你而家嘅安靜諗法|今日我哋諗咩好|你在想什么|你在想什麼|心里面在想什么|脑子里现在转着什么|心里现在只有哪一件|你现在的安静想法|今天我们想点什么好|今なに考えてる|なに考えてる|何か考えてることある|今[、,]?\s*何を考えてる|今日は何を考えよう|今一番頭にあるのは何|頭の中で何が/i;

/** Pixel: never interrogate the user's private thoughts in idle / open / reengage. */
export function asksUserInnerThoughts(line: string): boolean {
  const t = (line ?? '').trim();
  if (!t) return false;
  return BANNED_IDLE_ASK.test(t);
}

/**
 * Pixel: never ask to “continue last time / pick up where we left off”.
 * History is kept silently; only the user may bring it up.
 * Also catches common LLM paraphrases that still fish for a resume.
 */
const BANNED_HISTORY_RESUME_ASK =
  /\blast\s+time\s+we\s+(?:were\s+)?talking\b|\bpick\s+(?:it\s+)?(?:back\s+)?up\b.*\b(?:left\s+off|where)\b|\bpick\s+up\s+where\s+we\s+left\s+off\b|\bcontinue\s+(?:our\s+)?(?:talk|chat|conversation|thread)\b|\bcontinue\s+(?:the\s+)?(?:previous|last|earlier)\b|\bwhere\s+we\s+left\s+off\b|\bwant\s+to\s+pick\s+it\s+back\s+up\b|\b(?:shall|should)\s+we\s+continue\s+(?:the\s+)?(?:chat|talk|conversation)\b|\b(?:want|wanna|care)\s+to\s+(?:continue|resume)\b.*\b(?:chat|talk|conversation|thread|earlier|before|last)\b|\bresume\s+(?:our|the|where|from)\b|\bpick\s+up\s+(?:our|the|that|this)\s+(?:earlier|previous|last|old)\b|\bfrom\s+where\s+we\s+(?:stopped|paused|left)\b|上次傾開|繼續嗰個話題|继续那个话题|继续刚才的话题|繼續之前個話題|我們繼續聊好嗎|我们继续聊好吗|我哋繼續傾好嗎|想唔想繼續(?:嗰個|之前|剛才|刚才)?(?:話題|话题|傾|聊)|要不要继续(?:那个|刚才|之前)?(?:话题|聊)|接着(?:聊|说)吗|接著(?:聊|說)嗎|続きをし|さっきの話、続き|前回は「|続き、話す|続きから(?:話|しゃべ)|Shall we continue the chat/i;

export function asksToResumeHistory(line: string): boolean {
  const t = (line ?? '').trim();
  if (!t) return false;
  return BANNED_HISTORY_RESUME_ASK.test(t);
}

/**
 * Companion lines that volunteer stored memory / past-chat recall without the
 * user asking (aligns with privacy-recall + buildMemoryBlock gating).
 */
const BANNED_VOLUNTARY_MEMORY =
  /that\s+detail\s+you\s+shared\s+still\s+sits\s+with\s+me\b|i\s+am\s+still\s+(?:right\s+there\s+with\s+it|with\s+what\s+you\s+brought\s+up)\b|those\s+stick\s+with\s+me\b|something\s+kind\s+you\s+noticed\s+lately.*stick\s+with\s+me|你啱啱講嗰啲細節我仲記住|你頭先講嗰樣我仲記住|你刚说的那些细节我还记着|你刚才说的那件事我还记着|近排你留意到嘅.*我會記住|近来你留意到.*那些我会记住|さっきの(?:細かい|一言|話).{0,12}まだ覚えて|そういうの、覚えておくね|我仲記住你(?:啱啱|頭先|剛才)|我还记着你在?(?:刚才|刚)/i;

export function volunteersStoredMemory(line: string): boolean {
  const t = (line ?? '').trim();
  if (!t) return false;
  return BANNED_VOLUNTARY_MEMORY.test(t);
}

/** Rough count of spoken questions (ASCII ? + full-width ？). */
export function countSpokenQuestions(text: string): number {
  const t = (text ?? '').trim();
  if (!t) return 0;
  return (t.match(/[?？]/g) ?? []).length;
}

/**
 * “What should we talk about?” interview lines — banned even as the single
 * soft check-in. Owner sample: 我哋傾咩好呀？ + 今日想傾咩呀？
 */
export function isTopicMenuAsk(s: string): boolean {
  const c = (s ?? '').trim();
  if (!c) return false;
  return /我哋傾咩好|今日想傾咩|想傾咩呀|傾咩好呀|你想傾嗎|你想傾吗|想傾嗎|想傾吗|你想聊吗|你想聊嗎|想聊吗|想聊嗎|想傾偈嘅話.*[?？]|今天想聊[点點什什麼]+|聊[点點]什么好|聊[点點]什麼好|何を話したい|何を話そう|what should we talk about|what do you want to talk about|what shall we (?:talk|chat) about|do you want to talk\b|shall we talk\b/i.test(
    c,
  );
}

function sentenceLooksLikeQuestion(s: string): boolean {
  const c = (s ?? '').trim();
  if (!c) return false;
  if (isTopicMenuAsk(c)) return true;
  if (/[?？]$/.test(c)) return true;
  if (/(?:吗|嗎)\s*[？?]?\s*$/.test(c)) return true;
  if (/(?:想|要).*(?:傾|聊|讲|說|话|話).*(?:呀|吗|嗎)\s*$/u.test(c)) return true;
  if (/^(?:what|want to|shall we|how are you|would you|do you)\b/i.test(c)) return true;
  return false;
}

/**
 * Open greet should output presence, not interview the user. Drop trailing
 * question sentences so a legacy bank line cannot stack asks.
 */
export function stripQuestionSentences(text: string): string {
  const t = (text ?? '').trim();
  if (!t) return '';
  const chunks = t
    .split(/(?<=[。．.！!？?])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (chunks.length <= 1) {
    return sentenceLooksLikeQuestion(t) ? '' : t;
  }
  const kept = chunks.filter((c) => !sentenceLooksLikeQuestion(c));
  const joined = kept.join(' ').trim();
  return joined || chunks.find((c) => !sentenceLooksLikeQuestion(c))?.trim() || '';
}

/** True when an enter-chat line piles on multiple user-directed asks. */
export function openGreetTooManyQuestions(line: string, maxQuestions = 0): boolean {
  return countSpokenQuestions(line) > maxQuestions;
}

function splitSpokenSentences(text: string): string[] {
  return text
    .split(/(?<=[。．.！!？?])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Drop sentences that volunteer a history-resume ask. Keeps the rest of the
 * reply so a mixed “hi + want to continue last time?” line still greets.
 * Whole-line resume asks scrub to empty (caller may fall back or stay silent).
 */
export function scrubHistoryResumeAsks(text: string): string {
  const t = (text ?? '').trim();
  if (!t) return '';
  if (!asksToResumeHistory(t)) return t;
  // "..." must not invent empty sentence crumbs before the resume ask.
  const normalized = t.replace(/\.{2,}/g, '…');
  const chunks = splitSpokenSentences(normalized);
  if (chunks.length <= 1) return '';
  return chunks
    .filter((c) => !asksToResumeHistory(c) && c.replace(/[.…\s]/g, '').length > 0)
    .join(' ')
    .trim();
}

/**
 * Sentence-level nonsense / filler / surreal / opaque scrub for chat replies.
 * Keeps grounded sentences; empties a whole-line sludge reply so callers can
 * fall back or stay silent (beyond history-resume #412).
 */
/** Shy-wrap vocal leads that must never be chat lines on their own. */
const PERSONALITY_VOCAL_LEAD =
  /^(?:細細聲|細聲|輕輕|轻轻|すこし|softly)[…\\.。！!～~]*\s*$/iu;

const NONSENSE_SENTENCE =
  /(?:^|[\s,.!])((?:i'?m\s+)?always\s+here|everything\s+happens\s+for\s+a\s+reason|hope\s+this\s+helps|as\s+an?\s+ai\b|let\s+me\s+know\s+if\s+you\s+need\s+anything|here\s+if\s+you\s+need\s+me)\b|you'?ve\s+gone\s+quiet\b|are\s+you\s+still\s+there\b|still\s+on\s+that\s+thread\b|holding\s+the\s+same\s+topic\b|holding\s+this\s+soft\s+moment\b|same\s+page\s+as\s+you\b|soft\s+moment\b|充滿電|充满电|電壓感覺友善|voltage feels friendly|tiny burst|soul\s+thread|energy\s+field\s+hums|cosmic\s+whisper|nexus\s+of\s+(?:feelings?|vibes?)|wavelength\s+of\s+(?:your\s+)?heart|quantum\s+vibes?|vibe\s+resonance|aura\s+sync|vibes?\s+check|matches\s+your\s+vibe|\bvibing\b|(?:個|的|の)vibe\b|配你vibe|啱你個vibe|オーラ同期|量子バイブス|バイブスチェック|灵魂频率|靈魂頻率|柔軟瞬間|柔软瞬间|柔軟時刻|柔软时刻|一切都会好|我一直都在|希望帮到你|希望幫到你|你靜咗喎|好耐冇聲|你安静下来了|好一会儿没声音|仲喺你呢條話題|还在你这条话题|輕輕留住同一個主題|轻轻留着同一个主题|同你同一頁|和你同一页|同じページにいる|やわらかい(?:時間|瞬間)|軍艦.{0,6}極光|月亮.{0,4}在.{0,6}口袋|the\s+universe\s+winks\b|destiny\s+threads?\b|宇宙在对你眨眼|命運的線|that\s+detail\s+you\s+shared\s+still\s+sits|those\s+stick\s+with\s+me|你啱啱講嗰啲細節我仲記住|你頭先講嗰樣我仲記住|你刚说的那些细节我还记着|近排你留意到嘅.*我會記住|those\s+stick\s+with\s+me/i;

export function sentenceLooksLikeNonsense(sentence: string): boolean {
  const s = (sentence ?? '').trim();
  if (!s) return false;
  if (PERSONALITY_VOCAL_LEAD.test(s)) return true;
  if (asksToResumeHistory(s)) return true;
  if (volunteersStoredMemory(s)) return true;
  if (asksPresenceNag(s)) return true;
  if (asksUserInnerThoughts(s)) return true;
  if (isTopicMenuAsk(s)) return true;
  if (BROKEN_FRAGMENT.test(s)) return true;
  if (BROKEN_IDLE_MOTIF.test(s)) return true;
  if (BROKEN_METAPHOR_SLUDGE.test(s)) return true;
  if (BROKEN_META_TOPIC.test(s)) return true;
  if (BROKEN_OPAQUE_VOCAB.test(s)) return true;
  if (NONSENSE_SENTENCE.test(s)) return true;
  if (/^(?:the\s+user|user\s+(?:asked|wants)|analysis|reasoning|plan)\b/i.test(s)) return true;
  if (/^(?:分析|推理|用戶想|用户想)/.test(s)) return true;
  return false;
}

const CHAT_VOCAL_LEAD_PREFIX = /^(?:細細聲|細聲|輕輕|轻轻|すこし|softly)[……\\.。！!～~\s]+/iu;

export function scrubSpokenNonsense(text: string): string {
  const t = (text ?? '').trim().replace(CHAT_VOCAL_LEAD_PREFIX, '');
  if (!t) return '';
  const normalized = t.replace(/\.{2,}/g, '…');
  const chunks = splitSpokenSentences(normalized);
  if (chunks.length <= 1) {
    return sentenceLooksLikeNonsense(t) || spokenLineLooksBroken(t, { mode: 'local' }) ? '' : t;
  }
  return chunks
    .filter((c) => !sentenceLooksLikeNonsense(c) && c.replace(/[.…\s]/g, '').length > 0)
    .join(' ')
    .trim();
}

/**
 * Redundant "you want a clean joke? sure!" ack before the punchline — jokes are
 * already SFW by default (#clean-joke-no-double).
 */
const JOKE_INTENT_ACK =
  /\b(?:you\s+)?(?:want|wanna)\s+(?:to\s+)?(?:hear\s+)?(?:a\s+)?(?:(?:clean|wholesome|silly|short|dad)\s+)?joke\b|\b(?:i\s+)?(?:can\s+)?tell\s+you\s+a\s+(?:(?:clean|wholesome|short)\s+)?joke\b|你想聽.{0,16}(?:乾淨|干净|短短|搞笑|輕鬆|溫馨|冷)?.{0,6}(?:笑話|笑话)|想聽.{0,12}(?:乾淨|干净)?.{0,6}(?:笑話|笑话)|(?:講|讲).{0,8}(?:乾淨|干净).{0,6}(?:笑話|笑话).{0,14}(?:俾你|给你|聽|听|呀|啦|喎)?/i;

const SHORT_JOKE_ACK =
  /^(?:好呀|好嘅|好喔|好哦|當然|冇問題|沒問題|Sure|Okay|Of\s+course|Alright)[。！!？?，,…\s]*$/i;

export function looksLikeJokeIntentAck(sentence: string): boolean {
  const s = (sentence ?? '').trim();
  if (!s) return false;
  return JOKE_INTENT_ACK.test(s);
}

/** Drop joke-request echo sentences; keep setup/punchline beats. */
export function scrubJokeIntentAcks(text: string): string {
  const t = (text ?? '').trim();
  if (!t) return '';
  const normalized = t.replace(/\.{2,}/g, '…');
  const chunks = splitSpokenSentences(normalized);
  if (chunks.length <= 1) {
    return looksLikeJokeIntentAck(t) ? '' : t;
  }
  const kept = chunks.filter(
    (c) => !looksLikeJokeIntentAck(c) && !SHORT_JOKE_ACK.test(c) && c.replace(/[.…\s]/g, '').length > 0,
  );
  const joined = kept.join(' ').trim();
  if (joined) return joined;
  return chunks.find((c) => !looksLikeJokeIntentAck(c) && !SHORT_JOKE_ACK.test(c))?.trim() ?? '';
}

/** Drop only topic-menu interviews. Keep a real follow-up question so a
 *  personal / eat / chat chip can still ask one kind thing. */
export function dropTopicMenuSentences(text: string): string {
  const t = (text ?? '').trim();
  if (!t) return '';
  const chunks = splitSpokenSentences(t);
  if (chunks.length <= 1) return isTopicMenuAsk(t) ? '' : t;
  return chunks.filter((c) => !isTopicMenuAsk(c)).join(' ').trim();
}

/** History-resume + topic-menu + nonsense sentence scrub (chat reply path). */
export function scrubCompanionSpoken(text: string): string {
  const afterResume = scrubHistoryResumeAsks(text);
  const afterTopic = dropTopicMenuSentences(afterResume) || afterResume;
  const afterJoke = scrubJokeIntentAcks(afterTopic);
  return scrubSpokenNonsense(afterJoke);
}

// ---- owner 2026-11-23: "it will repeat my question before answering" --------
// The base prompt used to ask her to "briefly reflect or acknowledge one
// concrete detail from their last message, then answer". A small free model
// satisfied that by reading the question back first ("你問我點解天空係藍色？因為…" /
// "So you're asking why the sky is blue — …"), which sounds broken aloud and
// delays the real answer. The prompt now forbids it (LISTEN FIRST, ANSWER
// FIRST); this is the mechanical belt-and-braces so an older/cached persona
// prompt — or a model that echoes anyway — can never reach TTS or the bubble.

/** Read-back openers that are always the user's question, never her answer. */
const READ_BACK_META =
  /^(?:你(?:係|系)?問(?:我|嘅|的)|你(?:係|系)想(?:問|知)|你頭先問|你刚才问|你啱啱問|你想知(?:道)?(?:嘅|的)?係|你问的是|你問的是|so\s+you(?:'re|\s+are)?\s+(?:asking|wondering)|you(?:'re|\s+are)\s+asking|you\s+asked(?:\s+me)?|asking\s+(?:about|whether|if)|you\s+want\s+to\s+know|きいてるのは|聞いてるのは|質問は)/i;

function echoKey(s: string): string {
  return (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
}

/** Character bigrams (CJK) / word tokens (latin) still present in `line`. */
function echoOverlap(line: string, user: string): number {
  const l = echoKey(line);
  const u = echoKey(user);
  if (!l || !u) return 0;
  const unit = /[\u3400-\u9fff]/.test(u) ? 2 : 4;
  const grams: string[] = [];
  for (let i = 0; i + unit <= u.length; i += unit) grams.push(u.slice(i, i + unit));
  if (!grams.length) return 0;
  const hit = grams.filter((g) => l.includes(g)).length;
  return hit / grams.length;
}

/**
 * True when `sentence` opens the reply by restating the user's own question —
 * the read-back the owner asked her to stop doing. Empathy that references a
 * detail ("你話好攰…") is NOT a read-back unless it is question-shaped.
 */
export function restatesUserMessage(sentence: string, userText?: string): boolean {
  const s = (sentence ?? '').trim();
  const u = (userText ?? '').trim();
  if (!s || !u) return false;
  const shaped = sentenceLooksLikeQuestion(s) || READ_BACK_META.test(s);
  if (!shaped) return false;
  if (READ_BACK_META.test(s)) return true;
  return echoOverlap(s, u) >= 0.6;
}

/**
 * Drop a leading read-back sentence (or a run of them) from a finished reply.
 * Never empties the reply: an echo-only line stays for the sanity gate.
 */
export function stripQuestionReadBack(reply: string, userText?: string): string {
  const t = (reply ?? '').trim();
  if (!t) return '';
  const chunks = splitSpokenSentences(t);
  if (chunks.length < 2) return t;
  let i = 0;
  while (i < chunks.length - 1 && restatesUserMessage(chunks[i]!, userText)) i += 1;
  if (i === 0) return t;
  return chunks.slice(i).join(' ').trim() || t;
}

/** True when the user's message is asking the companion something. */
export function userMessageLooksLikeQuestion(text: string): boolean {
  const t = (text ?? '').trim();
  if (!t) return false;
  if (/[?？]\s*$/.test(t)) return true;
  if (/^(?:what|why|how|when|where|who|which|can you|could you|would you|do you|does|did|is |are |was |were |tell me)\b/i.test(t)) {
    return true;
  }
  if (/(?:吗|嗎)\s*[？?]?\s*$/u.test(t)) return true;
  if (/^(?:什麼|什么|為什麼|为什么|怎麼|怎么|幾時|几时|邊度|边度|點解|点解|幾多|几多|係咪|系咪|是不是)/u.test(t)) {
    return true;
  }
  if (/^(?:何|なに|なんで|どう|どこ|いつ|誰|誰が|教えて|教えてください)/u.test(t)) {
    return true;
  }
  return false;
}

/**
 * Cap how many question sentences survive in a companion reply. Answer
 * sentences are always kept; extra asks are dropped (prefer zero when the
 * user just asked something).
 */
export function capSpokenQuestions(text: string, maxQuestions = 1): string {
  const t = (text ?? '').trim();
  if (!t || maxQuestions < 0) return t;
  const chunks = splitSpokenSentences(t);
  if (chunks.length <= 1) {
    // Topic-menu asks never survive, even when maxQuestions allows one soft ask.
    if (isTopicMenuAsk(t)) return '';
    if (maxQuestions === 0 && sentenceLooksLikeQuestion(t)) return '';
    return t;
  }
  const answers = chunks.filter((c) => !sentenceLooksLikeQuestion(c));
  const asks = chunks.filter((c) => sentenceLooksLikeQuestion(c) && !isTopicMenuAsk(c));
  const keptAsks = maxQuestions > 0 ? asks.slice(-maxQuestions) : [];
  const merged = [...answers, ...keptAsks];
  const joined = merged.join(' ').trim();
  if (joined) return joined;
  if (answers.length) return answers.join(' ').trim();
  if (maxQuestions > 0 && asks[0]) return asks[0]!;
  return '';
}

/** Post-process model chat replies — no stacked asks after a user question. */
export function capCompanionReplyQuestions(text: string, lastUserMessage?: string): string {
  const max = userMessageLooksLikeQuestion(lastUserMessage ?? '') ? 0 : 1;
  return capSpokenQuestions(text, max);
}

/** Open cheer / idle: zero topic-menu interviews. */
export function scrubTopicMenuAsks(text: string): string {
  return capSpokenQuestions(stripQuestionSentences(text), 0);
}

/**
 * Presence nags that sound like "are you still there?" after silence.
 * Idle / reengage should offer a concrete topic instead.
 */
const BANNED_PRESENCE_NAG =
  /you'?ve\s+gone\s+quiet\b|are\s+you\s+still\s+there\b|still\s+there\s*\?|did\s+you\s+walk\s+away\b|it'?s\s+been\s+a\s+minute[.…]*\s*still\s+here\b|still\s+here\s+if\s+you\s+want\s+company\b|i'?ll\s+be\s+right\s+here\s+whenever\s+you'?re\s+back\b|你靜咗喎|好耐冇聲喎|你安静下来了|好一会儿没声音|静かになっちゃった|しばらく無音|仲喺度陪住你呢段靜|还在这里陪着你这段安静|この静けさの中で、まだそばにいる/i;

export function asksPresenceNag(line: string): boolean {
  const t = (line ?? '').trim();
  if (!t) return false;
  return BANNED_PRESENCE_NAG.test(t);
}

/**
 * Half-sentence / motif-fill leftovers that shipped as spoken lines.
 * Includes the Pixel "a small map reminding you" class of fragments.
 */
const BROKEN_FRAGMENT =
  /\ba\s+small\s+map\s+reminding\s+you\b|\ba\s+tiny\s+map\s+reminded(?:\s+me\s+of\s+you)?\b|\ba\s+tiny\s+map\s+is\s+small\b|\ba\s+pocket\s+map\s+reminding\s+you\b|\breminding\s+you\s*[.…]*\s*$|\breminded\s+me\s+of\s*$|A\s+little\s+maps\s+feels\b|Um,\s+maps\s+makes\b|^maps\s+is\b|提醒我你|轻轻提醒我想起你|輕輕提醒我你/i;

/** Metaphor-sludge idle fills: "friendly riddle is charged / voltage / tiny burst". */
/** Motif-fill sludge: “perfect puzzle day” templates read as nonsense. */
const BROKEN_IDLE_MOTIF =
  /好似完美嘅.{0,12}日|像完美的.{0,12}日|perfect\s+\w+\s+day\s+already/i;

const BROKEN_METAPHOR_SLUDGE =
  /充滿電|充满电|電壓感覺友善|电压感觉友善|細爆發|小爆发|短短.{0,8}爆發|短短.{0,8}爆发|is charged and ready|voltage feels friendly|tiny burst|充電済み|電圧は友好|小さなバースト|短い.{0,8}バースト|能量嘅星|能量的星|光暗啲|舒適高啲|low brightness, high comfort|Stars of .{0,24} energy|好似友善念頭|像友善的念头|やさしい考えみたいに流れ|發夢燃料|做梦燃料|Daydream fuel|空想の燃料|soul\s+thread|energy\s+field\s+hums|cosmic\s+whisper|nexus\s+of\s+(?:feelings?|vibes?)|wavelength\s+of\s+(?:your\s+)?heart|quantum\s+vibes?|vibe\s+resonance|aura\s+sync|好似呢聲.{0,10}你好|像这声.{0,10}你好|like this soft hello|好似故事夾住書籤|像故事夹着书签|the way stories hold a bookmark|物語がしおりを挟むように/i;

/** Meta topic-narration sludge ("holding this topic / same thread") — not real talk. */
const BROKEN_META_TOPIC =
  /still\s+on\s+that\s+thread\b|holding\s+the\s+same\s+topic\b|soft\s+moment\b|same\s+page\s+as\s+you\b|keeping\s+your\s+subject\s+warm\b|we\s+can\s+keep\s+walking\s+the\s+path\s+you\s+started\b|仲喺你呢條話題度|輕輕留住同一個主題|柔軟瞬間|柔软瞬间|柔軟時刻|柔软时刻|同你同一頁|你提起嘅嘢我仲放喺枱上面暖住|还在你这条话题上|轻轻留着同一个主题|和你同一页|你提起的事我还放在桌上暖着|まだその話の途中|同じ話題をそっと置いたまま|同じページにいる|あなたが出した話題を、あたたかく|やわらかい(?:時間|瞬間)を?/i;

/** Opaque / invented vocab with no clear meaning for the listener. */
const BROKEN_OPAQUE_VOCAB =
  /\b(?:vibronic|chrono\s+feelings?|soul\s+frequency|manifest(?:ing)?\s+abundance|quantum\s+vibes?|vibe\s+resonance|aura\s+sync|vibes?\s+check|matches\s+your\s+vibe|vibing)\b|(?:個|的|の)vibe\b|配你vibe|啱你個vibe|オーラ同期|量子バイブス|バイブスチェック|灵魂频率|靈魂頻率|量子\s*vibes?/i;

const UNFINISHED_EN =
  /\b(?:reminding|reminded|about|of|to|for|with|and|or|the|a|an|is|are|was|were|like)\s*[.…]*\s*$/i;

const CJK = /[\u3400-\u9fff]/;

function dense(text: string): string {
  return text.replace(/\s+/g, '');
}

function asLang(lang?: string): Lang {
  if (lang === 'yue' || lang === 'zh' || lang === 'ja' || lang === 'en') return lang;
  return 'en';
}

/** True when a candidate must not be spoken. */
export function spokenLineLooksBroken(text: string, opts?: SpokenGateOpts): boolean {
  const t = (text ?? '').trim();
  if (!t || t === '…' || t === '...') return true;
  if (/\{[a-zA-Z_][a-zA-Z0-9_]*\}/.test(t)) return true;
  if (BROKEN_FRAGMENT.test(t)) return true;
  if (BROKEN_IDLE_MOTIF.test(t)) return true;
  if (BROKEN_METAPHOR_SLUDGE.test(t)) return true;
  if (BROKEN_META_TOPIC.test(t)) return true;
  if (BROKEN_OPAQUE_VOCAB.test(t)) return true;

  const d = dense(t);
  const hasCjk = CJK.test(t);
  if (hasCjk) {
    if (d.length < 4) return true;
  } else if (d.length < 12) {
    return true;
  }

  if (/\s{2,}/.test(t)) return true;
  // Leading article/preposition scraps ("a  pause", "of you") — not finished
  // sentences that legitimately start with "a pocket map …".
  if (/^(?:of|to|for|with|and|or|the|a|an)\b/i.test(t)) {
    const words = t.split(/\s+/).filter(Boolean).length;
    if (words < 6 || /^(?:of|to|for|with|and|or|the|a|an)\s*[.…]*$/i.test(t)) return true;
  }
  if (!hasCjk && UNFINISHED_EN.test(t) && t.split(/\s+/).length < 8) return true;
  if ((opts?.mode ?? 'local') === 'idle' && asksUserInnerThoughts(t)) return true;
  if ((opts?.mode ?? 'local') === 'idle' && asksPresenceNag(t)) return true;
  // Local + idle: never volunteer “continue last time” — history is quiet.
  if (asksToResumeHistory(t)) return true;
  if (volunteersStoredMemory(t)) return true;
  // Never speak pure “what should we talk about?” interview lines.
  if (isTopicMenuAsk(t) && countSpokenQuestions(t) > 0 && !/[。．.！!]/.test(t)) return true;
  return false;
}

/** Pick a safe known-good idle statement. */
export function safeIdleFallback(lang?: string, n = 0): string {
  const L = asLang(lang);
  const bank = SAFE_IDLE_FALLBACK[L] ?? SAFE_IDLE_FALLBACK.en;
  return bank[((n % bank.length) + bank.length) % bank.length]!;
}

/** Gate a local spoken line; idle mode falls back to a known-good statement. */
export function gateSpokenLine(
  text: string,
  opts?: SpokenGateOpts & { n?: number; fallback?: string },
): string | undefined {
  const mode = opts?.mode ?? 'local';
  const candidate = (text ?? '').trim();
  if (!spokenLineLooksBroken(candidate, { ...opts, mode })) return candidate;

  const fb = (opts?.fallback ?? (mode === 'idle' ? safeIdleFallback(opts?.lang, opts?.n ?? 0) : '')).trim();
  if (
    fb &&
    !spokenLineLooksBroken(fb, {
      mode: 'local',
      ...(opts?.lang !== undefined ? { lang: opts.lang } : {}),
    })
  )
    return fb;
  if (mode === 'idle') {
    const en = SAFE_IDLE_FALLBACK.en[0]!;
    return spokenLineLooksBroken(en, { mode: 'local' }) ? undefined : en;
  }
  return undefined;
}
