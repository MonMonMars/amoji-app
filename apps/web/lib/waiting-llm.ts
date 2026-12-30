// J-233 — waiting/loading text guard (no LLM calls remain).
//
// Owner (Pixel, Designer, 2026-12-30):
//   "seems every reply now,  before reply my words , it will reply \"lets stop
//    in here.\" before my words, and then the words disappear, and then
//    loading.  during loading or before loading , it will reply a \"ha\" \"he\"
//    sound, and then reply me normally.  Please no need that \"lets stop here\"
//    and the loading voice \"ha\" is weird,  as I said, you can use, \"let me
//    think...\" \"let me search the web....\""
//   "As I said before. The loading phase should use pre record or use TTS
//    direct read without llm"
//
// J-232's staged role LLMs (loading / funny / comforting) were removed from
// the reply wait by J-233. The loading phase now plays the fixed pre-recorded
// waiting MP3 clips (J-211/J-189) or directly reads the same fixed localised
// bank line with locked-voice TTS when a baked clip speaker does not match
// the character's locked voice (J-213). No filler LLM request fires during a
// wait. This module remains as the pure text guard for any waiting line: it
// rejects stop/ending/meta lines ("Let's stop in here.", "Let's stop here.",
// "goodbye") and bare laugh/grunt/filler sounds ("Ha", "He", "Hehe", "Hmm",
// "はあ", "哈哈"), and strips leading/trailing vocal filler halos.

/** Stop / ending / meta acknowledgements that must never be spoken as a wait line. */
const STOP_META_PATTERNS: readonly RegExp[] = [
  // "Let's stop in here.", "Let's stop here.", "let us end here", "let's pause"
  /\blet(?:'s|’s|\s+us)\s+(?:just\s+)?(?:stop|end|finish|wrap\s+up|pause)\b/i,
  // "stop in here", "stop here", "end it here", "pause now"
  /\b(?:stop|end|finish|pause|wrap\s+up)\s+(?:it\s+)?(?:in\s+)?(?:here|there|now|for\s+now)\b/i,
  /^(?:okay|ok|alright|well)[,.\s!-]*(?:let'?s\s+)?(?:stop|pause|end|finish|enough|done)\b/i,
  /\bstop\s+in\s+here\b/i,
  /^(?:that'?s|that\s+is|it'?s)\s+(?:all|enough|it)\b/i,
  /^(?:goodbye|bye|see\s+you(?:\s+later)?|good\s*night|farewell)\b/i,
  // Meta / assistant leakage
  /\b(?:as\s+an?\s+(?:ai|language\s+model)|language\s+model|large\s+language\s+model)\b/i,
  /^(?:the\s+user|user\s+(?:just\s+)?(?:said|asked|wants|is\s+waiting|wrote))\b/i,
  /^(?:analysis|reasoning|thought|plan|system|prompt|instruction|note\s+to\s+self)\s*[:：]/i,
  /\b(?:user\s+just\s+said|system\s+prompt|this\s+prompt|follow\s+the\s+instructions)\b/i,
  /^(?:i(?:'m|’m|\s+am)?\s+sorry|sorry)[,.!]?\s*(?:but\s+)?i\s+(?:can(?:'t|’t|not)|won'?t|will\s+not|cannot)\b/i,
  /^(?:i\s+can(?:'t|’t|not)|i\s+cannot|i\s+won'?t|unable\s+to)\b/i,
  /^(?:here(?:'s|’s| is)|sure[,!.]?\s+here(?:'s|’s| is)|my\s+(?:line|reply|response)|spoken\s+line|output)\b/i,
  // Cantonese / Mandarin / Japanese endings ("到呢度為止", "ここで終わり")
  /^(?:到|至)(?:呢|這|这)(?:度|裡|里)(?:為止|为止)?/,
  /(?:喺|在)(?:呢|這|这)(?:度|裡|里)\s*(?:停|收工|完)/,
  /^(?:好|好啦|ok)?[，,]?\s*(?:我哋|我們|我们)?(?:就)?(?:停|收)(?:喺|在|到)?(?:呢|這|这)?(?:度|裡|里)?[。.!！…]*$/,
  /停(?:止|喺|在)?(?:呢|這|这)(?:度|裡|里)/,
  /到此(?:為止|为止)|到這裡為止|到这里为止|就在這裡結束|就在这里结束/,
  /ここ(?:で|まで)(?:終わり|おわり|やめ|止め)/,
  /ここまでにし(?:よう|て)/,
  /(?:終わり|おわり)にし(?:よう|て)/,
  /(?:会話|話)を(?:終わ|終え|止め)/,
  /^さようなら[。.!！…]*$/,
];

/** Whole line is only a laugh / giggle / grunt / filler sound ("Ha.", "He", "Hehe!", "Hmm…"). */
const BARE_VOCAL_LATIN =
  /^(?:(?:ha|he|hi|ho|hu|huh|hah|heh|hoh|hm+|hmm+|uh+|ah|eh|oh|ooh|um+|mm+|mmm+|er+|em+|lol+|lmao+|rofl+|teehee+|giggle|giggles?|laughs?|chuckles?|sighs?|ahem)[.!?…~～。！？\s]*)+$/i;
const BARE_VOCAL_CJK =
  /^(?:(?:哈+|呵+|嘻+|嘿+|嗯+|哦+|喔+|噢+|啊+|呀+|哎+|唉+|咦+|诶+|欸+|哎呀|嘻嘻+|哈哈+|嘿嘿+|呵呵+|嘛+|呢+|啦+|はあ|はぁ|はっ|へへ|へえ|ふふ+|ふ+|あはは+|うーん+|うん+|えっと+|えーと|あの+|おお+|ええ+|うう+|ん+|まあ|なあ|ねえ)[\s.!?…~～。！？、，]*)+$/;

/** Leading spoken filler/laugh tokens ("Ha! ", "Hehe, ", "Hmm, ", "嗯…", "はあ…"). */
const LEAD_VOCAL_LATIN_LONG =
  /^(?:hmm+|hm+|um+|uh+|ah+|eh+|oh+|ooh|mm+|mmm+|huh|heh|hoh|hehe+|haha+|hihi+|hoho+|lol+|lmao+|rofl+|teehee+|giggle|giggles?|laughs?|chuckles?|sighs?|ahem)(?=[\s,.!?…~～。！？、，:：;-]|$)[\s,.!?…~～。！？、，:：;-]*/i;
const LEAD_VOCAL_LATIN_SHORT = /^(?:ha|he|hi|ho|hu|ah|eh|oh|uh)(?=[,.!?…~～。！？、，:：;-])[\s,.!?…~～。！？、，:：;-]*/i;
const LEAD_VOCAL_CJK =
  /^(?:哈+|呵+|嘻+|嘿+|嗯+|哦+|喔+|噢+|啊+|呀+|哎+|唉+|咦+|诶+|欸+|哎呀|嘻嘻+|哈哈+|嘿嘿+|呵呵+|はあ|はぁ|はっ|へへ|へえ|ふふ+|あはは+|うーん+|うん+|えっと+|えーと|あの+|おお+|ええ+|うう+|ん+|まあ|なあ|ねえ)[\s,.!?…~～。！？、，,:：;-]*/;
/** Trailing laugh/grunt token after punctuation ("Let me think, haha"). */
const TAIL_VOCAL_LATIN =
  /[,，、\s]+(?:ha+|he+|heh+|hehe+|haha+|hihi+|hm+|hmm+|um+|uh+|ah+|eh+|oh+|ooh|mm+|lol+|teehee|giggle|giggles?|laughs?)[.!?…~～。！？\s]*$/i;
const TAIL_VOCAL_CJK = /[,，、\s]+(?:哈+|嗯+|呵+|嘻+|嘿+|はあ|はぁ|へへ|ふふ+|あはは+|うーん+|うん+|えっと|あの)[。.!！…~～\s]*$/;

function stripWaitingVocalFiller(input: string): string {
  let s = input.trim();
  for (let i = 0; i < 3; i += 1) {
    const before = s;
    s = s.replace(LEAD_VOCAL_LATIN_LONG, '').replace(LEAD_VOCAL_LATIN_SHORT, '').replace(LEAD_VOCAL_CJK, '').trim();
    if (s === before) break;
  }
  s = s.replace(TAIL_VOCAL_LATIN, '').replace(TAIL_VOCAL_CJK, '').trim();
  return s.replace(/^[\s,，、。.!?！？:：;；…~～-]+/, '').replace(/\s+/g, ' ').trim();
}

function isStopOrMetaWaitingLine(s: string): boolean {
  const t = s.trim();
  if (!t) return false;
  return STOP_META_PATTERNS.some((re) => re.test(t));
}

function isBareVocalWaitingLine(s: string): boolean {
  const t = s.trim();
  if (!t) return true;
  return BARE_VOCAL_LATIN.test(t) || BARE_VOCAL_CJK.test(t);
}

/** A waiting line must carry a real worded status: ≥4 letters or ≥2 CJK/kana glyphs. */
function isMeaningfulWaitingLine(s: string): boolean {
  const cjk = (s.match(/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/gu) ?? []).length;
  if (cjk >= 2) return true;
  const letters = (s.match(/[\p{L}\p{N}]/gu) ?? []).length;
  return letters >= 4;
}

/**
 * Keep only ONE short spoken sentence, in plain text. Rejects anything that
 * leaks machine tags, URLs or an essay, AND (J-233) any stop/ending/meta
 * acknowledgement or laugh/grunt filler. An empty result means this text must
 * not be spoken; the fixed waiting bank still covers the wait.
 */
export function sanitizeWaitingLlmLine(raw: string, maxChars = 92): string {
  let s = String(raw ?? '').replace(/\r/g, '').trim();
  if (!s) return '';
  s = s.replace(/^(?:line|reply|output|answer|response)\s*[:：]\s*/i, '');
  const firstLine = s.split('\n').map((l) => l.trim()).find((l) => l.length > 0) ?? '';
  s = firstLine;
  s = s.replace(/^[\s>*_`"'“”‘’「」『』-]+/, '').replace(/[\s*_`"'“”‘’]+$/, '').trim();
  s = s.replace(/\[emotion\s*:\s*\{[^}]*\}\]/gi, '').trim();
  if (!s) return '';
  if (/https?:\/\//i.test(s) || /\[emotion:/i.test(s)) return '';
  if (/^(?:assistant|system|user)\s*:/i.test(s)) return '';
  // J-233: strip a spoken halo ("Ha! ", "Hmm, ", "嗯…") before judging the line.
  s = stripWaitingVocalFiller(s);
  if (!s) return '';
  if (isStopOrMetaWaitingLine(s)) return '';
  const m = s.match(/^[^。！？!?.\n]+[。！？!?.]?/);
  if (m && m[0].trim().length >= 2) s = m[0].trim();
  s = stripWaitingVocalFiller(s);
  if (!s) return '';
  if (s.length > maxChars) return '';
  if (isStopOrMetaWaitingLine(s) || isBareVocalWaitingLine(s) || !isMeaningfulWaitingLine(s)) return '';
  const latinWords = s.split(/\s+/).filter(Boolean).length;
  if (latinWords > 26) return '';
  return s;
}
