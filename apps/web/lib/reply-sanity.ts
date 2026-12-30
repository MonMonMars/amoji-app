// Heuristic gate for shaped companion replies. Catches empty reasoning-model
// garbage, wrong-language sludge, and template filler BEFORE the user sees it.
// Story mode and recipe/detail turns are exempt — those legitimately run longer.

const CJK = /[\u3400-\u9fff]/g;

const FILLER_EN =
  /(?:^|[\s,.!])((?:i'?m\s+)?always\s+here|everything\s+happens\s+for\s+a\s+reason|hope\s+this\s+helps|as\s+an?\s+ai\b[^.]{0,40}|let\s+me\s+know\s+if\s+you\s+need\s+anything|here\s+if\s+you\s+need\s+me|you'?ve\s+gone\s+quiet|are\s+you\s+still\s+there|still\s+there\s*\?|holding\s+the\s+same\s+topic|still\s+on\s+that\s+thread|holding\s+this\s+soft\s+moment|same\s+page\s+as\s+you|the\s+universe\s+winks|destiny\s+threads?)/i;
const FILLER_ZH =
  /一切都会好|我一直都在|作为\s*AI|希望帮到你|希望幫到你|祝您|加油[，,！!]|你靜咗喎|好耐冇聲|你安静下来了|好一会儿没声音|仲喺你呢條話題|还在你这条话题|轻轻留着同一个主题|輕輕留住同一個主題|輕輕留住呢個柔軟時刻|轻轻留着这个柔软时刻|同你同一頁|和你同一页/;

const META =
  /^(?:the\s+user|user\s+(?:asked|wants)|analysis|reasoning|plan)\b|^(?:分析|推理|用戶想|用户想)/i;

/**
 * J-233 (owner 2026-12-30): a reply that IS a stop/ending meta acknowledgement
 * ("Let's stop in here.", "Let's stop here.") or a bare laugh/grunt filler
 * ("Ha", "He", "Hehe", "Hmm") is nonsense — reject it so the turn retries or
 * falls back instead of speaking/displaying it before the real answer.
 */
const PREWAIT_STOP_META =
  /^(?:(?:okay|alright|well)[,.!\s-]*)?(?:let'?s\s+(?:just\s+)?(?:stop|end|finish|pause|wrap\s+up)\b|(?:stop|end|pause)\s+(?:it\s+)?(?:in\s+)?here\b|stop\s+(?:here|now|there)\b|\bstop\s+in\s+here\b|(?:that'?s|that\s+is)\s+(?:all|enough|it)\b)/i;
const PREWAIT_BARE_VOCAL =
  /^(?:(?:h[aeiou])+|h[aeiou]h|h?m+|uh+|ah+|eh+|oh+|ooh+|lol+|teehee|giggle?s?|laughs?|chuckles?|sighs?|哈+|哈哈+|嘻嘻|呵呵+|嘿嘿+|嗯+|はあ+|はぁ+|へへ|ふふ|あはは+|うーん+|うん)[\s.!…。,！？~～]*$/i;

/** Pseudo-profound / surreal sludge free models invent when they stall. */
const SURREAL_SLUDGE =
  /充滿電|充满电|電壓感覺友善|voltage feels friendly|tiny burst|軍艦.{0,6}極光|月亮.{0,4}在.{0,6}口袋|clouds?\s+of\s+thought\s+voltage|the\s+universe\s+winks\b|destiny\s+threads?\b|宇宙在对你眨眼|命運的線|soft\s+moment\b|柔軟瞬間|柔软瞬间|柔軟時刻|柔软时刻|やわらかい(?:時間|瞬間)|soul\s+thread|energy\s+field\s+hums|cosmic\s+whisper|nexus\s+of\s+(?:feelings?|vibes?)|wavelength\s+of\s+(?:your\s+)?heart/i;

/**
 * Opaque / invented vocab and random English jargon that lands with no meaning —
 * especially when dropped into yue/zh/ja, or used as decorative nonsense.
 */
const OPAQUE_VOCAB =
  /\b(?:quantum\s+vibes?|vibe\s+resonance|aura\s+sync(?:h)?|soul\s+frequency|chrono\s+feelings?|vibronic|resonat(?:e|ion)\s+with\s+the\s+cosmos|manifest(?:ing)?\s+abundance|vibes?\s+check|matches\s+your\s+vibe|vibing)\b|(?:個|的|の)vibe\b|(?:個|的)resonance\b|配你vibe|啱你個vibe|オーラ同期|量子バイブス|バイブスチェック|灵魂频率|靈魂頻率|量子\s*vibes?/i;

/** Extra system lines for a single quality retry. */
export const STRICT_REPLY_APPENDIX = `QUALITY RETRY: Your previous answer was unusable. Reply again NOW.
- LISTEN FIRST, ANSWER FIRST: answer their last message directly in the first sentence — 1 to 3 short spoken sentences. Never restate, quote or read back their question ("you asked…", "so you want to know…", 你問我…). Show care and respect; never dismiss them.
- Do not open with an acknowledgement of the question — sentence one IS the answer.
- If you use 2–3 sentences, keep them on the SAME idea with smooth connectors (and / so / then / 同埋 / 然後) — no topic jump, no surreal metaphor.
- PLAIN WORDS only: no invented vocab, no opaque jargon (vibe/quantum/resonance/aura/wavelength), no decorative nonsense, no English jargon mixed into Cantonese unless they used English.
- No chain-of-thought, no scene monologue.
- No vague comfort lines ("I'm always here", "everything happens for a reason", 一切都会好, 希望帮到你).
- Never ask "are you still there" / "you've gone quiet" / meta "holding this topic".
- Then the [emotion:{...}] line.`;

export interface SanityOpts {
  language?: string;
  lastUser?: string;
  detailed?: boolean;
  persona?: string;
}

function dense(text: string): string {
  return text.replace(/\s/g, '');
}

function expectsCjk(lang?: string): boolean {
  return !lang || lang === 'yue' || lang === 'zh' || lang === 'ja';
}

function normalizeForEcho(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
}

/** Near-echo of the user's message (parroting) — counts as nonsense. */
export function looksLikeUserEcho(reply: string, lastUser?: string): boolean {
  const user = (lastUser ?? '').trim();
  const r = reply.trim();
  if (!user || !r) return false;
  const uKey = normalizeForEcho(user);
  const rKey = normalizeForEcho(r);
  // CJK packs meaning densely — 4 glyphs is already a real utterance.
  const minLen = /[\u3400-\u9fff]/.test(uKey) ? 4 : 6;
  if (uKey.length < minLen || rKey.length < minLen) return false;
  if (rKey === uKey) return true;
  // Reply is basically the user line with a short wrapper.
  const wrapSlack = /[\u3400-\u9fff]/.test(uKey) ? 4 : 8;
  if (
    uKey.length >= minLen
    && (rKey.includes(uKey) || uKey.includes(rKey))
    && Math.abs(rKey.length - uKey.length) <= wrapSlack
  ) {
    return true;
  }
  return false;
}

/** True when a finished, shaped reply should be rejected and retried once. */
export function replyLooksNonsense(shaped: string, opts?: SanityOpts): boolean {
  if (opts?.detailed) return false;
  const persona = opts?.persona ?? '';
  if (/STORY MODE|故事模式|ストーリーモード/i.test(persona)) return false;

  const t = shaped.trim();
  if (!t || t === '…') return true;

  const d = dense(t);
  if (d.length < 5 && !/^嗯/.test(t)) return true;

  if (FILLER_EN.test(t) || FILLER_ZH.test(t)) return true;
  if (META.test(t)) return true;
  if (PREWAIT_STOP_META.test(t) || PREWAIT_BARE_VOCAL.test(t)) return true;
  if (SURREAL_SLUDGE.test(t)) return true;
  if (OPAQUE_VOCAB.test(t)) return true;
  if (looksLikeUserEcho(t, opts?.lastUser)) return true;

  const letters = (t.match(/[\p{L}\p{N}]/gu) ?? []).length;
  if (letters < 3 && d.length > 0) return true;

  const lang = opts?.language ?? 'yue';
  if (expectsCjk(lang) && d.length >= 10) {
    const cjkCount = (t.match(CJK) ?? []).length;
    if (cjkCount * 2 < d.length) return true;
  }

  if (lang === 'yue' && d.length >= 12) {
    const hasYue = /[嘅唔喎啦吓咩囉咋啫喺咗冇嚟嗰]/.test(t);
    // Owner 2026-12-20: yue selected, replies 「作为一个数字伴侣 我没有身体」
    // and 「我现在能通过文字听到你」 slipped the old 您/聊天 gate.
    if (
      /您|聊天|然后|虽然|因为|没有|現在|现在|通过|通過|作为|作為|什么|什麼|这个|這個|不是|我们|我們/.test(t)
      && !hasYue
    ) {
      return true;
    }
  }

  const user = opts?.lastUser ?? '';
  if (lang === 'yue' && !/[A-Za-z]{4,}/.test(user)) {
    const latin = (t.match(/[A-Za-z]/g) ?? []).length;
    if (latin > d.length * 0.35) return true;
  }

  return false;
}
